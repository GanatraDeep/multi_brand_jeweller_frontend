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
pnpm --filter @jeweller/desktop setup                              # downloads the Electron binary (once)
STORE_URL=http://localhost:3001 pnpm --filter @jeweller/desktop start
pnpm --filter @jeweller/desktop dist -- yamiluxe --win             # installer in apps/desktop/release/yamiluxe
pnpm --filter @jeweller/desktop dist -- all --win                  # every brand
```

`STORE_URL_<SLUG>` (e.g. `STORE_URL_YAMILUXE=https://yamiluxe.in`) sets a brand's live address at build time;
`DESKTOP_VERSION` sets the version.

## Releasing

1. In the GitHub repository settings, add the variables `STORE_URL_FEZY_FASHION`, `STORE_URL_BHAGVAT_IMITATION`,
   `STORE_URL_YAMILUXE` and `STORE_URL_BRAND_4` with each brand's live website address.
2. Push a tag such as `desktop-v1.0.0`. The _Desktop apps_ workflow builds the Windows installer of every brand and
   attaches them to a GitHub release. Installed apps pick up the new version on their next start.

Without a Windows code-signing certificate, Windows shows a SmartScreen warning the first time ("More info" →
"Run anyway"). Add a certificate later through electron-builder's `CSC_LINK` / `CSC_KEY_PASSWORD` secrets.

Adding a brand: add an entry to `brands.json`, an icon at `build/<slug>/icon.png`, and the slug to the workflow's
brand list.
