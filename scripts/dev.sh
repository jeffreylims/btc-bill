#!/usr/bin/env bash
# `npm run dev` 入口：并发起前后端开发进程，带保活与文件日志。
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

exec node "$SCRIPT_DIR/dev.js" "$@"
