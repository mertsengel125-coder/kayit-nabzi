#!/bin/sh
set -eu
superset db upgrade
superset init
python /app/kn/seed.py
exec gunicorn -w 1 --threads 4 -t 100 -b 0.0.0.0:8088 'superset.app:create_app()'
