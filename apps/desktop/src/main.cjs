// Desktop shell for one brand. It loads the brand's live storefront, so every website feature is
// available in the app without duplicating code. The brand is baked in at build time
// (package.json "brand" via scripts/build-brand.mjs) or overridden with STORE_URL for development.
const { app, BrowserWindow, shell } = require('electron');
const pkg = require('../package.json');

const storeUrl = process.env.STORE_URL || pkg.brand?.url || 'http://localhost:3001';
const storeOrigin = new URL(storeUrl).origin;

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    title: pkg.brand?.productName || 'Store',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });

  // Links to other sites open in the system browser; the app only shows the brand's own pages.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (new URL(url).origin !== storeOrigin) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (new URL(url).origin !== storeOrigin) {
      event.preventDefault();
      void shell.openExternal(url);
    }
  });

  void win.loadURL(storeUrl);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
