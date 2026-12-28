// Desktop app for one brand (PRD §46), or for the Ratnakosh admin. It shows the live website, so every website
// feature is in the app with no code of its own. The brand is baked in at build time (package.json "brand", set by
// scripts/build-brand.mjs). For development, BRAND picks an entry of brands.json and STORE_URL overrides the address.
const { app, BrowserWindow, clipboard, dialog, Menu, session, shell } = require('electron');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const pkg = require('../package.json');

const brand = pkg.brand ??
  (process.env.BRAND && require('../brands.json').find((b) => b.slug === process.env.BRAND)) ?? {
    slug: 'dev',
    productName: 'Store',
    url: 'http://localhost:3001',
  };
const isAdmin = brand.kind === 'admin';
const storeUrl = process.env.STORE_URL || brand.url;
const storeOrigin = new URL(storeUrl).origin;
/** Payment pages that must open inside the app so the order can be paid and confirmed. */
const PAYMENT_HOSTS = /(^|\.)razorpay\.com$/;

const ownPage = (url) => {
  try {
    return new URL(url).origin === storeOrigin;
  } catch {
    return false;
  }
};
const paymentPage = (url) => {
  try {
    return PAYMENT_HOSTS.test(new URL(url).hostname);
  } catch {
    return false;
  }
};
/** Links to the admin's API are files (a backup, for example): save them without leaving the page. */
const apiFile = (url) => {
  try {
    return Boolean(brand.apiUrl) && new URL(url).origin === new URL(brand.apiUrl).origin;
  } catch {
    return false;
  }
};
const openOutside = (url) => {
  if (/^(https?|mailto|tel|whatsapp|upi):/i.test(url)) void shell.openExternal(url);
};

// ── Window size and position, kept between runs ──
const stateFile = () => join(app.getPath('userData'), 'window.json');
function readState() {
  try {
    return JSON.parse(readFileSync(stateFile(), 'utf8'));
  } catch {
    return { width: 1280, height: 860 };
  }
}
function saveState(win) {
  if (win.isDestroyed() || win.isMinimized()) return;
  try {
    writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() }));
  } catch {}
}

// ── Offline screen ──
const offlinePage = (reason) =>
  `file://${join(__dirname, 'offline.html')}?${new URLSearchParams({ url: storeUrl, name: brand.productName, kind: brand.kind ?? 'store', reason })}`;

let main = null;
/** The window in front: the admin opens print pages in windows of their own. */
const current = () => BrowserWindow.getFocusedWindow() ?? main;

const webPreferences = { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true };

function createWindow() {
  const state = readState();
  const win = new BrowserWindow({
    ...state,
    minWidth: 380,
    minHeight: 560,
    title: brand.productName,
    backgroundColor: '#ffffff',
    show: false,
    autoHideMenuBar: process.platform !== 'darwin',
    webPreferences,
  });
  if (state.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  for (const e of ['resize', 'move', 'close']) win.on(e, () => saveState(win));
  setUpPage(win);
  void win.loadURL(storeUrl);
  return win;
}

/** Links, offline screen and right-click menu, for the main window and the windows it opens. */
function setUpPage(win) {
  // The website sees the app, so its orders are counted as app orders.
  win.webContents.setUserAgent(
    `${win.webContents.getUserAgent()} RatnakoshDesktop/${app.getVersion()} (${brand.slug})`,
  );

  // New windows: payment pages stay in the app and the rest open in the browser. The brand's own pages open in this
  // window, but the admin's (salary slips, invoices) get a second window so the work behind them stays open.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (paymentPage(url))
      return { action: 'allow', overrideBrowserWindowOptions: { width: 480, height: 720, parent: win, modal: false } };
    if (ownPage(url) && isAdmin)
      return {
        action: 'allow',
        overrideBrowserWindowOptions: { width: 1100, height: 820, autoHideMenuBar: true, webPreferences },
      };
    if (ownPage(url)) void win.loadURL(url);
    else openOutside(url);
    return { action: 'deny' };
  });
  win.webContents.on('did-create-window', (child, { url }) => {
    if (ownPage(url)) setUpPage(child);
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (ownPage(url) || paymentPage(url)) return;
    event.preventDefault();
    if (apiFile(url)) win.webContents.downloadURL(url);
    else openOutside(url);
  });

  // No internet, or the store is down: show a friendly screen that retries by itself.
  win.webContents.on('did-fail-load', (_e, code, description, url, isMainFrame) => {
    if (!isMainFrame || code === -3 /* aborted */ || !ownPage(url)) return;
    void win.loadURL(offlinePage(description));
  });

  // Right-click: copy and paste, back and reload.
  win.webContents.on('context-menu', (_e, p) => {
    const items = [];
    if (p.isEditable) items.push({ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' });
    else if (p.selectionText) items.push({ role: 'copy' });
    if (p.linkURL) items.push({ label: 'Copy link', click: () => clipboard.writeText(p.linkURL) });
    if (items.length) items.push({ type: 'separator' });
    items.push(
      {
        label: 'Back',
        enabled: win.webContents.navigationHistory.canGoBack(),
        click: () => win.webContents.navigationHistory.goBack(),
      },
      { label: 'Reload', click: () => win.webContents.reload() },
    );
    Menu.buildFromTemplate(items).popup({ window: win });
  });
}

/** Downloads (catalogue PDFs, invoices, Excel files): ask where to save, then show the file. */
function showDownloads() {
  session.defaultSession.on('will-download', (_e, item) => {
    item.once('done', (_d, state) => {
      if (state === 'completed') shell.showItemInFolder(item.getSavePath());
    });
  });
}

/** Saves the page as it would print, on the paper size the page asks for (A4, thermal roll, label). */
async function savePdf() {
  const win = current();
  if (!win) return;
  try {
    const name = win.webContents.getTitle().replace(/[\\/:*?"<>|]+/g, '-') || brand.productName;
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      defaultPath: join(app.getPath('documents'), `${name}.pdf`),
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    if (canceled || !filePath) return;
    writeFileSync(filePath, await win.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true }));
    shell.showItemInFolder(filePath);
  } catch (e) {
    dialog.showErrorBox('The PDF was not saved', e.message);
  }
}

function buildMenu() {
  const home = () => main?.loadURL(storeUrl);
  const template = [
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    {
      label: 'File',
      submenu: [
        { label: 'Home', accelerator: 'CmdOrCtrl+Shift+H', click: home },
        { label: 'Print…', accelerator: 'CmdOrCtrl+P', click: () => current()?.webContents.print() },
        ...(isAdmin ? [{ label: 'Save as PDF…', accelerator: 'CmdOrCtrl+Shift+S', click: savePdf }] : []),
        { type: 'separator' },
        process.platform === 'darwin' ? { role: 'close' } : { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { label: 'Back', accelerator: 'Alt+Left', click: () => current()?.webContents.navigationHistory.goBack() },
        {
          label: 'Forward',
          accelerator: 'Alt+Right',
          click: () => current()?.webContents.navigationHistory.goForward(),
        },
        { role: 'reload' },
        { type: 'separator' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { role: 'resetZoom' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' }]),
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: `Open ${brand.productName} in the browser`,
          click: () => shell.openExternal(main?.webContents.getURL() || storeUrl),
        },
        {
          label: 'About',
          click: () =>
            dialog.showMessageBox({
              type: 'info',
              title: brand.productName,
              message: `${brand.productName} ${app.getVersion()}`,
              detail:
                'Support & managed by Ramira (ramira.in)\nDeveloped by Div Tech – Technology & IT Solutions (divtech.in)',
            }),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/** Installed apps update themselves; each brand, and the admin, has its own update channel. */
function checkForUpdates() {
  if (!app.isPackaged || process.env.NO_UPDATES) return;
  try {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.channel = brand.slug;
    autoUpdater.allowDowngrade = false;
    void autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  } catch {}
}

// One window per brand: opening the app again brings the open window forward.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!main) return;
    if (main.isMinimized()) main.restore();
    main.focus();
  });
  app.setAppUserModelId(brand.appId ?? `com.ratnakosh.${brand.slug}`);
  app.whenReady().then(() => {
    buildMenu();
    showDownloads();
    main = createWindow();
    main.on('closed', () => {
      main = null;
    });
    checkForUpdates();
    app.on('activate', () => {
      if (!main) main = createWindow();
    });
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
