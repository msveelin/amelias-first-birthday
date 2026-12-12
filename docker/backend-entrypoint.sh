#!/bin/sh
set -e

python manage.py migrate --noinput
python manage.py collectstatic --noinput

# One process on purpose: the channel layer is in-memory (settings.CHANNEL_LAYERS),
# so a second worker would not see the first one's game sessions.
exec daphne -b 0.0.0.0 -p 8000 --proxy-headers config.asgi:application
