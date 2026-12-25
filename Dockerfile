FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Next.js builds these two into the app, so a change needs a rebuild.
ARG ROOT_DOMAIN
ARG API_URL=http://api:8000
ENV ROOT_DOMAIN=$ROOT_DOMAIN API_URL=$API_URL
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
WORKDIR /app
ARG ROOT_DOMAIN
ARG API_URL=http://api:8000
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 ROOT_DOMAIN=$ROOT_DOMAIN API_URL=$API_URL
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
CMD ["npx", "next", "start", "--port", "3000"]
