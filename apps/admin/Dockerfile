# Build context is the repo root (see docker-compose.yml).

# ---------- build ----------
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/admin/package.json apps/admin/
RUN npm ci --workspace @fadenwerk/admin --include-workspace-root --ignore-scripts
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/admin apps/admin
ARG VITE_DEMO_LOGINS=true
ENV VITE_DEMO_LOGINS=$VITE_DEMO_LOGINS
RUN npm run build -w @fadenwerk/admin

# ---------- serve ----------
FROM nginx:1.27-alpine
# Rendered to conf.d/default.conf at start-up with API_UPSTREAM filled in (envsubst only touches set variables)
COPY apps/admin/nginx.conf.template /etc/nginx/templates/default.conf.template
ENV API_UPSTREAM=http://api:4000
COPY --from=build /app/apps/admin/dist /usr/share/nginx/html
EXPOSE 80
