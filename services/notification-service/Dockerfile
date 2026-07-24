FROM node:20-alpine AS builder
WORKDIR /app
RUN npm install -g pnpm
COPY package.json tsconfig*.json nest-cli.json ./
COPY src ./src
RUN pnpm install --frozen-lockfile
RUN pnpm run build

FROM node:20-alpine
WORKDIR /app
RUN npm install -g pnpm
COPY package.json ./
RUN pnpm install --prod --frozen-lockfile
COPY --from=builder /app/dist ./dist
EXPOSE 3007
CMD ["node", "dist/main"]
