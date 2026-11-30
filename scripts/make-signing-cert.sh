#!/usr/bin/env bash
# 生成 HolyMark 的 Mac 固定签名证书（自签名，只需做一次）。
#
# 为什么要它：没有固定证书时，每次构建的临时签名都不同，macOS 会把每个新版本当成另一个程序，
# 文件夹访问这类权限、「.md 默认用 HolyMark 打开」在升级后可能要重新设置。
# 用同一张证书签名，系统认得出是同一个程序，这些设置升级后都保留。
# （第一次打开新下载的安装包时，仍要在「隐私与安全性」点一次「仍要打开」，这一步只有付费的 Apple 开发者证书能免掉。）
#
# 用法：bash scripts/make-signing-cert.sh [输出目录，默认 ./holymark-signing]
# 然后按屏幕上的提示把两项内容填进 GitHub 仓库的 Secrets。
set -euo pipefail

NAME="HolyMark Self-Signed"   # 和 .github/workflows/build-macos.yml 里的名字保持一致
OUT="${1:-holymark-signing}"
if [ -e "$OUT/cert.p12" ]; then
  echo "「$OUT/cert.p12」已经存在。证书只需生成一次，换证书会让已授的权限再失效一次；确实要重做，请先删掉这个目录。" >&2
  exit 1
fi
mkdir -p "$OUT"
cd "$OUT"
umask 077

cat > cert.cnf <<EOF
[req]
distinguished_name = dn
x509_extensions = ext
prompt = no
[dn]
CN = $NAME
[ext]
basicConstraints = critical, CA:false
keyUsage = critical, digitalSignature
extendedKeyUsage = critical, codeSigning
subjectKeyIdentifier = hash
EOF

PASS="$(openssl rand -hex 24)"
openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 7300 -keyout key.pem -out cert.pem -config cert.cnf 2>/dev/null
# OpenSSL 3 默认的 p12 加密方式 macOS 的 security 读不了，要用旧格式
LEGACY=""
if openssl version | grep -q '^OpenSSL 3'; then LEGACY="-legacy"; fi
openssl pkcs12 -export $LEGACY -inkey key.pem -in cert.pem -name "$NAME" -out cert.p12 -passout "pass:$PASS"
rm -f key.pem cert.cnf
base64 < cert.p12 | tr -d '\n' > MACOS_SIGN_P12.txt
printf '%s' "$PASS" > MACOS_SIGN_PASSWORD.txt

cat <<EOF

已生成固定签名证书「${NAME}」，有效期 20 年，文件在：$(pwd)

接下来在 GitHub 打开仓库的 Settings → Secrets and variables → Actions → New repository secret，添加两项：
  MACOS_SIGN_P12        内容是 MACOS_SIGN_P12.txt 里的整行文字
  MACOS_SIGN_PASSWORD   内容是 MACOS_SIGN_PASSWORD.txt 里的文字

填好以后，下一次推送到 main 打出的 Mac 安装包就会用这张证书签名。
请把 cert.p12 和 MACOS_SIGN_PASSWORD.txt 备份到安全的地方（比如密码管理器），不要提交进仓库；
弄丢了只能重新生成，届时已授的权限会再失效一次。
EOF
