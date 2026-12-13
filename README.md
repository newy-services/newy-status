# Newy Status (Static Web App)

Out-of-band static status dashboard converted from `Newy.App.Common.Status` and `Newy.App.Module.Common`, hosted on GitHub Pages to eliminate fate-sharing with the primary Azure Container Apps environment.

## Architecture
- **Zero-CDN Static Assets**: Uses the exact `css/site.css`, `status.css`, Bootstrap 5.3.9, Bootstrap Table card-view (`js/table-responsive.js`), SignalR (`js/realtime.js`), and W3C Web Push (`js/webpush.js`, `js/webpush-api.js`, `js/webpush-ui.js`, `sw.js`).
- **Live API & Realtime Integration**: Reads `apiBaseUrl` from `config.json` (injected at deploy time from `vars.NEWY_GATEWAY_URL` in the `dev` environment) and connects directly to:
  - `${apiBaseUrl}/api/status` (and `/api/alive`, `/api/health` fallback)
  - `${apiBaseUrl}/hub` (SignalR `StatusUpdated`)
  - `${apiBaseUrl}/api/push/*` (Web Push VAPID & subscriptions)
- **Deploy-Only Workflow**: `.github/workflows/status-monitor.yml` injects `config.json` and deploys to GitHub Pages.
