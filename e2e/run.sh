#!/bin/sh
# Starts the full system in a separate Compose project, runs the suite with the videos on the site and then on a separate
# platform, and cleans up.
# Only Docker is needed. The report ends up in e2e/playwright-report.
set -eu
cd "$(dirname "$0")/.."

# Values valid only in this temporary system
export DB_PASSWORD=e2e-only JWT_SECRET=e2e-only-secret-with-more-than-32-bytes TMDB_API_TOKEN=e2e-only
export ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=e2e-only-password
export COOKIES_SECURE=false PLAYBACK_MANIFEST=/media/playback.yaml MEDIA_DIR=media

project=${E2E_PROJECT:-ciolaflix-e2e}
compose() {
    docker compose -p "$project" --env-file /dev/null -f compose.yaml -f e2e/compose.yaml "$@"
}
cleanup() {
    status=$?
    if [ "$status" -ne 0 ]; then
        compose logs --no-color --tail 60 backend frontend proxy || true
    fi
    rm -rf e2e/playwright-report e2e/test-results
    docker cp "$project-tests:/app/playwright-report" e2e/playwright-report 2>/dev/null || true
    docker cp "$project-tests:/app/test-results" e2e/test-results 2>/dev/null || true
    docker rm -f "$project-tests" >/dev/null 2>&1 || true
    compose --profile tests down --volumes --rmi local --remove-orphans >/dev/null 2>&1 || true
    exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

compose --profile tests build
for domain in "" media.example.org; do
    echo "Videos on ${domain:-the site}"
    export MEDIA_DOMAIN="$domain"
    compose up --wait proxy storage
    docker rm -f "$project-tests" >/dev/null 2>&1 || true
    compose run --no-deps --name "$project-tests" tests
done
