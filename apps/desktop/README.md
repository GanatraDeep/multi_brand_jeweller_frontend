# Desktop apps (PRD §46)

One Electron shell, packaged once per brand. Each app opens its brand's live storefront, so every website feature
is in the app with no extra code. Orders placed in an app are saved with the source **App**.

What the app adds around the website:

- Its own name, icon and installer per brand (`brands.json`, `build/<slug>/icon.png`).
- A friendly offline screen that retries by itself when the internet or the store is down.
- Menu with Home, Print (Ctrl+P), Back/Forward, Reload and zoom; right-click copy and paste.
- Remembers its window size; opening it twice brings the open window forward.
- Payment pages (Razorpay) open inside the app; WhatsApp, email and other sites open in the browser.
- Downloads (catalogue PDFs) ask where to save and then show the file.
- Updates itself from GitHub Releases. Each brand has its own update channel.

```bash
pnpm --filter @jeweller/desktop run setup                              # downloads the Electron binary (once)
STORE_URL=http://localhost:3001 pnpm --filter @jeweller/desktop start
pnpm --filter @jeweller/desktop dist -- yamiluxe --win             # installer in apps/desktop/release/yamiluxe
pnpm --filter @jeweller/desktop dist -- all --win                  # every brand
```

`STORE_URL_<SLUG>` (e.g. `STORE_URL_YAMILUXE=https://yamiluxe.in`) sets a brand's live address at build time;
`DESKTOP_VERSION` sets the version.

## Ratnakosh admin

The same shell also wraps the admin (`ratnakosh-admin` in `brands.json`), with these differences:

- Print pages (salary slips, invoices) open in a second window, so the page behind them stays open.
- File → Save as PDF (Ctrl+Shift+S) saves the page on the paper size it prints on.
- Files served by the API, such as backups, are saved from inside the app.
- It has its own release, so it doesn't need the brand websites to be live.

```bash
BRAND=ratnakosh-admin pnpm --filter @jeweller/desktop start        # opens the live admin
pnpm --filter @jeweller/desktop dist -- ratnakosh-admin --win
```

To release it, push a tag such as `admin-desktop-v1.0.0`, or run the _Admin desktop app_ workflow with "Publish"
ticked. The files go to one GitHub release, `admin-desktop`, that is reused for every version. People download the
latest installer from <https://admin.ratnakosh.cloud/desktop/ratnakosh-setup.exe>, and installed apps look for
updates under the same address. The admin's nginx forwards `/desktop/` to that release. If this repository becomes
private, GitHub stops serving the files to the public: host them elsewhere and change that one nginx rule, and the
apps already installed keep updating.

## Releasing the brand apps

1. In the GitHub repository settings, add the variables `STORE_URL_FEZY_FASHION`, `STORE_URL_BHAGVAT_IMITATION`,
   `STORE_URL_YAMILUXE` and `STORE_URL_BRAND_4` with each brand's live website address.
2. Push a tag such as `desktop-v1.0.0`. The _Desktop apps_ workflow builds the Windows installer of every brand and
   attaches them to a GitHub release. Installed apps pick up the new version on their next start.

Without a Windows code-signing certificate, Windows shows a SmartScreen warning the first time ("More info" →
"Run anyway"). Add a certificate later through electron-builder's `CSC_LINK` / `CSC_KEY_PASSWORD` secrets.

Adding a brand: add an entry to `brands.json`, an icon at `build/<slug>/icon.png`, and the slug to the workflow's
brand list.
