#!/bin/sh
# Production start (Render, Railway, Fly, any Docker host). Local docker compose uses runserver instead.
set -e
python manage.py migrate --noinput
python manage.py seed_geo
python manage.py remove_sample_data
python manage.py index_knowledge
python manage.py collectstatic --noinput
# First admin: set DJANGO_SUPERUSER_EMAIL and DJANGO_SUPERUSER_PASSWORD once, deploy, then remove them.
if [ -n "$DJANGO_SUPERUSER_EMAIL" ] && [ -n "$DJANGO_SUPERUSER_PASSWORD" ]; then
  python manage.py createsuperuser --noinput || true
fi
exec gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers ${WEB_CONCURRENCY:-2} --timeout 90 --access-logfile -
