# Desktop apps (Phase 8)

One Electron shell, packaged once per brand. Each app opens its brand's live storefront, so features built for the
website appear in the app with no extra code (PRD §46).

```bash
pnpm --filter @jeweller/desktop setup                          # downloads the Electron binary (once)
STORE_URL=http://localhost:3001 pnpm --filter @jeweller/desktop start
pnpm --filter @jeweller/desktop dist -- yamiluxe --win         # installer in apps/desktop/release/yamiluxe
```

Adding a brand: add an entry to `brands.json` and an icon at `build/<slug>/icon.png`.

Still to do in Phase 8: a GitHub Actions release workflow that builds all brands, auto-update through GitHub
Releases, and a Windows code-signing certificate so installers don't show SmartScreen warnings.
