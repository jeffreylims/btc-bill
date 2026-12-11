#!/usr/bin/env bash
# 生产环境启动：从 dist/ 根目录执行，入口为自建服务端 main.selfhost.js。
NODE_ENV=production node server/main.selfhost.js
