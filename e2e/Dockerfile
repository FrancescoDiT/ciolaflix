# Dalla radice del repository, tramite e2e/run.sh
FROM node:24-alpine AS tmdb
WORKDIR /app
COPY e2e/tmdb.mjs ./
COPY e2e/fixtures ./fixtures
COPY frontend/src/mocks/sample.webm ./fixtures/sample.webm
USER node
HEALTHCHECK --interval=2s --timeout=2s --retries=10 CMD wget -q -O /dev/null http://127.0.0.1:4000/health || exit 1
CMD ["node", "tmdb.mjs"]

# La versione deve coincidere con quella di @playwright/test in package.json
FROM mcr.microsoft.com/playwright:v1.66.1-noble AS tests
WORKDIR /app
COPY e2e/package.json e2e/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY e2e/playwright.config.ts ./
COPY e2e/tests ./tests
CMD ["npx", "playwright", "test"]
