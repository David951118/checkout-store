# ---- Build stage: compiles TypeScript with the full dependency tree ----
FROM node:22-alpine AS build
WORKDIR /app

# Dependency manifests first, so this layer is cached until they change
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && npm prune --omit=dev

# ---- Runtime stage: compiled output and production dependencies only ----
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist

# Configuration and secrets come from the environment at run time, never from the image
USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/api/health" > /dev/null || exit 1

CMD ["node", "dist/main"]
