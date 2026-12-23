# Dalla radice del repository: docker build -f frontend/Dockerfile -t ciolaflix-frontend .
FROM node:24-alpine AS build
WORKDIR /src/frontend
ENV NEXT_TELEMETRY_DISABLED=1
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY contracts/openapi.yaml /src/contracts/openapi.yaml
COPY frontend ./
RUN npm run build

FROM node:24-alpine
RUN addgroup -S -g 10001 app && adduser -S -u 10001 -G app app
WORKDIR /app
COPY --from=build /src/frontend/.next/standalone ./
COPY --from=build /src/frontend/.next/static ./.next/static
COPY --from=build /src/frontend/public ./public
# next/image conserva qui le immagini già ridotte.
RUN mkdir -p .next/cache && chown -R app:app .next/cache
USER app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
EXPOSE 3000
# La pagina di accesso non chiama il backend: dice solo se questo container funziona.
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
    CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/it/login" || exit 1
CMD ["node", "server.js"]
