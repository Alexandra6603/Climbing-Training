# syntax=docker/dockerfile:1

# --- deps: все зависимости (нужны для сборки, миграций и сида) ---
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# --- build: prisma generate + tsc ---
# Этот же этап используется сервисом migrate в docker-compose:
# в нём есть prisma CLI, tsx, схема, миграции и сид.
FROM deps AS build
COPY . .
RUN npm run build

# --- runtime: только prod-зависимости и собранный код ---
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist

USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz >/dev/null || exit 1
CMD ["node", "dist/server.js"]
