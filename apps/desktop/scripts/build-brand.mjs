// Builds the installer for one brand:  pnpm --filter @jeweller/desktop dist -- <slug> [--win|--mac|--linux]
// Brand names, app ids and URLs come from brands.json; icons from build/<slug>/icon.png (512×512) when present.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, Platform } from 'electron-builder';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [slug, ...flags] = process.argv.slice(2).filter((a) => a !== '--');
const brands = JSON.parse(readFileSync(join(root, 'brands.json'), 'utf8'));
const brand = brands.find((b) => b.slug === slug);
if (!brand) {
  console.error(`Usage: build-brand.mjs <slug>. Known brands: ${brands.map((b) => b.slug).join(', ')}`);
  process.exit(1);
}

const targets = flags.includes('--mac') ? Platform.MAC : flags.includes('--linux') ? Platform.LINUX : Platform.WINDOWS;
const icon = join(root, 'build', slug, 'icon.png');

await build({
  projectDir: root,
  targets: targets.createTarget(),
  config: {
    appId: brand.appId,
    productName: brand.productName,
    directories: { output: join('release', slug) },
    files: ['src/**/*', 'package.json'],
    extraMetadata: { brand: { slug: brand.slug, productName: brand.productName, url: brand.url } },
    icon: existsSync(icon) ? icon : undefined,
    win: { target: 'nsis' },
    mac: { target: 'dmg' },
    linux: { target: 'AppImage' },
    // Auto-update feed: GitHub Releases of this repo (requires a release workflow and, for Windows, a signing certificate).
    publish: { provider: 'github', owner: 'GanatraDeep', repo: 'multi_brand_jeweller_frontend' },
  },
  publish: 'never',
});
console.log(`Built ${brand.productName} into apps/desktop/release/${slug}`);
