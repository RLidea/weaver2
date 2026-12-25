# ============================================
# Build argument: target application name
# Usage: docker build --build-arg APP_NAME=core .
# ============================================
ARG APP_NAME=core

# ============================================
# Stage 1: Install dependencies
# ============================================
FROM node:24-alpine AS deps

RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

RUN pnpm install --frozen-lockfile

# ============================================
# Stage 2: Build application
# ============================================
FROM node:24-alpine AS build

ARG APP_NAME

RUN corepack enable

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# pnpm 11 은 스크립트를 돌리기 전에 의존성을 맞춰 보고 모자라면 다시 설치한다 (verifyDepsBeforeRun).
# 이 이미지에는 루트 의존성만 있어 그때마다 워크스페이스 전체를 내려받으려 하고, 개발 compose 처럼
# 소스를 붙여 쓰면(.:/app) 그 설치가 호스트 폴더에 쓴다 — 끈다. 의존성이 바뀌면 이미지를 다시 짓는다.
ENV pnpm_config_verify_deps_before_run=false

# Generate Prisma Client
RUN pnpm db:generate

# Build target application
RUN pnpm build:${APP_NAME}

# ============================================
# Stage 3: Production image
# ============================================
FROM node:24-alpine AS production

ARG APP_NAME

RUN corepack enable

# Add non-root user for security
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nestjs

WORKDIR /app

# CMD 가 읽을 앱 이름. APP_NAME 이라는 이름은 쓰지 않는다 — 앱의 .env 에 같은 이름의 값(표시 이름)이
# 있어서, 그 파일을 --env-file 로 주면 CMD 가 없는 경로를 가리킨다.
ENV APP_TARGET=${APP_NAME}

# Copy package files for pnpm
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Install production dependencies only
RUN pnpm install --frozen-lockfile --prod --ignore-scripts

# Prisma 7: 생성된 클라이언트(libs/prisma/src/generated)는 webpack 번들(dist)에 함께 들어가므로
# 여기서 다시 generate 하지 않는다. 스키마·마이그레이션·prisma.config.ts 는 migrate deploy 용으로 둔다.
COPY prisma.config.ts ./
COPY apps/${APP_NAME}-backend/prisma ./apps/${APP_NAME}-backend/prisma

# prisma CLI 는 처음 쓸 때 스키마 엔진을 node_modules 안에 내려받는다. 실행 사용자(nestjs)는
# 거기에 쓸 수 없고, 컨테이너가 뜰 때 받게 두면 그때마다 레지스트리에 기댄다 — 지을 때 받아 둔다.
# (설정 파일이 읽히는지도 여기서 함께 걸린다.)
RUN ./node_modules/.bin/prisma --version

# Copy built application
COPY --from=build /app/dist ./dist

# Copy static assets (if exists)
COPY apps/${APP_NAME}-backend/src/assets ./apps/${APP_NAME}-backend/src/assets

# 실행 사용자(nestjs)가 쓰는 폴더 — 업로드 파일과 로그 파일(winston 이 logs/ 에 쓴다)
RUN mkdir -p uploads logs && chown nestjs:nodejs uploads logs

# Switch to non-root user
USER nestjs

# 앱은 PORT 를 듣는다 (없으면 4000). 이미지는 3000 으로 고정해 EXPOSE · 헬스 검사와 맞춘다.
ENV PORT=3000
EXPOSE 3000

# Health check using the existing health endpoint (URI 버전이 붙는다 — /v1/health/live)
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:${PORT}/v1/health/live || exit 1

CMD ["sh", "-c", "node dist/apps/${APP_TARGET}-backend/main"]
