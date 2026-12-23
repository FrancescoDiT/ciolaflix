# Updating to the new data model

The first start of this version converts the database (`V3__data_model.sql`). Accounts, passwords, lists and positions are
kept; everyone has to log in again. The site is down while the images are replaced and the data is converted.

Run the commands from the folder with `compose.yaml` and `.env`.

## 1. Keep a way back

Stop the backend, so that nothing changes after the copy, then save the database and the current images:

```bash
docker compose stop backend
```

```bash
docker compose exec -T db sh -c 'MYSQL_PWD="$MARIADB_PASSWORD" mariadb-dump -u "$MARIADB_USER" --single-transaction "$MARIADB_DATABASE"' > before-v3.sql
```

```bash
for part in backend frontend; do docker tag "ciolaflix-${part}:latest" "ciolaflix-${part}:before-v3"; done
```

The last line of `before-v3.sql` must be `-- Dump completed on …`: otherwise the copy is not complete.

## 2. Update

With the new version of the repository checked out:

```bash
docker compose up --build --wait
```

## 3. If the conversion fails

The backend does not start and its log says why. The tables in use are untouched until the last statement of the
conversion. Stop the backend before correcting anything, because it keeps restarting:

```bash
docker compose stop backend
```

**`Migration checksum mismatch for migration version 1`**: the database is older than the translation of a comment in that
file, and the conversion has not begun. Record the new checksum and start again:

```bash
docker compose exec -T db sh -c 'MYSQL_PWD="$MARIADB_PASSWORD" mariadb -u "$MARIADB_USER" "$MARIADB_DATABASE" -e "update flyway_schema_history set checksum = -1972374129 where version = 1 and checksum = -426985143"'
```

```bash
docker compose up --wait
```

**A row was refused**: correct it, remove the trace of the failed attempt and start again:

```bash
docker compose exec -T db sh -c 'MYSQL_PWD="$MARIADB_PASSWORD" mariadb -u "$MARIADB_USER" "$MARIADB_DATABASE" -e "delete from flyway_schema_history where success = 0"'
```

```bash
docker compose up --wait
```

To give up instead, go back as described below.

## 4. Going back

The previous version cannot read the new tables, so the copy has to be restored. **Whatever was done after the update is
lost.**

```bash
docker compose stop backend frontend
```

```bash
docker compose exec -T db sh -c 'MYSQL_PWD="$MARIADB_PASSWORD" mariadb -u "$MARIADB_USER" -e "drop database $MARIADB_DATABASE; create database $MARIADB_DATABASE"'
```

```bash
docker compose exec -T db sh -c 'MYSQL_PWD="$MARIADB_PASSWORD" mariadb -u "$MARIADB_USER" "$MARIADB_DATABASE"' < before-v3.sql
```

```bash
for part in backend frontend; do docker tag "ciolaflix-${part}:before-v3" "ciolaflix-${part}:latest"; done
```

```bash
docker compose up --no-build --wait
```

## 5. Once everything works

- Delete `before-v3.sql`: it holds emails and password hashes, even of accounts deleted later.
- The previous tables are still in the database as `old_*`. Deleting an account also removes it from there. A later
  migration will drop them, together with `UserRepository.removeOldCopy`.
