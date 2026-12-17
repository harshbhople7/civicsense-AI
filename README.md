# CivicSense AI

AI-powered community issue reporting and management platform. Citizens report potholes, garbage accumulation and broken streetlights with a photo and a location; the platform merges duplicate reports and ranks what is most urgent; authorities manage complaints from an admin dashboard.

> **Status:** Phase 1 (foundation), Phase 2 (UI) and Phase 3 (backend, database, authentication) are complete and connected. The image-classification model arrives in a later phase (see [What is and isn't AI yet](#what-is-and-isnt-ai-yet)).

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | React (Vite), Tailwind CSS v4, React Router, Recharts, Leaflet + OpenStreetMap, Lucide icons |
| Backend | Python, Flask, Flask-SQLAlchemy, PyMySQL, Flask-CORS, Flask-Limiter, Pillow |
| Database | MySQL 8 |
| API | REST (JSON), cookie-session authentication |

## Project structure

```
civicsense-ai/
├── backend/
│   ├── app/
│   │   ├── __init__.py        # app factory
│   │   ├── config.py          # env-driven config (refuses to start if incomplete/unsafe)
│   │   ├── security.py        # sessions, hashing, role decorators, CSRF guard, headers
│   │   ├── errors.py  responses.py  validation.py
│   │   ├── models/            # users, complaints (+ ai_analysis, duplicate_groups, status_history)
│   │   ├── services/          # images, priority, geo, complaints, stats
│   │   ├── routes/            # health, auth, complaints, admin, uploads, public
│   │   └── cli.py             # init-db, create-admin, dump-schema
│   ├── database/schema.sql    # generated reference of the MySQL schema
│   ├── tests/                 # 94 automated tests (real MySQL)
│   ├── uploads/               # complaint photos (git-ignored)
│   ├── requirements.txt  requirements-dev.txt  .env.example  run.py
└── frontend/                  # React app (see src/pages, src/services, src/auth)
```

## Prerequisites

Node.js 20+, Python 3.10+ (3.12 recommended), MySQL 8.

## 1. Database

Log in to MySQL as an admin and create the database, a dedicated user, and a separate **test** database (the tests wipe their database, so they must never share it with your real data):

```sql
CREATE DATABASE civicsense CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE civicsense_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'civicsense_app'@'localhost' IDENTIFIED BY 'choose-a-strong-password';
GRANT ALL PRIVILEGES ON civicsense.* TO 'civicsense_app'@'localhost';
GRANT ALL PRIVILEGES ON civicsense_test.* TO 'civicsense_app'@'localhost';
FLUSH PRIVILEGES;
```

> MySQL users are host-specific. If you set `DB_HOST=127.0.0.1`, create the user for `'127.0.0.1'` too (or use `DB_HOST=localhost`).

## 2. Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate              # Windows PowerShell: venv\Scripts\Activate.ps1
pip install -r requirements.txt

cp .env.example .env                  # Windows: copy .env.example .env
python -c "import secrets; print(secrets.token_hex(32))"   # paste the output as SECRET_KEY in .env
# Also set DB_USER, DB_PASSWORD (and DB_NAME / DB_HOST if different) in .env

flask --app run init-db               # creates the five tables
flask --app run create-admin          # prompts for name, email and password (hidden)
python run.py                         # http://localhost:5000
```

- `init-db` is safe to repeat. The table definitions are in `app/models`; `backend/database/schema.sql` is a generated copy (`flask --app run dump-schema`) you can run directly in MySQL if you prefer SQL.
- **Citizens register themselves** through the app. **Admins can only be created with `create-admin`**: the API never accepts a role from a client. For scripts, set the password in the `ADMIN_PASSWORD` environment variable instead of the prompt (never put it on the command line).

## 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env                  # VITE_USE_SAMPLE_DATA=false uses the real API
npm run dev                           # http://localhost:5173
```

Open `http://localhost:5173`, create a citizen account, and report an issue. Sign in with the admin account to reach the authority dashboard.

Set `VITE_USE_SAMPLE_DATA=true` to run the UI on built-in sample data with no backend or accounts (UI development only; a "Sample data" badge is shown). Sample fixtures live only in `frontend/src/data/sample/`.

## Configuration

**backend/.env**

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `SECRET_KEY` | yes | – | Signs session cookies. At least 32 characters. |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | yes | – | MySQL credentials / database |
| `DB_HOST`, `DB_PORT` | no | `127.0.0.1`, `3306` | MySQL location |
| `CORS_ORIGINS` | no | – | Comma-separated browser origins allowed to call the API with cookies. `*` is refused. |
| `SESSION_COOKIE_SECURE` | no | `0` | Set `1` when served over HTTPS |
| `UPLOAD_DIR` | no | `uploads` | Photo storage folder |
| `MAX_IMAGE_MB`, `MAX_REQUEST_MB` | no | `8`, `10` | Largest photo / largest request body |
| `DUPLICATE_RADIUS_M` | no | `50` | Same-category reports within this distance are merged |
| `RATELIMIT_ENABLED` | no | `1` | Brute-force protection on login/register |
| `HOST`, `PORT`, `FLASK_DEBUG` | no | `0.0.0.0`, `5000`, `0` | Server settings |

**frontend/.env**: `VITE_USE_SAMPLE_DATA` (default `false`), `VITE_API_BASE_URL` (default `/api`; use the full backend URL in production), `VITE_BACKEND_URL` (dev-proxy target, default `http://localhost:5000`).

## API reference

Base path `/api`. Authentication is a cookie session (`civicsense_session`, HttpOnly, SameSite=Lax) created by register/login. **Every POST/PUT/PATCH/DELETE must send the header `X-Requested-With`** (any value) or it is refused with 403 `csrf_failed`.

### Response format

```jsonc
// success
{ "success": true, "data": { ... }, "meta": { ... } }     // meta only on lists
// failure
{ "success": false, "error": { "code": "validation_error", "message": "...", "fields": { "email": "..." } } }  // fields only on 422
```

### Status codes used

`200` OK · `201` created · `400` malformed JSON · `401` not signed in · `403` wrong role / CSRF · `404` not found · `405` method not allowed · `409` conflict (email taken, status unchanged) · `413` upload too large · `415` wrong content type · `422` validation failed · `429` rate limited · `500` unexpected error (details are logged, never returned) · `503` database unreachable

### Endpoints

| Method | Path | Who | Purpose |
|--------|------|-----|---------|
| GET | `/api/health` | public | API and database health (real `SELECT VERSION()`) |
| POST | `/api/auth/register` | public | Create a **citizen** account and sign in. Body: `name`, `email`, `password` (8-128 chars, a letter and a number). 201 / 409 / 422 |
| POST | `/api/auth/login` | public | Sign in. Body: `email`, `password`. 200 / 401 / 422 / 429 |
| POST | `/api/auth/logout` | public | End the session (idempotent). 200 |
| GET | `/api/auth/me` | signed in | Current user. 200 / 401 |
| POST | `/api/complaints` | citizen | Submit a complaint with its photo. `multipart/form-data`: `photo`, `category` (`pothole`/`garbage`/`streetlight`), `description` (10-500), `latitude`, `longitude`, optional `address`. 201 / 413 / 415 / 422 |
| PUT | `/api/complaints/{id}/image` | owner or admin | Replace a complaint's photo. `multipart/form-data`: `photo`. 200 / 403 / 404 / 422 |
| GET | `/api/complaints/mine` | citizen | Your complaints, with status history |
| GET | `/api/complaints/nearby?lat=&lng=` | citizen | Other people's open complaints within 15 km, nearest first |
| GET | `/api/complaints/{id}` | signed in | One complaint with history. `{id}` is `CS-1001` or `1001`. 404 if unknown |
| PATCH | `/api/complaints/{id}/status` | **admin** | Body: `status` (`pending`/`in_progress`/`resolved`), optional `note`. Reports merged into this one follow it. 200 / 403 / 404 / 409 / 422 |
| GET | `/api/admin/complaints` | **admin** | All complaints, highest priority first. Filters: `status`, `category`, `priority` (`high`/`medium`/`low`), `q`, `page`, `limit` (max 200) |
| GET | `/api/admin/stats` | **admin** | Totals, 8-week trend, counts by category and by status |
| GET | `/api/public/impact` | public | Aggregate counts for the landing page (reports, resolved, average hours to first response, duplicates merged) |
| GET | `/api/uploads/{filename}` | signed in | A stored photo. Only server-generated names are served |

## Database

Five tables, created by `flask --app run init-db`:

| Table | Columns |
|-------|---------|
| `users` | `user_id`, `name`, `email` (unique), `password_hash`, `role` (`citizen`/`admin`), `created_at` |
| `complaints` | `complaint_id` (starts at 1001), `user_id`, `category`, `description`, `image_path`, `latitude`, `longitude`, `status`, `created_at`, **`address`** |
| `ai_analysis` | `analysis_id`, `complaint_id`, `detected_category`, `confidence`, `priority_score` |
| `duplicate_groups` | `group_id`, `complaint_id` (the duplicate), `primary_complaint_id` (the report it was merged into) |
| `status_history` | `history_id`, `complaint_id`, `old_status`, `new_status`, `updated_at`, **`updated_by`**, **`note`** |

The bold columns are small additions to your specification: `address` stores the optional landmark from the report form, and `updated_by` / `note` let the history show who changed a status and the message citizens read.

## What is and isn't AI yet

- **Priority score** is a deterministic rule today: category severity (pothole 55, streetlight 45, garbage 40) plus 12 points per merged duplicate, capped at +35. It is stored in `ai_analysis.priority_score`.
- **Duplicate detection** is geographic: a new report of the same category within `DUPLICATE_RADIUS_M` of an open report is merged into it.
- **Detected category and confidence** (`ai_analysis.detected_category`, `confidence`) stay `NULL` until the image model is added. The UI says "AI photo check pending" rather than showing invented numbers.

## Security notes

- Passwords are hashed with scrypt (salted, per user); plain text is never stored or returned. Login gives the same error for an unknown email and a wrong password.
- Sessions are signed HttpOnly cookies. Routes are protected on the **server** (401 signed out, 403 wrong role); the React route guards are only for UX.
- Photos are validated by extension **and** by decoding the bytes (JPEG/PNG/WebP only), size-limited, decompression-bomb protected, re-encoded (this strips EXIF/GPS metadata) and saved under a random name. The client's file name is never used.
- All input is validated server-side; SQL goes through the ORM (parameterised).
- CORS allows only the origins in `CORS_ORIGINS`; state-changing requests need the `X-Requested-With` header; login and registration are rate limited.
- For production: serve over HTTPS and set `SESSION_COOKIE_SECURE=1`, use a persistent rate-limit store (`RATELIMIT_STORAGE_URI`, e.g. Redis), and run behind a real WSGI server (gunicorn/waitress) rather than `python run.py`.

## Testing

### Automated backend tests (94 tests, real MySQL)

```bash
cd backend
pip install -r requirements-dev.txt
pytest                      # uses the civicsense_test database; refuses any database not ending in _test
```

They cover registration/login/logout, password hashing, role separation for every protected endpoint, complaint submission, image validation (wrong types, disguised files, oversize, traversal names, metadata stripping, decompression bombs), duplicate merging and priority, status updates and history, statistics, CORS, CSRF, rate limiting and the JSON envelope on every error code.

### Manual API testing with curl (or Postman)

```bash
B=http://localhost:5000/api; H='X-Requested-With: curl'

# register (cookie saved to a jar) and submit a complaint with a photo
curl -c jar.txt -H "$H" -H 'Content-Type: application/json' \
  -d '{"name":"Priya Nair","email":"priya@example.com","password":"Citizen-Pass1"}' $B/auth/register
curl -b jar.txt -H "$H" -F category=pothole -F "description=Deep pothole at the bus stop." \
  -F latitude=12.9784 -F longitude=77.6408 -F photo=@pothole.jpg $B/complaints
curl -b jar.txt $B/complaints/mine

# role separation: this must return 403
curl -b jar.txt $B/admin/stats

# admin: sign in with the account you created via create-admin
curl -c admin.txt -H "$H" -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.com","password":"..."}' $B/auth/login
curl -b admin.txt $B/admin/complaints
curl -b admin.txt -X PATCH -H "$H" -H 'Content-Type: application/json' \
  -d '{"status":"in_progress","note":"Crew dispatched."}' $B/complaints/CS-1001/status
curl -b admin.txt $B/admin/stats
```

In **Postman**, send requests to `http://localhost:5000/api/...`, enable cookies (Postman keeps the session cookie automatically), add the header `X-Requested-With: postman` to POST/PUT/PATCH requests, and use *Body → form-data* (with `photo` set to *File*) for complaint submission.

### Frontend checks

```bash
cd frontend && npm run lint && npm run build
```

## Troubleshooting

- **`Configuration error: Missing required environment variable ...`**: create `backend/.env` from `.env.example` and fill in `SECRET_KEY` and the `DB_*` values.
- **Health shows the database offline / `Access denied for user ...@'127.0.0.1'`**: check MySQL is running and the user exists for the host you connect from (step 1).
- **Sign-in works but you are bounced back to the login page**: the browser must send the session cookie; use the Vite dev server at `http://localhost:5173` (it proxies `/api`), and keep `CORS_ORIGINS` equal to that origin if you call the API from elsewhere.
- **`403 csrf_failed`**: add the `X-Requested-With` header to POST/PUT/PATCH requests (the React app does this automatically).
- **Map tiles are blank**: they come from OpenStreetMap and need internet access in the browser.
