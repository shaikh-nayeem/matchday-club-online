FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
COPY database ./database
COPY scripts ./scripts
RUN npm run build && mkdir uploads && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["npm","start"]
