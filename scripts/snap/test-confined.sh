#!/bin/bash
set -euo pipefail
arch="$1"
snap_file="snap-output/farad-ai_2.2.3_${arch}.snap"
sudo snap install gnome-46-2404
sudo snap install mesa-2404
sudo snap install gtk-common-themes
# --dangerous accepts this unpublished, locally built file without a Store
# assertion. Strict AppArmor/seccomp confinement remains mandatory below.
sudo snap install "$snap_file" --dangerous
desktop-file-validate /var/lib/snapd/desktop/applications/farad-ai_farad-ai.desktop
sudo snap connect farad-ai:gnome-46-2404 gnome-46-2404
sudo snap connect farad-ai:gpu-2404 mesa-2404
for theme in gtk-3-themes icon-themes sound-themes; do
  sudo snap connect "farad-ai:$theme" "gtk-common-themes:$theme"
done
snap list farad-ai
snap connections farad-ai
# A genuine systemd user manager is required for snapd's tracking cgroups.
# A standalone dbus-run-session has no user manager and causes snap-confine
# to reject the hosted runner's system-service cgroup before the app starts.
farad_test_uid="$(id -u)"
sudo systemctl start "user@${farad_test_uid}.service"
export XDG_RUNTIME_DIR="/run/user/${farad_test_uid}"
export DBUS_SESSION_BUS_ADDRESS="unix:path=${XDG_RUNTIME_DIR}/bus"
test -S "${XDG_RUNTIME_DIR}/bus"
systemctl --user is-active default.target
# Keep X11 authentication enabled, with its cookie in the snap's own private
# directory rather than an inaccessible host /tmp path. No xhost/--devmode.
umask 077
mkdir -p "$HOME/snap/farad-ai/common"
xvfb-run -a -f "$HOME/snap/farad-ai/common/ci.Xauthority" -s '-screen 0 1440x1000x24' \
  bash -c 'dbus-update-activation-environment --systemd DISPLAY XAUTHORITY; exec systemd-run --user --scope --quiet --collect /usr/bin/python3 scripts/snap/test-ui.py "$1"' -- "$arch"
