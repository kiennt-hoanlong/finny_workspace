# syntax=docker/dockerfile:1
# Build from the repository root, where the lockfile and packages/shared live:
#   docker build -f finny_fe/Dockerfile .
FROM node:24-alpine AS base
WORKDIR /app

FROM base AS deps
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY finny_fe/package.json finny_fe/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --filter finny_fe...

FROM deps AS builder
COPY packages/shared packages/shared
COPY finny_fe finny_fe
# Env is validated at runtime (docker run -e ...), not baked into the image.
RUN pnpm --filter finny_fe build

FROM base AS runner
ENV NODE_ENV=production
RUN addgroup -S nodejs && adduser -S app -G nodejs
# The server is bundled with its dependencies (packages/shared included): no node_modules at runtime.
COPY --from=builder /app/finny_fe/package.json ./
COPY --from=builder /app/finny_fe/dist ./dist
USER app
EXPOSE 3000
ENV PORT=3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "dist/server/main.js"]
