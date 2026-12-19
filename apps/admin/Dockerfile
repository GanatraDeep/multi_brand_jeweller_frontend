# syntax=docker/dockerfile:1
# Build from the repository root: docker build -f apps/admin/Dockerfile .
FROM node:22-bookworm-slim AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter "@jeweller/admin..."
RUN pnpm --filter @jeweller/admin build

# Static files served by nginx. The API URL is injected at container start (docker/40-app-config.sh),
# so the same image runs in staging and production.
FROM nginx:1.29-alpine
COPY apps/admin/docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY apps/admin/docker/40-app-config.sh /docker-entrypoint.d/40-app-config.sh
COPY --from=build /repo/apps/admin/dist /usr/share/nginx/html
RUN chmod +x /docker-entrypoint.d/40-app-config.sh
EXPOSE 80
