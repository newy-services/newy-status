# Newy Out-of-Band Status Page (GitHub Pages)

This folder contains a zero-dependency, open-source static status page and synthetic probe workflow designed to run on **GitHub Pages** outside your Azure Container Apps environment (eliminating fate-sharing when the primary cluster or gateway goes down).

Because GitHub Free supports GitHub Pages on **public** repositories, you can host this in a public repository on your personal GitHub account (e.g. `https://github.com/<your-username>/newy-status`).

## Setup Steps

1. **Log in to GitHub CLI** with your personal GitHub account:
   ```powershell
   gh auth login
   ```
2. **Create a new public repository** (e.g. `newy-status`):
   ```powershell
   gh repo create newy-status --public --clone
   cd newy-status
   ```
3. **Copy the status page files** from this directory into the new repository:
   ```powershell
   Copy-Item ..\newy-apps\infra\status-page\index.html .
   Copy-Item ..\newy-apps\infra\status-page\status.json .
   New-Item -ItemType Directory -Path .github\workflows -Force | Out-Null
   Copy-Item ..\newy-apps\infra\status-page\workflows\status-monitor.yml .github\workflows\status-monitor.yml
   ```
4. **Set your public gateway URL** as a repository variable (if different from the default dev gateway):
   ```powershell
   gh variable set NEWY_GATEWAY_URL --body "https://<your-gateway-or-frontdoor-host>"
   ```
5. **Commit and push** to `main`:
   ```powershell
   git add .
   git commit -m "Initialize Newy static status page"
   git push -u origin main
   ```
6. **Enable GitHub Pages from GitHub Actions**:
   - Open your repository on GitHub → **Settings** → **Pages** → **Build and deployment** → **Source**: select **GitHub Actions**.
   - The `Synthetic Status Monitor & GitHub Pages Deploy` workflow runs automatically every 5 minutes (and can be triggered manually in the **Actions** tab), publishing to `https://<your-username>.github.io/newy-status/`.
