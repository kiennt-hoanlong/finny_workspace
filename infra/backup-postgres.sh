#!/usr/bin/env bash
# Dumps the Postgres of one environment into ./backups and keeps the newest few.
#
#   bash infra/backup-postgres.sh <environment> [label]
#
# Run it from the deploy directory on the VM, where .env and infra/ are (e.g. `cd ~/app`).
# _deploy.yml runs it with the label `pre-deploy` before it starts new containers, because the
# backend applies its migrations when it starts. docs/operations.md shows how to run it daily and
# how to restore a dump.
#
# The dump is in pg_dump's custom format. Dumps of one label beyond BACKUP_KEEP (default 7) are
# deleted, oldest first; dumps with another label are never touched.
set -euo pipefail

env_name="${1:?usage: bash infra/backup-postgres.sh <environment> [label]}"
label="${2:-manual}"
keep="${BACKUP_KEEP:-7}"
[[ "$env_name" =~ ^[a-z0-9-]+$ ]] || { echo "environment: lowercase letters, digits and dashes" >&2; exit 1; }
[[ "$label" =~ ^[a-z0-9-]+$ ]] || { echo "label: lowercase letters, digits and dashes" >&2; exit 1; }
[[ "$keep" =~ ^[1-9][0-9]*$ ]] || { echo "BACKUP_KEEP must be a positive number" >&2; exit 1; }
[ -f .env ] && [ -f infra/docker-compose.yml ] ||
  { echo "run this from the deploy directory (.env and infra/docker-compose.yml are not here)" >&2; exit 1; }

# The Postgres container of this environment's infra stack (see infra/docker-compose.yml).
postgres() {
  docker compose -p "finny-infra-$env_name" -f infra/docker-compose.yml --env-file .env \
    exec -T postgres "$@"
}

mkdir -p backups
chmod 700 backups
file="backups/${label}-$(date -u +%Y%m%dT%H%M%SZ).dump"
partial="$file.partial"
trap 'rm -f "$partial"' EXIT

# The container's own user and database name, so this follows infra/docker-compose.yml.
# stdin is /dev/null: `exec` would otherwise read the caller's stdin (a script piped over ssh).
(umask 077; postgres sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' </dev/null > "$partial")
# A file that pg_restore cannot read is not a backup: check before it gets its final name.
postgres pg_restore --list < "$partial" > /dev/null
mv "$partial" "$file"
echo "backed up the database to $PWD/$file ($(du -h "$file" | cut -f1))"

# Newest first; whatever comes after the first $keep goes.
find backups -maxdepth 1 -type f -name "${label}-*.dump" | sort -r | tail -n +"$((keep + 1))" |
  while IFS= read -r old; do
    rm -f -- "$old"
    echo "removed the old backup $old"
  done
