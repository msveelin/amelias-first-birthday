#!/usr/bin/env bash
# Builds and runs the whole project in Docker: MariaDB, Django and nginx.
#
#   ./deploy.sh                 build and (re)start everything
#   HTTP_PORT=8080 ./deploy.sh  publish on another host port (default 80)
#   ./deploy.sh logs            follow the logs
#   ./deploy.sh down            stop (data volumes are kept)
#   ./deploy.sh admin           create the first admin account
#
# Safe to run again after a `git pull`: it rebuilds, migrates and restarts.
set -euo pipefail
cd "$(dirname "$0")"

DOMAIN_DEFAULT="amelia-berry-first-birthday.myfi.tz"

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker with the compose plugin is required (docker compose version failed)." >&2
  exit 1
fi

secret() { od -An -N32 -tx1 /dev/urandom | tr -d ' \n'; }

# Secrets are generated once and kept in .env (gitignored). Regenerating
# DB_PASSWORD later would lock Django out of the existing database volume.
if [ ! -f .env ]; then
  umask 077
  cat > .env <<EOF
DOMAIN=${DOMAIN:-$DOMAIN_DEFAULT}
HTTP_PORT=${HTTP_PORT:-80}
DJANGO_SECRET_KEY=$(secret)
DB_PASSWORD=$(secret)
EOF
  echo "Wrote .env with fresh secrets."
fi

case "${1:-up}" in
  logs)  exec docker compose logs -f --tail=100 ;;
  down)  exec docker compose down ;;
  admin) exec docker compose exec backend python manage.py createsuperuser ;;
  up)    ;;
  *)     echo "usage: $0 [up|logs|down|admin]" >&2; exit 2 ;;
esac

docker compose up -d --build --remove-orphans

# What compose actually used: the shell's value wins over .env.
port="${HTTP_PORT:-$(sed -n 's/^HTTP_PORT=//p' .env)}"; port="${port:-80}"
domain="${DOMAIN:-$(sed -n 's/^DOMAIN=//p' .env)}"; domain="${domain:-$DOMAIN_DEFAULT}"

echo "Waiting for the site to answer on port ${port}..."
for _ in $(seq 1 60); do
  if curl -fsS -o /dev/null -H "Host: ${domain}" "http://127.0.0.1:${port}/api/event/" 2>/dev/null; then
    echo
    echo "Up: http://${domain}$([ "$port" = 80 ] || echo ":${port}")"
    echo "First admin account: ./deploy.sh admin   then sign in at /admin"
    exit 0
  fi
  sleep 2
done

echo "The site did not answer within two minutes. Recent logs:" >&2
docker compose ps >&2
docker compose logs --tail=40 backend web >&2
exit 1
