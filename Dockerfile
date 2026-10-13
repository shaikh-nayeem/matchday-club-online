FROM node:22-bookworm-slim AS builder
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build && npm prune --omit=dev
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/backend/node_modules ./backend/node_modules
COPY backend/database ./backend/database
COPY backend/scripts ./backend/scripts
COPY --from=builder /app/frontend/build ./frontend/build
COPY --from=builder /app/frontend/package.json ./frontend/package.json
COPY scripts/start.cjs ./scripts/start.cjs
USER node
ENV NODE_ENV=production
EXPOSE 10000
CMD ["node","scripts/start.cjs"]
