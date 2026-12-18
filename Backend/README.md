# Awards Central Backend

Django REST Framework API for the Awards Central storefront and administration panel. The backend handles administrator and customer authentication, role based access control, products and categories, orders and payments, artist appointments, and customer product customizations.

## Contents

- [Architecture](#architecture)
- [Requirements](#requirements)
- [Configuration](#configuration)
- [Local setup](#local-setup)
- [Database and migrations](#database-and-migrations)
- [Run the server](#run-the-server)
- [API overview](#api-overview)
- [Administrator access control](#administrator-access-control)
- [Change history](#change-history)
- [Payments and email](#payments-and-email)
- [Media files](#media-files)
- [Verification](#verification)
- [Deployment notes](#deployment-notes)
- [Project layout](#project-layout)

## Architecture

- **Framework:** Django 6.1 and Django REST Framework.
- **Database:** PostgreSQL in normal settings; SQLite in the in-memory test settings.
- **Administrator authentication:** JWT bearer tokens using Simple JWT and the custom `accounts.User` model.
- **Customer authentication:** separate customer model and customer JWT authentication.
- **Authorization:** RBAC permission codes checked by API permissions. Superusers bypass RBAC checks.
- **Frontend:** the Next.js admin and storefront are in the sibling `frontend/` project.
- **Integrations:** HitPay payments, SMTP email, Google sign-in, and Cloudflare Turnstile are configured through environment variables.

## Requirements

- Python compatible with the pinned Django dependencies in `requirements.txt`.
- PostgreSQL for a normal local or deployed environment.
- Node.js and npm only when working on the sibling frontend.

Install Python dependencies in a virtual environment:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

## Configuration

Create a root `.env` file. Do not commit secrets. Minimum settings for a PostgreSQL development database:

```dotenv
SECRET_KEY=replace-with-a-long-random-secret
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
DB_NAME=awardscentral
DB_USER=postgres
DB_PASSWORD=replace-me
DB_HOST=127.0.0.1
DB_PORT=5432
```

Other supported settings:

| Variable | Purpose |
| --- | --- |
| `CORS_ALLOWED_ORIGINS` | Comma separated frontend origins. Defaults to localhost ports 3000. |
| `FRONTEND_URL`, `BACKEND_URL` | Public frontend/backend base URLs. |
| `EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_USE_SSL`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL`, `EMAIL_TIMEOUT` | SMTP delivery and password recovery email. TLS and SSL cannot both be enabled. |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID. |
| `HITPAY_API_KEY`, `HITPAY_SALT`, `HITPAY_WEBHOOK_SALT` | HitPay credentials and webhook verification. |
| `HITPAY_SANDBOX` | Select the sandbox API when true. |
| `HITPAY_SIMULATE_WHEN_UNCONFIGURED` | Permit local simulated payment flow when credentials are absent. |
| `TURNSTILE_SECRET_KEY`, `TURNSTILE_EXPECTED_HOSTNAME` | Cloudflare Turnstile verification. |

The application loads `.env` from the repository root. Django refuses to start without `SECRET_KEY`.

## Local setup

1. Install dependencies and configure `.env`.
2. Create the PostgreSQL database named in `DB_NAME` and grant access to `DB_USER`.
3. Apply migrations:

   ```powershell
   python manage.py migrate
   ```

4. Create a superuser:

   ```powershell
   python manage.py createsuperuser
   ```

5. Run the API:

   ```powershell
   python manage.py runserver
   ```

The Django admin is at `/admin/`. The API is served under `/api/`.

## Database and migrations

Each Django app owns its models and migration history. Apply migrations after pulling backend changes and before starting the application. Generate migrations after changing models with:

```powershell
python manage.py makemigrations
python manage.py migrate
```

`config.test_settings` replaces PostgreSQL with an in-memory SQLite database for automated tests. Normal settings do not create or migrate a database automatically.

## API overview

All API routes are rooted at `/api/`.

| Route prefix | Function |
| --- | --- |
| `/api/auth/` | Customer registration, sign-in, profile and password recovery; administrator sign-in, profiles, and RBAC. |
| `/api/` | Product, product category, sales, and stock movement resources. |
| `/api/customizations/` | Customer-owned product customizations. |
| `/api/orders/` | Checkout, orders, HitPay payment workflows, administrator validation, artists, and appointments. |

Administrator APIs use `Authorization: Bearer <access-token>`. Customer routes require the customer token where indicated. Read the URL patterns and serializers in each app for request fields and response schemas. DRF pagination defaults to 20 records per page unless a view defines its own behavior.

## Administrator access control

Administrator roles receive `AccessPermission` records identified by codes such as `products.view` and `orders.manage`. Permission assignments are linked through `RolePermission`; accounts receive roles through `UserRole`. `DataAccessRule` stores optional user or role scoped record access. The permission endpoint is `/api/auth/rbac/me/permissions/`.

The `audit_logs.view` permission gates access to the administrator change history. Superusers can access the history regardless of role permissions. The server enforces access even when the frontend hides a route or navigation item.

## Change history

`AccessAuditLog` stores the authenticated administrator, action, resource type and identifier, optional target user or role, JSON change details, and timestamp. The read endpoint is:

```text
GET /api/auth/rbac/audit-logs/?page=1&page_size=25
```

Optional filters: `search`, `action`, `object_type`, `actor`, `date_from`, and `date_to` (`YYYY-MM-DD`). Page size is capped at 100. Results use the standard DRF shape: `count`, `next`, `previous`, and `results`.

Entries are written for RBAC and access changes, product and category creation, edits, deletion and restoration, order validation and status changes, artist creation/edits/deletion, and artist assignment. Details contain relevant before/after values and avoid credentials. Audit history is read-only through the API.

## Payments and email

Payment processing uses HitPay when credentials are configured. Keep sandbox mode enabled for development. Webhook signatures are verified using the configured webhook salt. Payment workflows and status transitions are implemented in `apps/orders/hitpay.py` and `apps/orders/views.py`.

Email uses SMTP by default. Configure valid SMTP credentials before relying on password reset or order receipt email in a deployed environment. Do not expose credentials in logs or source control.

## Media files

Uploaded product and order files are stored below `MEDIA_ROOT` (the repository's `media/` directory by default) and served below `/media/`. Django's static media serving in `config/urls.py` is suitable for local development; use a production web server or object storage for production media.

## Verification

Run the Django system checks and test suite with the test settings:

```powershell
$env:DJANGO_SETTINGS_MODULE = "config.test_settings"
python manage.py check
python manage.py test
```

Check for model changes without generated migrations:

```powershell
python manage.py makemigrations --check --dry-run
```

The normal `check` uses project settings and therefore needs a valid `.env` and database configuration. The test settings still require `SECRET_KEY` to be present in the root environment file.

## Deployment notes

- Set `DEBUG=False`, a unique high entropy `SECRET_KEY`, strict `ALLOWED_HOSTS`, and production database credentials.
- Terminate HTTPS at a trusted proxy and configure forwarded host/protocol settings consistently with the deployment topology.
- Configure exact CORS and CSRF trusted origins for the deployed frontend.
- Use managed PostgreSQL backups and apply migrations as part of release rollout.
- Configure production HitPay, SMTP, OAuth, and Turnstile secrets through the deployment secret manager.
- Collect and serve static assets and uploaded media through production infrastructure; do not rely on Django's development server.
- Run `python manage.py check --deploy` and resolve deployment warnings before release.

## Project layout

```text
config/                 Django settings, root URLs, ASGI and WSGI
apps/accounts/          Admin and customer identity, RBAC, audit history
apps/products/          Products, categories, sales, inventory APIs
apps/orders/            Orders, payment workflows, artists, appointments
apps/customizations/    Customer product customization API
media/                  Local uploaded files (not source code)
manage.py               Django management entry point
requirements.txt        Pinned Python dependencies
```
