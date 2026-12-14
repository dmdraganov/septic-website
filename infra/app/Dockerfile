FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN mkdir -p /app/var/media /app/var/models && chown -R node:node /app/var

FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm ONNXRUNTIME_NODE_INSTALL=skip npm ci --include=dev

FROM deps AS tools
COPY tsconfig.json drizzle.config.ts ./
COPY src ./src
COPY knowledge ./knowledge
COPY scripts ./scripts
COPY drizzle ./drizzle
USER node

FROM deps AS build
COPY . .
ARG APP_BASE_URL
RUN APP_BASE_URL="$APP_BASE_URL" npm run build

FROM base AS app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
# Verify the traced native CPU backend in the standalone image.
RUN node -e "require('@huggingface/transformers')"
EXPOSE 3000
CMD ["node", "server.js"]
