# PCKAL — Computer Parts Kal Online Shopping System

PUP CCIS, AY 26-27, BSCS 4-2 — Database Administration Final Project: **"PCKAL: Computer Parts Online Shopping System."**

A full-stack marketplace for buying and selling computer parts, built as a normalized MySQL 8.0 database with a REST API backend and a React single-page frontend.

## Project Architecture

| Layer    | Path        | Stack                                          | Role                                                                                                                                                                                                                                 |
| -------- | ----------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Database | `database/` | MySQL 8.0                                      | Normalized 20-table schema, 9 reporting views, 5 stored routines (`SQL SECURITY DEFINER`), 3 triggers, least-privilege RBAC roles, sample dataset, verification scripts                                                              |
| Backend  | `backend/`  | Node.js + Express + TypeScript + `mysql2`      | REST API on `:4000`. Five least-privilege connection pools (`readonly`, `app`, `inventory`, `vendor`, `admin`) map 1:1 to the MySQL security roles. JWT auth, dual-role context switching, Zod validation, structured error envelope, request-scoped SQL tracing (`X-PCKAL-SQL-Trace` header) |
| Frontend | `frontend/` | Vite + React 18 + TypeScript + Tailwind CSS v4 | SPA on `:5173` (dev). Role-guarded routing for customer / vendor / administrator workspaces, dark/light theme, `/api` dev proxy to the backend, demo observability chrome (DB-mapping badges, SQL log drawer, presentation mode) |
| Docs     | `docs/`     | PDF / Markdown                                 | Project proposal, data dictionary, execution notes (`docs/execution_order.md` is currently an empty placeholder — this README is the canonical setup guide)                                                                          |

## Database Setup & Execution Order

Run scripts in this exact order against your MySQL 8.0 instance (default port `3306`; this project was developed and verified against `127.0.0.1:3306` / MySQL Server 8.0.46):

```text
01_schema/                          # CREATE DATABASE + 20 tables
04_programmability/                 # functions/ → procedures/ → triggers/ → views/
02_sample_data/run_all/00_seed_all_sample_data.sql   # 1,044-row expanded idempotent dataset
05_security/
  01_create_mysql_roles.sql         # MySQL roles (pckal_app_readonly, etc.)
  02_grant_privileges.sql           # least-privilege GRANTs (see upgrade note inside)
  03_create_users.template.sql      # svc_pckal_* application accounts
  04_revoke_privileges.sql          # offboarding only — do NOT run during setup
  05_audit_privileges.sql           # privilege audit report
06_performance/indexes/             # catalog / inventory / orders-reporting indexes
```

**Important:**

- **Skip `05_security/04_revoke_privileges.sql`** during setup — it is an offboarding script for deprovisioning accounts, not part of installation.
- **Existing installs upgrading to the hardened grants:** after running `02_grant_privileges.sql`, run the one-time cleanup documented in that file's header comment (`REVOKE INSERT, UPDATE ON pckal_db.* FROM 'pckal_app_readwrite'` + `GRANT LOCK TABLES ON pckal_db.* TO 'pckal_app_readwrite'`). Fresh installs get the correct end state directly.
- Stored procedures with `DEFINER='root'@'127.0.0.1'` and role-grant scripts must be executed with an administrative account (e.g. MySQL Workbench as `root`); the `dba_pckal` account lacks `SYSTEM_USER`/`ROLE_ADMIN`.
- Run `02_sample_data/verification/00_check_schema_ready.sql` before seeding, and `01_verify_row_counts.sql` + `02_verify_referential_integrity.sql` afterward. Expected final dataset: **1,044 rows across 20 tables, all `PASS`, zero orphans**.
- Do not run both `02_sample_data/parts/*` and `run_all/00_seed_all_sample_data.sql` — they insert the same explicit IDs. Use the `run_all` master script (or the numbered parts, never both). Re-running the master script is safe (idempotent).
- Verification suites live in `database/08_tests/` (`schema_validation`, `constraint_tests`, `business_rule_tests`, `transaction_tests`, `security_tests`, `concurrency/`). `security_tests.sql` reads `mysql.*` privilege tables, so run it as an administrative user; expect **43/43 PASS** on a correctly hardened install.
- To reset to a clean state, drop and recreate `pckal_db`, then re-run the pipeline above.

## Backend Setup

```bash
cd backend
copy .env.example .env   # then fill in values
npm install
npm run dev            # tsx watch → http://localhost:4000
# or: npm run build && npm start   (production → node dist/server.js)
npm test               # vitest integration suite (requires seeded DB)
```

### `backend/.env`

```env
PORT=4000
NODE_ENV=development
DB_HOST=127.0.0.1
DB_PORT=3306           # use 3307 if your instance is mapped there
DB_NAME=pckal_db
DB_READONLY_USER=svc_pckal_readonly
DB_READONLY_PASSWORD=
DB_APP_USER=svc_pckal_app
DB_APP_PASSWORD=
DB_INVENTORY_USER=svc_pckal_inventory
DB_INVENTORY_PASSWORD=
DB_VENDOR_USER=svc_pckal_vendor
DB_VENDOR_PASSWORD=
DB_ADMIN_USER=svc_pckal_admin
DB_ADMIN_PASSWORD=
JWT_SECRET=            # any long random string
JWT_EXPIRES_IN=8h
# CORS_ORIGIN=http://localhost:5173   # optional comma-separated allowlist
```

The `svc_pckal_*` passwords are defined in `03_create_users.template.sql` (test values like `Pckal_App_Test#2026`). **Quote any password containing `#`** (e.g. `DB_APP_PASSWORD="Pckal_App_Test#2026"`) or the `#` will be parsed as a comment.

## Frontend Setup

```bash
cd frontend
npm install
npm run dev            # vite → http://localhost:5173 (proxies /api → :4000)
npm run build          # tsc + vite production build → dist/
npm run preview        # serve the production build locally
```

No `.env` is required for development — `vite.config.ts` proxies `/api` to `http://localhost:4000` by default. Override with `VITE_API_PROXY_TARGET` only if the backend port differs.

## Demo Observability: DB Mapping, SQL Log & Presentation Mode

Built for live classroom demos — shows which database objects back each screen and what SQL runs per request.

- **Show SQL / DB Mapping toggle** (navbar, default on, persisted in `localStorage` as `pckal-show-sql`): renders `DbBadge` pills next to UI elements identifying the backing view / procedure / function / trigger / table (`frontend/src/components/ui/DbBadge.tsx` registry covers all 9 views, 3 procedures, 2 functions, 3 triggers, and base tables).
- **SQL log drawer**: `backend/src/observability/sql-trace.ts` instruments all five mysql2 pools via `AsyncLocalStorage`, classifies every statement as `READ` / `CREATE` / `UPDATE` / `DELETE` / `PROC`, and infers fired triggers. The trace is serialized onto the `X-PCKAL-SQL-Trace` response header (success and error responses, capped at 50 events / ~12 KB). `frontend/src/api/api-client.ts` parses the header and feeds the drawer, which retains the last 25 events with endpoint, HTTP status, and timestamp.
- **Presentation mode** (navbar toggle, persisted as `pckal-presentation-mode`): hides all debug chrome — badges, SQL log button, and toggles — for clean demos via `.presentation-mode` CSS rules in `frontend/src/theme/global.css`. The navbar keeps an "Exit presentation" control so you can leave the mode.

> Note: tracing is always on and exposes SQL text in a response header. It is intended for the demo environment only — do not enable it on any deployment facing untrusted traffic.

## Seeded Demo Accounts

The demo accounts below use password **`Pckal#Demo2026`** (bcrypt `$2y$` hashes; fictional data only — not production credentials).

| Username          | Email                            | Role(s)                           | Notes                                                      |
| ----------------- | -------------------------------- | --------------------------------- | ---------------------------------------------------------- |
| `juan_dc`         | juan.delacruz@mail.example       | customer                          | Primary customer demo account                              |
| `maria_s`         | maria.santos@mail.example        | customer                          | Customer with order history                                |
| `bytebazaar_ken`  | ken.aquino@bytebazaar.example    | **customer + vendor** (dual-role) | Vendor store: Byte Bazaar PH — use for workspace switching |
| `pixelforge_rina` | rina.castillo@pixelforge.example | vendor                            | Vendor store: PixelForge Computers                         |
| `admin_marco`     | marco.villanueva@pckal.example   | administrator                     | Admin console access                                       |

Full account/vendor definitions are in `database/02_sample_data/parts/03_users_and_vendors.sql`. The expanded dataset seeds **48 users and 15 vendors**; accounts `user_id` 20–48 carry unique synthetic password hashes for data volume (status coverage, review attribution) and are not login accounts — use the six accounts above for demos.

## Verification

```bash
cd backend  && npm run build && npm test     # 85 integration tests (real MySQL)
cd frontend && npm run build                  # tsc strict + vite bundle
```

The database can be validated at any time with `database/02_sample_data/verification/01_verify_row_counts.sql` and `02_verify_referential_integrity.sql` (expect 1,044 rows, zero orphans).

## Audits & API Contract

`docs/audits/` contains the verified engineering record:

- `backend-database-contract-baseline.md` — authoritative REST contract (routes, DTOs, roles, DB objects per endpoint).
- `backend-database-audit.md` — Prompt-1 backend/database audit findings and hardening.
- `frontend-backend-database-connectivity.md` — Prompt-2 end-to-end connectivity matrix.
- `integration-test-results.md` — automated + live smoke-test evidence.
- `sample-data-inventory.md` — per-table row counts and integrity results for the 1,044-row dataset.
