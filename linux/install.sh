#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
BIN_DIR="${HOME}/.local/bin"
APP_DIR="${HOME}/.local/share/applications"
ICON_DIR="${HOME}/.local/share/icons/hicolor/256x256/apps"
DATA_DIR="${HOME}/.local/share/webtop-native"
RUNTIME_DIR="${DATA_DIR}/runtime"

mkdir -p "$BIN_DIR" "$APP_DIR" "$ICON_DIR" "$DATA_DIR" "$RUNTIME_DIR"

install -m 755 "$ROOT/webtop-native" "$BIN_DIR/webtop-native"
install -m 644 "$ROOT/icon.png" "$ICON_DIR/webtop-native.png"

SHARED_SRC=""
if [ -d "$ROOT/shared" ]; then
  SHARED_SRC="$ROOT/shared"
elif [ -d "$ROOT/../shared" ]; then
  SHARED_SRC="$ROOT/../shared"
fi
if [ -n "$SHARED_SRC" ]; then
  rm -rf "$RUNTIME_DIR"
  mkdir -p "$RUNTIME_DIR"
  cp -a "$SHARED_SRC/." "$RUNTIME_DIR/"
fi

DESKTOP_SRC="$ROOT/webtop-native.desktop"
DESKTOP_DST="$APP_DIR/webtop-native.desktop"
sed "s|^Exec=.*|Exec=${BIN_DIR}/webtop-native|" "$DESKTOP_SRC" > "$DESKTOP_DST"
chmod 644 "$DESKTOP_DST"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APP_DIR" >/dev/null 2>&1 || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t "${HOME}/.local/share/icons/hicolor" >/dev/null 2>&1 || true
fi

echo "Installed WebTop Native."
echo "You can start it from the app menu, or run: webtop-native"
if ! echo ":$PATH:" | grep -q ":${BIN_DIR}:"; then
  echo "Note: ${BIN_DIR} is not on your PATH yet. Add it, or log out and back in."
fi
