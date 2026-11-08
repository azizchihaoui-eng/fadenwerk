# Build context is the repo root (see docker-compose.yml).
FROM node:24-alpine

WORKDIR /app

# Install dependencies first so this layer is cached until a package.json changes.
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
COPY apps/api/package.json apps/api/
RUN npm ci --workspace @fadenwerk/api --include-workspace-root --ignore-scripts

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY packages/db packages/db
COPY apps/api apps/api

USER node
EXPOSE 4000

# Apply pending migrations, then start. Seeding is a separate, explicit step (see README).
CMD ["sh", "-c", "npm run migrate -w @fadenwerk/db && npm run start -w @fadenwerk/api"]
