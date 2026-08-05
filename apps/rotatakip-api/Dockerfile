# syntax=docker/dockerfile:1

FROM node:22-alpine AS dependencies
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/rotachat-api/package.json ./apps/rotachat-api/package.json
COPY apps/rotachat-web/package.json ./apps/rotachat-web/package.json
COPY apps/rotatakip-api/package.json ./apps/rotatakip-api/package.json
COPY apps/rotatakip-web/package.json ./apps/rotatakip-web/package.json
COPY packages/contracts/package.json ./packages/contracts/package.json
COPY packages/database/package.json ./packages/database/package.json
COPY packages/rotachat-client/package.json ./packages/rotachat-client/package.json
RUN --mount=type=cache,target=/root/.npm npm ci

FROM dependencies AS build
COPY apps/rotatakip-api ./apps/rotatakip-api
RUN npm --workspace rotatakip-api run build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/rotatakip-api/package.json ./package.json
COPY --from=build --chown=node:node /app/apps/rotatakip-api/dist ./dist

USER node
EXPOSE 3100
CMD ["node", "dist/main.js"]
