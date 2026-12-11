# 自建部署镜像：编译前后端 → 单进程 Node 托管 API + 静态页面
# 用法见 DEPLOY.md：docker compose build（dockerfile 指向本文件）
FROM node:22-bookworm-slim AS build
WORKDIR /app

# 依赖层单独缓存
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund

COPY . .
# 服务端：标准 Nest 构建（产物 dist/server）
RUN npx nest build
# 前端：不依赖平台 vite 预设的自建构建（产物 dist/client）
RUN npx vite build --config vite.config.selfhost.ts \
 && mv dist/client/index.selfhost.html dist/client/index.html

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    SELF_HOSTED=1 \
    SERVER_PORT=3000 \
    SERVER_HOST=0.0.0.0

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./package.json
COPY deploy/entrypoint.sh ./deploy/entrypoint.sh
RUN chmod +x ./deploy/entrypoint.sh

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.SERVER_PORT||3000)+'/api/v1/chain/config').then(function(r){process.exit(r.ok?0:1)}).catch(function(){process.exit(1)})"

ENTRYPOINT ["./deploy/entrypoint.sh"]
