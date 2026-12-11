#!/bin/sh
# 容器入口：先幂等建表并写入初始管理员（已存在则跳过），再启动服务
set -e

echo "[entrypoint] 初始化数据库结构"
node dist/server/database/init.cli.js

echo "[entrypoint] 启动应用"
exec node dist/server/main.selfhost.js
