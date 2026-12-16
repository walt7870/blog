#!/bin/bash
# 上传证书包到服务器并执行服务器上的替换脚本。
# 部署目标与路径读仓库根目录 deploy.env（已被 .gitignore 忽略，参考 deploy.env.example），命令行环境变量优先。
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -f ./deploy.env ]; then . ./deploy.env; fi
: "${REMOTE_HOST:?请设置 REMOTE_HOST（或写入 deploy.env），例如 REMOTE_HOST=<user>@<部署主机>}"
CERT_PATH="${CERT_PATH:-$HOME/Downloads/cert.zip}"
CERT_REMOTE_PATH="${CERT_REMOTE_PATH:-/usr/local/openresty/nginx/conf/cert/}"

scp "$CERT_PATH" "${REMOTE_HOST}:${CERT_REMOTE_PATH}" \
&& ssh "${REMOTE_HOST}" "${CERT_REMOTE_PATH%/}/rep.sh"
