#!/usr/bin/env bash
# CI 用：发布应用内更新要用的东西——更新包（带 Tauri 更新签名）和这个平台的更新清单 latest-<系统>-<芯片>.json。
# 应用里的更新地址是 releases/latest/download/latest-{{target}}-{{arch}}.json（见 tauri.conf.json），
# 每个平台一份清单，三个构建任务互不覆盖。先传更新包、再传清单，免得清单指向还没传上去的文件。
# 用法：bash scripts/publish-update.sh <更新包> <发布用的文件名> <系统-芯片，如 darwin-aarch64>
set -euo pipefail
BUNDLE="$1"
NAME="$2"
PLATFORM="$3"
SIG="$BUNDLE.sig"
[ -f "$SIG" ] || { echo "找不到更新签名 $SIG" >&2; exit 1; }

REPO="${GITHUB_REPOSITORY:-Dennis-Ouyang/HolyMark}"
VER="$(node -p "require('./package.json').version")"
HERE="$(cd "$(dirname "$0")" && pwd)"

bash "$HERE/publish-release.sh" "$BUNDLE" "$NAME"

NOTES="$(mktemp)"
awk -v h="## $VER " 'index($0, h) == 1 { on = 1; next } on && /^## / { exit } on { print }' CHANGELOG.md > "$NOTES"
MANIFEST="$(mktemp)"
VER="$VER" PLATFORM="$PLATFORM" URL="https://github.com/$REPO/releases/download/v$VER/$NAME" SIG_FILE="$SIG" NOTES_FILE="$NOTES" OUT="$MANIFEST" node -e '
  const fs = require("fs"), e = process.env;
  const m = {
    version: e.VER,
    notes: fs.readFileSync(e.NOTES_FILE, "utf8").trim(),
    pub_date: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
    platforms: { [e.PLATFORM]: { signature: fs.readFileSync(e.SIG_FILE, "utf8").trim(), url: e.URL } },
  };
  fs.writeFileSync(e.OUT, JSON.stringify(m, null, 2));
'
bash "$HERE/publish-release.sh" "$MANIFEST" "latest-$PLATFORM.json"
