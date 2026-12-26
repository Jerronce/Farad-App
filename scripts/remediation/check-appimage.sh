#!/usr/bin/env bash
set -euo pipefail
app=$1
out=$2
export GDK_BACKEND=x11
# Assert we actually have no default network route.
routes=$(ip route show default)
if [[ -n "$routes" ]]; then
  echo 'Refusing to mark a connected launch as offline' >&2
  exit 1
fi
"$app" >"$out/appimage-offline-launch.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT
window=""
for ((i=0;i<20;i++)); do
  if ! kill -0 "$pid" 2>/dev/null; then
    cat "$out/appimage-offline-launch.log" >&2
    echo 'AppImage exited before opening its window' >&2
    exit 1
  fi
  window=$(xdotool search --onlyvisible --name '^[Ff]arad([_ -][Aa]pp)? 2>/dev/null | head -n 1 || true)
  if [[ -n "$window" ]]; then break; fi
  sleep 1
done
test -n "$window" || { cat "$out/appimage-offline-launch.log" >&2; echo 'No visible Farad window' >&2; exit 1; }
sleep 12
kill -0 "$pid"
xwininfo -id "$window" | tee "$out/appimage-offline-window.txt"
import -window "$window" "$out/appimage-offline-window.png"
echo "Exact AppImage opened a visible native Farad window and remained running for 12 seconds with no default network route."
 2>/dev/null | head -n 1 || true)
  if [[ -n "$window" ]]; then break; fi
  sleep 1
done
test -n "$window" || { cat "$out/appimage-offline-launch.log" >&2; echo 'No visible Farad window' >&2; exit 1; }
sleep 12
kill -0 "$pid"
xwininfo -id "$window" | tee "$out/appimage-offline-window.txt"
import -window "$window" "$out/appimage-offline-window.png"
echo "Exact AppImage opened a visible native Farad window and remained running for 12 seconds with no default network route."
