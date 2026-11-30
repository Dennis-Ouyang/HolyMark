#!/bin/bash
# HolyMark 的 Mac 一行安装 / 更新：
#   curl -fsSL https://raw.githubusercontent.com/Dennis-Ouyang/HolyMark/main/scripts/install-mac.sh | bash
#
# 为什么不弹「移到废纸篓」：浏览器下载的文件会被系统打上「来自网络」的标记，打开时才会被检查；
# 用 curl 在终端里下载不带这个标记，所以装好就能直接打开。再运行一次就是更新到最新版。
set -euo pipefail

REPO="Dennis-Ouyang/HolyMark"
case "$(uname -m)" in
  arm64) FILE="HolyMark-macOS-AppleSilicon.dmg" ;;
  x86_64) FILE="HolyMark-macOS-Intel.dmg" ;;
  *) echo "不认识这台 Mac 的芯片：$(uname -m)" >&2; exit 1 ;;
esac

DEST="/Applications"
[ -w "$DEST" ] || { DEST="$HOME/Applications"; mkdir -p "$DEST"; }

TMP="$(mktemp -d)"
MNT="$TMP/mnt"
cleanup() { hdiutil detach -quiet "$MNT" 2>/dev/null || true; rm -rf "$TMP"; }
trap cleanup EXIT

echo "正在下载最新版 HolyMark…"
curl -fL --progress-bar -o "$TMP/$FILE" "https://github.com/$REPO/releases/latest/download/$FILE"

mkdir -p "$MNT"
hdiutil attach -quiet -nobrowse -readonly -noautoopen -mountpoint "$MNT" "$TMP/$FILE"

# 正在运行就先退出（文稿都是自动保存的）
if pgrep -xq holymark; then
  osascript -e 'quit app "HolyMark"' 2>/dev/null || true
  sleep 1
fi

rm -rf "$DEST/HolyMark.app"
ditto "$MNT/HolyMark.app" "$DEST/HolyMark.app"
xattr -dr com.apple.quarantine "$DEST/HolyMark.app" 2>/dev/null || true

echo "已安装到 $DEST/HolyMark.app"
open "$DEST/HolyMark.app"
