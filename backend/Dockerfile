FROM ghcr.io/puppeteer/puppeteer:25.11.0

USER root
WORKDIR /app

ENV PUPPETEER_SKIP_DOWNLOAD=false

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

COPY . .
RUN npm run build

RUN chown -R pptruser:pptruser /app
USER pptruser

ENV NODE_ENV=production
EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
