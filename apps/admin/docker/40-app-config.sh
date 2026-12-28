#!/bin/sh
# Writes the runtime config the admin reads before it starts (see index.html).
set -eu
: "${API_URL:?API_URL must be set, e.g. https://api.example.com}"
printf 'window.__APP_CONFIG__ = { apiUrl: "%s" };\n' "$API_URL" > /usr/share/nginx/html/config.js
echo "admin: API_URL=$API_URL"
