# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH HUSKY=0
RUN corepack enable && apk add --no-cache openssl
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm prisma generate && pnpm build

FROM deps AS prod-deps
COPY prisma ./prisma
RUN pnpm prune --prod && pnpm prisma generate

FROM base AS runner
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY prisma ./prisma
COPY package.json ./
USER node
EXPOSE 3000
# Apply pending migrations first; `exec` replaces the shell so node receives SIGTERM directly.
# If a migration fails the container exits and `restart: always` retries it.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/main"]
