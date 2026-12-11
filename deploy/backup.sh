#!/bin/sh
# 每日逻辑备份：pg_dump 自定义格式落到数据卷，只保留最近 BACKUP_RETENTION_DAYS 天
# 由 compose 的 backup 服务循环调用；也可手动执行：
#   docker compose -f deploy/docker-compose.yml exec backup /usr/local/bin/backup.sh
set -eu

DB_NAME="${POSTGRES_DB:-chain_bill}"
BACKUP_DIR="${BACKUP_DIR:-/backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "[backup] DATABASE_URL 未设置，跳过"
  exit 1
fi

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET="${BACKUP_DIR}/${DB_NAME}-${STAMP}.dump"

echo "[backup] 开始备份 ${DB_NAME} -> ${TARGET}"
pg_dump \
  --format=custom \
  --no-owner \
  --no-privileges \
  --file "$TARGET" \
  --dbname "$DATABASE_URL"
echo "[backup] 备份完成 $(wc -c < "$TARGET") 字节"

# 清理：删除「最后一次修改时间早于当前 - RETENTION_DAYS 天」的备份
# 精确到秒比较，配合每日一次，最终保留最近 N 天各一份
now="$(date -u +%s)"
cutoff=$((now - RETENTION_DAYS * 86400))
removed=0
for file in "$BACKUP_DIR"/"${DB_NAME}"-*.dump; do
  [ -f "$file" ] || continue
  mtime="$(stat -c %Y "$file" 2>/dev/null || echo "$now")"
  if [ "$mtime" -lt "$cutoff" ]; then
    rm -f "$file"
    removed=$((removed + 1))
  fi
done
echo "[backup] 已清理 ${removed} 份超过 ${RETENTION_DAYS} 天的旧备份"
ls -1 "$BACKUP_DIR" 2>/dev/null | tail -n 10 || true
