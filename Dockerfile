FROM node:24-alpine AS client
WORKDIR /build
COPY client/package*.json ./
RUN npm ci --include=dev
COPY client/ ./
RUN npm run build
FROM node:24-alpine
WORKDIR /app
COPY server/ server/
COPY package.json ./
COPY --from=client /build/dist client/dist
ENV STOCKPILOT_MODE=readonly PORT=8080 HOST=0.0.0.0 STOCKPILOT_DB=/tmp/stockpilot-demo.db
EXPOSE 8080
USER node
CMD ["node","server/index.mjs"]
