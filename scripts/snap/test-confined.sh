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
dbus-run-session -- xvfb-run -a -s '-screen 0 1440x1000x24' \
  /usr/bin/python3 scripts/snap/test-ui.py "$arch"
