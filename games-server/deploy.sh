#!/usr/bin/env bash
# 把中继发布到 JD：代码放 /opt/party-relay/releases/<时间>，current 软链指向它，
# 用 node:24-alpine 容器以 node 用户、只读根文件系统运行，只监听 127.0.0.1:18962。
set -euo pipefail
cd "$(dirname "$0")"
# 本机部署配置：仓库根目录 deploy.env（已被 .gitignore 忽略，参考 deploy.env.example），命令行环境变量优先
if [ -f ../deploy.env ]; then . ../deploy.env; fi
: "${REMOTE_HOST:?请设置 REMOTE_HOST（或写入 deploy.env），例如 REMOTE_HOST=<user>@<部署主机>}"
REL="$(date '+%Y%m%d%H%M%S')"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp server.mjs spy-core.mjs spy-words.json draw-core.mjs draw-words.json quiz-core.mjs quiz-questions.json package.json package-lock.json "$TMP/"
# 手机房间由服务器运行玩法，和页面共用同一份 arena-core.js
cp ../games/js/arena-core.js "$TMP/"
(cd "$TMP" && npm ci --omit=dev --no-fund --no-audit >/dev/null)
COPYFILE_DISABLE=1 tar -C "$TMP" -czf "$TMP.tgz" .
scp -q "$TMP.tgz" "$REMOTE_HOST:/tmp/party-relay-$REL.tgz"
rm -f "$TMP.tgz"
scp -q nginx-party.locations "$REMOTE_HOST:/tmp/party-relay-nginx-$REL.conf"
ssh "$REMOTE_HOST" "REL=$REL bash -s" <<'REMOTE'
set -euo pipefail
D=/opt/party-relay
mkdir -p "$D/releases/$REL" /etc/party-relay
tar -C "$D/releases/$REL" -xzf "/tmp/party-relay-$REL.tgz"
rm -f "/tmp/party-relay-$REL.tgz"
chown -R root:root "$D/releases/$REL"
chmod -R u=rwX,go=rX "$D/releases/$REL"
ln -sfn "$D/releases/$REL" "$D/current"
docker rm -f party-relay >/dev/null 2>&1 || true
docker run -d --name party-relay --restart unless-stopped \
  --user node --read-only --tmpfs /tmp:size=8m --memory 128m --cpus 0.5 --pids-limit 64 \
  --cap-drop ALL --security-opt no-new-privileges \
  -e PORT=18962 -e HOST=0.0.0.0 -e ALLOWED_ORIGINS=https://blog.niuwancheng.cn,https://www.niuwancheng.cn \
  -p 127.0.0.1:18962:18962 -v "$D/current:/app:ro" -w /app \
  node:24-alpine node server.mjs >/dev/null
for i in $(seq 1 20); do curl -fsS 127.0.0.1:18962/party-health && break; sleep 0.5; done
echo
# 只保留最近 3 个版本
ls -1dt "$D"/releases/* | tail -n +4 | xargs -r rm -rf
install -m 644 "/tmp/party-relay-nginx-$REL.conf" /etc/party-relay/openresty-location.conf.new
rm -f "/tmp/party-relay-nginx-$REL.conf"
REMOTE
echo "中继已发布：${REL}。nginx 片段在 /etc/party-relay/openresty-location.conf.new，首次需人工启用。"
