FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Next.js builds these two into the app, so a change needs a rebuild.
ARG ROOT_DOMAIN
ARG API_URL=http://api:8000
ENV ROOT_DOMAIN=$ROOT_DOMAIN API_URL=$API_URL BUILD_STANDALONE=1
RUN npm run build

# Only what the running site needs, which Next.js gathers in .next/standalone.
FROM node:22-alpine
WORKDIR /app
ARG ROOT_DOMAIN
ARG API_URL=http://api:8000
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 ROOT_DOMAIN=$ROOT_DOMAIN API_URL=$API_URL
ENV HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
