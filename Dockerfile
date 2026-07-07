# ─────────────────────────────────────────────
#  Stage 1 — Builder
# ─────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copy manifests first — layer cache: only re-install when deps change
COPY package*.json tsconfig.json ./

RUN npm ci

COPY src ./src

RUN npm run build

# ─────────────────────────────────────────────
#  Stage 2 — Production
# ─────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app

# Security: non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist

RUN chown -R appuser:appgroup /app
USER appuser

EXPOSE 3000

# Cluster mode: uses all CPU cores
CMD ["node", "dist/server.js"]
