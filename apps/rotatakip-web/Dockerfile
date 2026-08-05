# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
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

COPY apps/rotatakip-web ./apps/rotatakip-web
ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}
RUN npm --workspace rotatakip-web run build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
COPY apps/rotatakip-web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build --chown=101:101 /app/apps/rotatakip-web/dist /usr/share/nginx/html

EXPOSE 8080
