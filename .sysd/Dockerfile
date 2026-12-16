# Your shop's container (TypeScript). You don't edit this: src/ is mounted in, so your edits need no rebuild.
# Build context: the repo root (see compose.yml).
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# The image itself: Alpine plus Node (no npm or yarn) and the shop's libraries.
FROM alpine:3.23
RUN apk add --no-cache nodejs
WORKDIR /app
COPY package.json ./
COPY --from=deps /app/node_modules ./node_modules
EXPOSE 8080
# Node runs TypeScript directly (type stripping), so no build step and no tsx/esbuild in the image.
# ROLE=worker runs the background worker (05) instead of the web server.
CMD ["sh", "-c", "exec node --disable-warning=ExperimentalWarning src/${ROLE:-server}.ts"]
