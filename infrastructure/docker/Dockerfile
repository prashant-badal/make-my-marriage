FROM node:24-bookworm-slim AS base
RUN npm install -g pnpm@10.28.2
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1 TURBO_TELEMETRY_DISABLED=1
FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile
ARG APP
ARG NEXT_PUBLIC_API_URL
RUN pnpm turbo run build --filter=@mmm/${APP}...
FROM base AS runtime
ARG APP
ENV NODE_ENV=production
COPY --from=build --chown=node:node /repo /repo
WORKDIR /repo/apps/${APP}
USER node
CMD ["pnpm","start"]
