#!/usr/bin/env bash
# 自建构建：清 dist → 并行构建 server/client → 整理产物（dist/client 内保留入口 HTML）。
set -euo pipefail

ROOT_DIR="$(pwd)"
DIST_DIR="$ROOT_DIR/dist"

TOTAL_START=$(node -e "console.log(Date.now())")

print_time() {
  local start=$1
  local end=$(node -e "console.log(Date.now())")
  local elapsed=$((end - start))
  echo "   ⏱️  耗时: $((elapsed / 1000)).$((elapsed % 1000))s"
}

# 1. 清理 dist
echo "🗑️  [1/4] 清理 dist 目录"
rm -rf "$DIST_DIR"
echo ""

# 2. 并行构建 server 和 client
echo "🔨 [2/4] 并行构建 server 和 client"
BUILD_NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=8192}"

if [[ "${only_frontend_change:-false}" == "true" ]]; then
  NODE_OPTIONS="$BUILD_NODE_OPTIONS" npm run build:client
else
  NODE_OPTIONS="$BUILD_NODE_OPTIONS" npm run build:server > /tmp/build-server.log 2>&1 &
  SERVER_PID=$!
  NODE_OPTIONS="$BUILD_NODE_OPTIONS" npm run build:client > /tmp/build-client.log 2>&1 &
  CLIENT_PID=$!

  SERVER_EXIT=0
  CLIENT_EXIT=0
  wait $SERVER_PID || SERVER_EXIT=$?
  wait $CLIENT_PID || CLIENT_EXIT=$?

  if [ $SERVER_EXIT -ne 0 ]; then
    echo "   ❌ Server 构建失败"
    cat /tmp/build-server.log
    exit 1
  fi
  if [ $CLIENT_EXIT -ne 0 ]; then
    echo "   ❌ Client 构建失败"
    cat /tmp/build-client.log
    exit 1
  fi
fi
echo "   ✅ 构建完成"
echo ""

# 3. 拷贝启动脚本与 .env（prod 从 dist/ 启动，保证 cwd 一致）
echo "📦 [3/4] 准备产物"
if [[ "${only_frontend_change:-false}" != "true" ]]; then
  cp "$ROOT_DIR/scripts/run.sh" "$DIST_DIR/"
  if [ -f "$ROOT_DIR/.env" ]; then
    cp "$ROOT_DIR/.env" "$DIST_DIR/"
  fi
fi
rm -rf "$DIST_DIR/scripts"
rm -rf "$DIST_DIR/tsconfig.node.tsbuildinfo"
echo ""

# 4. 统计
echo "✅ [4/4] 构建完成"
print_time $TOTAL_START
DIST_SIZE=$(du -sh "$DIST_DIR" | cut -f1)
echo "   产物大小: $DIST_SIZE"
