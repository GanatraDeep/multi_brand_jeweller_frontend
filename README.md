# multi_brand_jeweller_frontend

Admin ERP, multi-brand storefront and desktop apps for the multi-brand jewellery platform.
Everything talks to the central API in [multi_brand_jeweller_backend](https://github.com/GanatraDeep/multi_brand_jeweller_backend).

## Layout

| Path | What | Stack |
| --- | --- | --- |
| `apps/admin` | ERP for super admin, company admins and staff | React 19, Vite, TanStack Query, Tailwind CSS 4 |
| `apps/storefront` | **One** storefront app that serves every brand, picked by domain | Next.js 16 (App Router), Tailwind CSS 4 |
| `apps/desktop` | Electron shell packaged once per brand (Phase 8) | Electron, electron-builder |
| `packages/api` | Typed API client and response types shared by all apps | TypeScript |

pnpm workspaces + Turborepo; Biome for lint and format.

## How brands work

Each brand is a storefront record in the API with its own domains, theme (colours, logo, tagline), business model
(B2B wholesale / semi-wholesale / D2C), price display mode and MOQ. The storefront app reads the request's host,
asks the API which brand owns it, and renders that brand: B2B brands show the wholesale banner and MOQ, prices follow
the brand's display mode. **A new brand needs no code change or deploy**: add it in the admin and point its domain
at the server.

A brand with an affiliate program also serves `/affiliates` (what the program offers, sign-up and sign-in) and
`/affiliate` (the affiliate's own panel) on its website. Both are managed from Affiliates in the admin.

## Month-1 MVP in the admin

- Products: create with auto SKU from the category (RG001…), images, and per-brand price, discount and MOQ
- Purchases: stock in, supplier, payment
- Sales: stock out with brand price lists, customer, payment, cancel (returns stock)
- Pricing and labels (owner): price rules from the base brand's sale price, pieces per label for each brand, and whether products can be added without a purchase
- Inventory: stock list with quantity and value, out-of-stock filter
- Storefronts: list brands and add a new one
- Private stores: a brand can hide its products until the admin lets a visitor in, by approving their request or with a
  link or account that works for a set time. The bag comes in as an order request to accept or reject. The API withholds
  the products; the storefront shows `PrivateGate` in their place

## Local development

To run the whole system in Docker (database, API, admin, storefronts) with one command, see
[Run everything locally with Docker](https://github.com/GanatraDeep/multi_brand_jeweller_backend#run-everything-locally-with-docker-windows-macos-linux)
in the backend README.

For hot reload while coding, run the backend first (`http://localhost:3000`, seeded with the four brands). Then:

```bash
pnpm install
pnpm dev            # admin on http://localhost:5173, storefront on http://localhost:3001
```

- Admin: sign in with the seeded super admin. The API URL comes from `apps/admin/public/config.js`.
- Storefront: open `http://fezy-fashion.localhost:3001` or `http://yamiluxe.localhost:3001` (the seed registers
  `<slug>.localhost` domains). Or set `ALLOW_BRAND_OVERRIDE=true` and visit `/brand/<slug>` on any host.
  Copy `apps/storefront/.env.example` to `apps/storefront/.env.local` to configure.

Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

## Deploys

| Branch | Deploys to | Gate |
| --- | --- | --- |
| feature branch → PR | nothing | CI must pass |
| `develop` | staging | automatic |
| `main` | production | a developer approves in GitHub Actions |

The deploy workflow builds `admin` and `storefront` Docker images to GHCR and runs the server's deploy script for
each: pull, restart, health check, automatic rollback to the previous image if unhealthy. The admin image gets its
API URL at container start, so one image serves staging and production. Server setup, secrets and environments are
described in the backend's [docs/DEPLOYMENT.md](https://github.com/GanatraDeep/multi_brand_jeweller_backend/blob/main/docs/DEPLOYMENT.md).
