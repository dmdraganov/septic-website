#!/bin/sh
set -eu

fail() { echo "$*" >&2; exit 1; }
SITE_DOMAIN=${APP_BASE_URL#https://}
[ "$APP_BASE_URL" = "https://$SITE_DOMAIN" ] || fail 'APP_BASE_URL must use HTTPS'
SITE_DOMAIN=${SITE_DOMAIN%/}
[ "${#SITE_DOMAIN}" -le 253 ] && [ "$(printf %s "$SITE_DOMAIN" | tr -cd 'a-z0-9.-')" = "$SITE_DOMAIN" ] &&
    printf %s "$SITE_DOMAIN" | grep -Eq '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$' ||
    fail 'APP_BASE_URL must contain only the lowercase public DNS name'
export SITE_DOMAIN
if [ "$1" = domain ]; then printf '%s\n' "$SITE_DOMAIN"; exit 0; fi

header=$(printf %s "${TRUSTED_CLIENT_IP_HEADER:-X-Real-IP}" | tr '[:upper:]' '[:lower:]')
[ "$(printf %s "$header" | tr -cd 'a-z0-9-')" = "$header" ] || fail 'Invalid IP header'
case "$header" in
    x-forwarded-for) CLIENT_IP_DIRECTIVE='' ;;
    x-forwarded-*|x-middleware-*|x-nextjs-*) fail 'Reserved proxy header' ;;
    x-?*|cf-connecting-ip|true-client-ip) CLIENT_IP_DIRECTIVE="proxy_set_header $header \$remote_addr;" ;;
    *) fail 'Use an X-* IP header, CF-Connecting-IP or True-Client-IP' ;;
esac
export CLIENT_IP_DIRECTIVE

cert="/etc/letsencrypt/live/$SITE_DOMAIN/fullchain.pem"
target=/etc/nginx/conf.d/default.conf
digest=bootstrap
HTTP_ACTION='return 503;'
if [ -s "$cert" ]; then
    digest=$(sha256sum "$cert" | cut -d' ' -f1)
    HTTP_ACTION="return 308 https://$SITE_DOMAIN\$request_uri;"
fi
export HTTP_ACTION
case "$1" in
    start) ;;
    reload)
        [ "$digest" != bootstrap ] || fail 'Certificate missing'
        [ "$digest" != "$(cat /tmp/site-active-digest 2>/dev/null || true)" ] || exit 0
        ;;
    *) fail 'Expected start, reload or domain' ;;
esac

envsubst '${SITE_DOMAIN} ${HTTP_ACTION}' < /etc/nginx/site/http.template > "$target.new"
if [ "$digest" != bootstrap ]; then
    envsubst '${SITE_DOMAIN} ${CLIENT_IP_DIRECTIVE}' < /etc/nginx/site/tls.template >> "$target.new"
fi
cp "$target" "$target.previous"
mv "$target.new" "$target"
if ! nginx -t; then mv "$target.previous" "$target"; exit 1; fi
if [ "$1" = reload ]; then nginx -s reload; fi
printf '%s\n' "$digest" > /tmp/site-active-digest
if [ "$1" = start ]; then exec nginx -g 'daemon off;'; fi
