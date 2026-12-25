#!/bin/sh
# Saves the database and the uploaded files. Reads the usual PG* variables.
set -eu
: "${BACKUP_DIR:?}" "${MEDIA_DIR:?}"
KEEP_DAYS="${KEEP_DAYS:-14}"
name="$(date -u +%Y-%m-%d_%H%M%S)"
umask 077 # They contain customers' data.
mkdir -p "$BACKUP_DIR"

# Under another name until complete, so a broken backup is never taken for a good one.
pg_dump --format=custom --file="$BACKUP_DIR/$name.dump.part"
tar -czf "$BACKUP_DIR/$name.media.tar.gz.part" -C "$MEDIA_DIR" .
mv "$BACKUP_DIR/$name.media.tar.gz.part" "$BACKUP_DIR/$name.media.tar.gz"
mv "$BACKUP_DIR/$name.dump.part" "$BACKUP_DIR/$name.dump"

find "$BACKUP_DIR" -type f \( -name '*.dump' -o -name '*.tar.gz' -o -name '*.part' \) -mtime "+$KEEP_DAYS" -delete
echo "Saved $BACKUP_DIR/$name"
