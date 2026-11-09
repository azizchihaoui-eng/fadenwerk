# Build context is the repo root (see docker-compose.yml).

# ---------- build ----------
FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/storefront/package.json apps/storefront/
RUN npm ci --workspace @fadenwerk/storefront --include-workspace-root --ignore-scripts

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/storefront apps/storefront

# The /api proxy target is written into the build, so pass the in-network API address here.
ARG API_URL=http://api:4000
ENV API_URL=$API_URL
# Public settings baked into the browser bundle (empty = defaults for local Docker)
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ARG NEXT_PUBLIC_CHAT_WS_URL=
ARG NEXT_PUBLIC_DEMO_LOGINS=true
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_CHAT_WS_URL=$NEXT_PUBLIC_CHAT_WS_URL NEXT_PUBLIC_DEMO_LOGINS=$NEXT_PUBLIC_DEMO_LOGINS
RUN npm run build -w @fadenwerk/storefront

# ---------- run ----------
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0

COPY --from=build --chown=node:node /app/apps/storefront/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/storefront/.next/static ./apps/storefront/.next/static
# Static files (downloaded product photos); standalone output leaves public/ out
COPY --from=build --chown=node:node /app/apps/storefront/public ./apps/storefront/public

USER node
EXPOSE 3000
CMD ["node", "apps/storefront/server.js"]
