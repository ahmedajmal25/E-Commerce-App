#!/bin/sh
# Puts a backup back: sh restore.sh /backups/2026-12-25_030000
# It REPLACES what is in the database. Stop the api and jobs services first.
set -eu
: "${MEDIA_DIR:?}"
name="${1:?Give the path of a backup without .dump}"
[ -f "$name.dump" ] && [ -f "$name.media.tar.gz" ] || { echo "No complete backup called $name" >&2; exit 1; }

# One transaction: it either works completely or changes nothing.
pg_restore --clean --if-exists --no-owner --single-transaction --exit-on-error --dbname="${PGDATABASE:?}" "$name.dump"
tar -xzf "$name.media.tar.gz" -C "$MEDIA_DIR"
echo "Restored $name"
