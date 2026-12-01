#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
compose() { docker compose --env-file "${PRODUCTION_ENV_FILE:-.env.production}" -f compose.yml -f compose.prod.yml "$@"; }

case "${1:-}" in
    deploy|init|renew) action=$1 ;;
    *) echo 'Usage: infra/production.sh init|deploy|renew' >&2; exit 2 ;;
esac

# Serialize timer and deployment invocations for this checkout on the VPS.
if [ -z "${SEPTIC_DEPLOY_LOCKED:-}" ]; then
    export SEPTIC_DEPLOY_LOCKED=1
    exec flock -w 1800 "$PWD" sh infra/production.sh "$action"
fi

if [ "$action" != renew ]; then
    compose build app migrate nginx
    compose up -d --wait postgres redis nginx
    compose up --no-deps --force-recreate --exit-code-from migrate migrate
    if [ "$action" = init ]; then compose run --rm --no-deps seed; fi
    compose up -d --no-deps --wait app
    if compose config --services | grep -qx reminders-worker; then
        compose up -d --build --no-deps --wait reminders-worker
    fi
fi

domain=$(compose exec -T nginx site domain)
if [ "$action" = renew ]; then
    compose run --rm --no-deps certbot renew --non-interactive --no-random-sleep-on-renew
else
    compose run --rm --no-deps --entrypoint sh certbot -ec '
        exec certbot certonly --non-interactive --agree-tos --email "${ACME_EMAIL:?Set ACME_EMAIL}" \
            --webroot -w /var/www/acme --cert-name "$1" -d "$1" --keep-until-expiring
    ' sh "$domain"
fi
compose exec -T nginx site reload

if [ "$action" != renew ]; then
    compose run --rm --no-deps knowledge-sync
fi
