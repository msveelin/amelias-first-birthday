#!/usr/bin/env bash
# Deploys the project from this folder (on the server: /var/data/.amelias-first-birthday).
#
# MariaDB and Django run in Docker. The Angular app is built in Docker and
# copied to frontend/dist, and the server's own nginx serves it and proxies
# /api/, /django-admin/ and /ws/ to Django (docker/nginx.conf).
#
#   ./deploy.sh         build, migrate, (re)start, install the nginx site
#   ./deploy.sh logs    follow the logs
#   ./deploy.sh down    stop (the database volume and uploads are kept)
#   ./deploy.sh admin   create the first admin account
#
# Safe to run again after a `git pull`.
set -euo pipefail
cd "$(dirname "$0")"
PROJECT_DIR="$(pwd -P)"

DOMAIN="amelia-berry-first-birthday.myfi.tz"
SITE="$DOMAIN.conf"

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker with the compose plugin is required (docker compose version failed)." >&2
  exit 1
fi

secret() { od -An -N32 -tx1 /dev/urandom | tr -d ' \n'; }

# Secrets are generated once and kept in .env (gitignored). Regenerating
# DB_PASSWORD later would lock Django out of the existing database volume.
if [ ! -f .env ]; then
  ( umask 077
    cat > .env <<EOF
DOMAIN=$DOMAIN
BACKEND_PORT=${BACKEND_PORT:-8021}
DJANGO_SECRET_KEY=$(secret)
DB_PASSWORD=$(secret)
EOF
  )
  echo "Wrote .env with fresh secrets."
fi

case "${1:-up}" in
  logs)  exec docker compose logs -f --tail=100 ;;
  down)  exec docker compose down ;;
  admin) exec docker compose exec backend python manage.py createsuperuser ;;
  up)    ;;
  *)     echo "usage: $0 [up|logs|down|admin]" >&2; exit 2 ;;
esac

# What compose will use: the shell's value wins over .env.
port="${BACKEND_PORT:-$(sed -n 's/^BACKEND_PORT=//p' .env)}"; port="${port:-8021}"

# -- 1. the Angular build, out of its image and into frontend/dist ------------
echo "== Building the frontend"
docker build -q -f docker/frontend.Dockerfile -t amelia-berry-frontend . >/dev/null
out="frontend/dist/frontend"
rm -rf "$out/browser.new"
mkdir -p "$out"
cid="$(docker create amelia-berry-frontend)"
trap 'docker rm -f "$cid" >/dev/null 2>&1 || true' EXIT
docker cp "$cid:/app/dist/frontend/browser" "$out/browser.new"
docker rm -f "$cid" >/dev/null; trap - EXIT
[ -f "$out/browser.new/index.html" ] || { echo "The frontend build produced no index.html." >&2; exit 1; }
# swap the finished build in, so nginx never serves a half-copied one
rm -rf "$out/browser.old"
[ -d "$out/browser" ] && mv "$out/browser" "$out/browser.old"
mv "$out/browser.new" "$out/browser"
rm -rf "$out/browser.old"
chmod -R a+rX "$out"

# -- 2. database and Django --------------------------------------------------
echo "== Starting the database and Django"
mkdir -p backend/media backend/staticfiles
docker compose up -d --build --remove-orphans

echo "Waiting for Django on 127.0.0.1:${port}..."
ok=""
for _ in $(seq 1 60); do
  if curl -fsS -o /dev/null -H "Host: $DOMAIN" "http://127.0.0.1:${port}/api/event/" 2>/dev/null; then ok=1; break; fi
  sleep 2
done
if [ -z "$ok" ]; then
  echo "Django did not answer within two minutes. Recent logs:" >&2
  docker compose ps >&2
  docker compose logs --tail=40 backend >&2
  exit 1
fi

# -- 3. the nginx site ---------------------------------------------------------
echo "== Installing the nginx site"
SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo"

if ! command -v nginx >/dev/null 2>&1; then
  echo "nginx is not installed on this machine, so the site was not installed." >&2
  echo "Django is up on 127.0.0.1:${port}; docker/nginx.conf is the site to install." >&2
  exit 1
fi

if [ -d /etc/nginx/sites-available ]; then
  target="/etc/nginx/sites-available/$SITE"
  link="/etc/nginx/sites-enabled/$SITE"
else
  target="/etc/nginx/conf.d/$SITE"
  link=""
fi

rendered="$(mktemp)"
sed -e "s|__PROJECT_DIR__|$PROJECT_DIR|g" -e "s|__BACKEND_PORT__|$port|g" docker/nginx.conf > "$rendered"

if $SUDO test -f "$target" && $SUDO grep -q "managed by Certbot" "$target"; then
  # certbot has added TLS to the installed copy; overwriting would drop it
  echo "Kept $target as it is (certbot manages it). Compare with docker/nginx.conf by hand if that changed."
else
  backup=""
  if $SUDO test -f "$target"; then backup="$(mktemp)"; $SUDO cp "$target" "$backup"; fi
  $SUDO install -m 644 "$rendered" "$target"
  [ -n "$link" ] && $SUDO ln -sfn "$target" "$link"
  if ! $SUDO nginx -t; then
    # put things back exactly as they were, so the other sites keep reloading
    if [ -n "$backup" ]; then $SUDO cp "$backup" "$target"; else $SUDO rm -f "$target" ${link:+"$link"}; fi
    echo "nginx rejected the site config; it was not installed and nginx was not reloaded." >&2
    exit 1
  fi
fi
rm -f "$rendered"

if command -v systemctl >/dev/null 2>&1 && systemctl is-active --quiet nginx; then
  $SUDO systemctl reload nginx
else
  $SUDO nginx -s reload
fi

# -- 4. the same checks a browser would make, through nginx --------------------
fail=""
check() { # path, what it proves
  code="$(curl -s -o /dev/null -w '%{http_code}' -H "Host: $DOMAIN" "http://127.0.0.1$1" || true)"
  case "$code" in
    200|301|302) echo "  ok   $code  $1  ($2)" ;;
    *) echo "  FAIL $code  $1  ($2)"; fail=1 ;;
  esac
}
echo "== Checking through nginx"
check /            "the Angular app"
check /schedule    "a deep link falls back to index.html"
check /api/event/  "the API reaches Django"
check /django-admin/login/ "Django's admin"

if [ -n "$fail" ]; then
  echo "Something above did not answer. If / fails with 403, nginx's user cannot read $PROJECT_DIR:" >&2
  echo "every folder on the way down needs o+x (namei -l $PROJECT_DIR/frontend/dist/frontend/browser/index.html)." >&2
  exit 1
fi

echo
echo "Up: http://$DOMAIN"
echo "First admin account: ./deploy.sh admin   then sign in at /admin"
