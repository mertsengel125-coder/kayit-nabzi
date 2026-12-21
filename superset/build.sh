#!/bin/sh
set -eu
PLUGIN="$(cd "$(dirname "$0")" && pwd)"
cd "$1/superset-frontend"
export SCARF_ANALYTICS=false PUPPETEER_SKIP_DOWNLOAD=true CYPRESS_INSTALL_BINARY=0
if [ ! -d node_modules/global-box ] || [ ! -x node_modules/.bin/webpack ]; then
  npm install --save-exact @react-spring/web@9.7.3 currencyformatter.js@1.0.5 global-box@1.2.0 --legacy-peer-deps --ignore-scripts --no-audit --no-fund
fi
node "$PLUGIN/integrate.cjs"
npm run build -w superset-plugin-chart-kayit
CI=true NODE_OPTIONS=--max-old-space-size=5400 NODE_ENV=production BABEL_ENV=production node_modules/.bin/webpack --config local.webpack.cjs --mode=production
docker build -t kayit-superset:4.1.4 -f "$PLUGIN/Dockerfile" "$1/superset/static/assets"
