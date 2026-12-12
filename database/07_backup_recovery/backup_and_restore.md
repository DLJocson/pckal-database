<!--
    File: database/07_backup_recovery/backup_and_restore.md
    Description: PCKAL MySQL backup and restore demonstration.
-->

# PCKAL Database Backup and Restoration

## Prerequisites

- MySQL 8.0 or compatible server with `mysqldump` and `mysql` available in `PATH`.
- PowerShell 5.1 or newer on Windows.
- A backup administrator with `SELECT`, `SHOW VIEW`, `TRIGGER`, `LOCK TABLES`, and routine/event privileges.
- Restore administrator privileges to create or drop the test database.
- The source database must contain the initialized schema and sample data.
- Placeholders:
  - `<host>`: MySQL host, normally `127.0.0.1`.
  - `<port>`: MySQL port, normally `3306`.
  - `<user>`: MySQL user, normally `root`.
  - `<dump-file>`: timestamped SQL file under `database\07_backup_recovery\backups`.

## Create a complete backup

Set the password for the current PowerShell process:

```powershell
$env:MYSQL_PWD = Read-Host -MaskInput
```

Create a timestamped backup:

```powershell
.\database\07_backup_recovery\backup_database.ps1 `
  -SourceDatabase pckal_db `
  -HostName <host> `
  -Port <port> `
  -User <user>
```

The dump includes tables, indexes, data, views, triggers, stored functions, stored procedures, and events. Output is written to:

```text
database\07_backup_recovery\backups\
```

Each backup also has an SHA-256 checksum file:

```text
pckal_db_20261212_203531.sql
pckal_db_20261212_203531.sql.sha256
```

Verify the checksum:

```powershell
$dump = "<dump-file>"
$expected = (Get-Content "$dump.sha256").Split()[0]
$actual = (Get-FileHash -Algorithm SHA256 $dump).Hash
"Expected=$expected"
"Actual=$actual"
```

## Restore to a separate test database

Recreate a dedicated target database and restore:

```powershell
.\database\07_backup_recovery\restore_database.ps1 `
  -DumpFile "<dump-file>" `
  -TargetDatabase pckal_db_restore_test `
  -HostName <host> `
  -Port <port> `
  -User <user> `
  -Recreate
```

The default target is `pckal_db_restore_test`. Remove `-Recreate` to preserve an existing target database. The restore script does not modify `pckal_db`.

## Verify the restore

Run verification manually:

```powershell
$env:MYSQL_PWD = Read-Host -MaskInput
Get-Content .\database\07_backup_recovery\verify_restore.sql -Raw |
  mysql --host=<host> --port=<port> --user=<user> pckal_db_restore_test
```

Or include it in the restore:

```powershell
.\database\07_backup_recovery\restore_database.ps1 `
  -DumpFile "<dump-file>" `
  -TargetDatabase pckal_db_restore_test `
  -HostName <host> `
  -Port <port> `
  -User <user> `
  -Recreate `
  -Verify
```

The verification checks 20 tables and expected sample row counts, primary/unique/foreign-key constraints, foreign-key relationships, 8 views, 2 functions, 3 procedures, 3 triggers, and presence of key sample records.

A successful restoration reports `PASS` for table and object counts and `0` orphan rows. No constraint or sample-data check should report `FAIL`.

## Manual restore alternative

```sql
CREATE DATABASE pckal_db_restore_test
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
```

```powershell
Get-Content "<dump-file>" -Raw |
  mysql --host=<host> --port=<port> --user=<user> pckal_db_restore_test
```

## Troubleshooting

- `Access denied`: verify credentials and privileges.
- `mysqldump or mysql is not recognized`: add the MySQL Server `bin` directory to `PATH`.
- Missing objects: confirm the source was initialized with all schema and programmability scripts.
- Restore count mismatch: seed the source with `database\02_sample_data\run_all\00_seed_all_sample_data.sql`, recreate the target, and restore again.
