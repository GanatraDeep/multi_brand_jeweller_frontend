// Builds the installer for one brand, for all of them, or for the admin (ratnakosh-admin, not part of "all"):
//   pnpm --filter @jeweller/desktop dist -- <slug|all> [--win|--mac|--linux] [--publish]
// Names, app ids, addresses and colours come from brands.json; icons from build/<slug>/icon.png (512×512).
// STORE_URL_<SLUG> (e.g. STORE_URL_YAMILUXE) replaces a brand's address, DESKTOP_VERSION the app version.
// --publish uploads to GitHub Releases (needs GH_TOKEN); installed apps update themselves from there.
// An entry with "updatesUrl" updates from that address instead, and its release is uploaded by its own workflow.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, Platform } from 'electron-builder';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2).filter((a) => a !== '--');
const [slug] = args.filter((a) => !a.startsWith('--'));
const flags = new Set(args.filter((a) => a.startsWith('--')));
const brands = JSON.parse(readFileSync(join(root, 'brands.json'), 'utf8'));
const chosen = slug === 'all' ? brands.filter((b) => b.kind !== 'admin') : brands.filter((b) => b.slug === slug);
if (!chosen.length) {
  console.error(`Usage: build-brand.mjs <slug|all>. Known brands: ${brands.map((b) => b.slug).join(', ')}`);
  process.exit(1);
}

const platform = flags.has('--mac') ? Platform.MAC : flags.has('--linux') ? Platform.LINUX : Platform.WINDOWS;
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const version = process.env.DESKTOP_VERSION?.replace(/^(admin-)?desktop-v/, '') || pkg.version;

for (const brand of chosen) {
  const envKey = `STORE_URL_${brand.slug.toUpperCase().replaceAll('-', '_')}`;
  const url = process.env[envKey] || brand.url;
  const icon = join(root, 'build', brand.slug, 'icon.png');
  await build({
    projectDir: root,
    targets: platform.createTarget(),
    config: {
      appId: brand.appId,
      productName: brand.productName,
      executableName: brand.slug,
      artifactName: `${brand.slug}-setup-\${version}.\${ext}`,
      directories: { output: join('release', brand.slug) },
      files: ['src/**/*', 'package.json'],
      extraMetadata: {
        name: `${brand.slug}-desktop`,
        version,
        brand: {
          slug: brand.slug,
          kind: brand.kind,
          productName: brand.productName,
          appId: brand.appId,
          url,
          apiUrl: brand.apiUrl,
        },
      },
      icon: existsSync(icon) ? icon : undefined,
      win: { target: 'nsis' },
      nsis: {
        oneClick: false,
        allowToChangeInstallationDirectory: true,
        createDesktopShortcut: true,
        shortcutName: brand.productName,
      },
      mac: { target: 'dmg', category: `public.app-category.${brand.kind === 'admin' ? 'business' : 'shopping'}` },
      linux: { target: 'AppImage', category: 'Office' },
      // Each brand updates from its own channel file (<slug>.yml) in this repo's GitHub Releases.
      publish: brand.updatesUrl
        ? { provider: 'generic', url: brand.updatesUrl, channel: brand.slug }
        : { provider: 'github', owner: 'GanatraDeep', repo: 'multi_brand_jeweller_frontend', channel: brand.slug },
    },
    publish: flags.has('--publish') ? 'always' : 'never',
  });
  console.log(`Built ${brand.productName} ${version} for ${url} into apps/desktop/release/${brand.slug}`);
}
