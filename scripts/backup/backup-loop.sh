#!/bin/sh
# Daily dump of the production database into /backups (../jobtrove-backups on the host), in the
# custom format pg_restore reads. The newest KEEP_DAYS days are kept. Runs inside the backup
# service of docker-compose.yml.
set -eu

KEEP_DAYS="${KEEP_DAYS:-14}"
# DATABASE_URL comes from .env.production; the file name takes the database name from it.
NAME="$(basename "${DATABASE_URL%%\?*}")"
HOUR="${BACKUP_HOUR:-3}"

dump() {
  stamp="$(date +%Y-%m-%d-%H%M)"
  file="/backups/${NAME}-${stamp}-daily.dump"
  if pg_dump -d "$DATABASE_URL" -Fc -f "$file.part"; then
    mv "$file.part" "$file"
    echo "backup: wrote $file"
  else
    rm -f "$file.part"
    echo "backup: pg_dump failed" >&2
  fi
  find /backups -name "${NAME}-*-daily.dump" -mtime +"$KEEP_DAYS" -print -delete
}

# One right after start, so a fresh deploy is covered; then every day at HOUR.
dump

while true; do
  now="$(date +%s)"
  next="$(date -d "$(date +%Y-%m-%d) ${HOUR}:00" +%s)"
  if [ "$next" -le "$now" ]; then
    next=$((next + 86400))
  fi
  sleep $((next - now))
  dump
done
