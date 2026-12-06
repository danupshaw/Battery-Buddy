# Guided installation and updates (HA OS)

Battery Buddy is still a preview. Use the Advanced SSH & Web Terminal app, not the Mac terminal. Your repository can remain private. No HA user token, file uploads, resource editor, or YAML copy/paste is required by the guided installer.

## 1. One-time GitHub preparation

Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new) limited to the Battery-Buddy repository with Contents: Read-only (Metadata read access is included). Choose an expiry. Keep the token private. Git itself asks for it as the HTTPS password. Never place it in a URL, command, chat, or configuration file.

## 2. Install or update

Open Advanced SSH & Web Terminal from Home Assistant and paste this entire command. The same command works for every update.

```bash
bash -lc '
set -e
root=/config
[[ -f "$root/configuration.yaml" ]] || root=/homeassistant
[[ -f "$root/configuration.yaml" ]] || { echo "HA config not found"; exit 1; }
p="$root/.battery-buddy-source"
url=https://github.com/danupshaw/Battery-Buddy.git
if [[ -d "$p/.git" ]]; then
  [[ "$(git -C "$p" remote get-url origin)" == "$url" && "$(git -C "$p" branch --show-current)" == main ]] || { echo "Unexpected repository or branch"; exit 1; }
  git -c credential.helper= -C "$p" pull --ff-only origin main
else
  git -c credential.helper= clone --branch main "$url" "$p"
fi
bash "$p/install.sh"
'
```

If Git requests a username, enter your GitHub username. At Password paste your token (the terminal does not echo it). The installer asks you to type YES before changing HA. The clone URL contains no credentials; credential saving is disabled for these Git commands. The installer uses the SSH app's existing local HA API authorization, and does not need another HA credential.

Before running, confirm you have a recent full HA backup and that a Core restart is acceptable.

## What happens

- Downloads the current main branch using Git with fast-forward-only updates.
- Installs isolated Python installer dependencies in a temporary directory; runs the project model tests and syntax checks before changes.
- Backs up existing Battery Buddy code and its resource/dashboard configurations; copies only the two Battery Buddy code locations.
- Runs HA's configuration check; restores prior project files if the file installation or pre-restart configuration check fails.
- Restarts Core when project files need installation or update. The restart interrupts automations temporarily.
- Uses the internal HA API proxy to set up the integration, register a cache-busted frontend resource, create a separate Battery Buddy Test dashboard, and verify the integration snapshot and dashboard readback.
- Retains replacement history and visibility settings. Refuses to overwrite a locally edited test dashboard or duplicate card resources.
- Reports success only after API verification. Open Battery Buddy Test in the sidebar as a HA administrator; refresh the browser if necessary.

## Update policy and troubleshooting

This is a user-triggered guided installer, not an unattended updater. It tracks main (the preview development branch) and requires explicit confirmation before changing HA. Do not enable scheduled automatic restarts while the project is in testing. Future releases can introduce a native update entity and a stable release channel.

The SSH app must have git, Python 3, pip, flock and the ha CLI, access to GitHub and PyPI, and its normal Home Assistant API permission. No protection-mode change is requested. If a dependency or authentication check fails, stop and report the error. If setup fails after a restart, do not repeatedly restart or overwrite the dashboard: check HA logs and the printed backup directory, then diagnose. Project backups are stored in .battery-buddy-installer under the config directory; they are not a substitute for full HA backups. The installer does not automatically roll back a failure after Core has restarted or integration creation has begun.

Do not use a modified or untrusted repository. Review commits before installing, particularly because custom integrations execute within Home Assistant. The guided installer has not yet been executed on the target instance.
