#!/usr/bin/env bash
# CI 用：把安装包传到 GitHub Releases 的 v<版本号> 下（还没有就新建，说明取 CHANGELOG 里这一版的内容）。
# 文件名固定（不带版本号），安装脚本用 releases/latest/download/<文件名> 就能拿到最新版。
# 用法：bash scripts/publish-release.sh <安装包路径> <发布用的文件名>
set -euo pipefail
SRC="$1"
NAME="$2"
VER="$(node -p "require('./package.json').version")"
TAG="v$VER"

NOTES="$(mktemp)"
awk -v h="## $VER " 'index($0, h) == 1 { on = 1; next } on && /^## / { exit } on { print }' CHANGELOG.md > "$NOTES"

if ! gh release view "$TAG" > /dev/null 2>&1; then
  # Mac 两个架构和 Windows 同时跑，后到的创建会失败，忽略即可
  gh release create "$TAG" --title "HolyMark $VER" --notes-file "$NOTES" --target "$GITHUB_SHA" || true
fi
cp "$SRC" "$RUNNER_TEMP/$NAME"
gh release upload "$TAG" "$RUNNER_TEMP/$NAME" --clobber
echo "已发布到 ${TAG}：${NAME}"
