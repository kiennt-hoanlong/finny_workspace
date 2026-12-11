# syntax=docker/dockerfile:1
# Build from the repository root, where the lockfile and packages/shared live:
#   docker build -f finny_be/Dockerfile .
FROM node:24-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable && apk add --no-cache openssl
WORKDIR /app

# Manifests only: the install layers below are reused until a dependency changes.
FROM base AS manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY finny_be/package.json finny_be/

FROM manifests AS build
# The root `prepare` script builds packages/shared during the install: its source goes in first.
COPY packages/shared packages/shared
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter finny-be...
COPY finny_be finny_be
RUN pnpm --filter finny-be prisma:generate && pnpm --filter finny-be build

# A production install runs no `prepare`, so the manifests are enough here.
FROM manifests AS prod-deps
COPY finny_be/prisma finny_be/prisma
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --prod --filter finny-be... \
    && cd finny_be && node_modules/.bin/prisma generate

FROM base AS runner
ENV NODE_ENV=production
# Same layout as the workspace: finny_be/node_modules links into /app/node_modules and to packages/shared.
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/finny_be/node_modules ./finny_be/node_modules
COPY --from=build /app/packages/shared/package.json ./packages/shared/
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/finny_be/dist ./finny_be/dist
COPY finny_be/prisma ./finny_be/prisma
COPY finny_be/package.json ./finny_be/
WORKDIR /app/finny_be
# Uploaded files (FILE_STORAGE_DIR). A named volume mounted here starts with this owner.
RUN mkdir -p storage && chown node:node storage
USER node
EXPOSE 4000
# Apply pending migrations first; `exec` replaces the shell so node receives SIGTERM directly.
# If a migration fails the container exits and `restart: always` retries it.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/main"]
