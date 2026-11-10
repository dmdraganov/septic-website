FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY tsconfig.json ./
COPY scripts/deliver-reminders.ts ./scripts/deliver-reminders.ts
COPY src ./src
USER node
CMD ["node", "--import", "tsx", "scripts/deliver-reminders.ts", "--watch"]
