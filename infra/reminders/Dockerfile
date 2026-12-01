FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm ONNXRUNTIME_NODE_INSTALL=skip npm ci --include=dev
COPY tsconfig.json ./
COPY scripts/deliver-reminders.ts ./scripts/deliver-reminders.ts
COPY src ./src
RUN ./node_modules/.bin/esbuild scripts/deliver-reminders.ts --bundle --platform=node --target=node24 --external:pg-native --outfile=reminders.cjs

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/reminders.cjs ./
ENV NODE_ENV=production
USER node
CMD ["node", "reminders.cjs", "--watch"]
