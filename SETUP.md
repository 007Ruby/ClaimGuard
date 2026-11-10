# Setup guide

The commands assume Git Bash, macOS or Linux. On Windows, replace `.venv/bin/` with `.venv/Scripts/`.

## What you need

- Python 3.12 or newer
- Node 22 or newer
- Docker Desktop, for the local test database
- A Microsoft work account, for real sign-in. Personal outlook.com accounts are refused by design.

## 1. Create the repository

Start in a new, empty folder, away from your existing code.

```bash
git init -b main
git commit --allow-empty -m "chore: initial commit"
```

## 2. Run and merge each branch

Run the scripts in order, from the repository root, on `main`. After each one, run the tests listed for it and then merge it:

```bash
git switch main
git merge --no-ff <branch-name> -m "merge: <branch-name>"
```

| Script | Branch |
| --- | --- |
| `01-backend-foundation.sh` | `chore/backend-foundation` |
| `02-users-auth.sh` | `feat/users-auth` |
| `03-data-model.sh` | `feat/data-model` |
| `04-frontend-shell.sh` | `feat/frontend-shell` |
| `05-frontend-pages.sh` | `feat/frontend-pages` |
| `06-setup-guide.sh` | `docs/setup-guide` |

### After script 01

```bash
docker compose up -d
cd backend
python -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
cp .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

Paste the printed value into `DJANGO_SECRET_KEY` in `backend/.env`. `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS` and `DATABASE_URL` already suit local development. Then run:

```bash
.venv/bin/python -m pytest
cd ..
```

### After script 02

Add these lines to `backend/.env`. The placeholders are enough for the tests.

```
FRONTEND_URL=http://localhost:5173
MICROSOFT_CLIENT_ID=replace-me
MICROSOFT_CLIENT_SECRET=replace-me
```

Then run `cd backend && .venv/bin/python -m pytest && cd ..`.

### After script 03

Run `cd backend && .venv/bin/python -m pytest && cd ..`.

### After scripts 04 and 05

```bash
cd frontend
npm ci
npm test
npm run build
cd ..
```

### After script 06

Run `cd backend && .venv/bin/python -m pytest && cd ..`.

## 3. See the app without signing in

```bash
cd frontend
cp .env.example .env.local
```

Set `VITE_PREVIEW_WITHOUT_SIGN_IN=true` in `.env.local`, then run `npm run dev` and open http://localhost:5173. This setting is ignored in production builds.

## 4. Set up Microsoft sign-in

1. In the [Microsoft Entra admin center](https://entra.microsoft.com), open **App registrations** and select **New registration**.
2. Under supported account types, choose accounts in any organizational directory.
3. Under redirect URI, choose **Web** and enter `http://localhost:5173/api/auth/microsoft/callback/`.
4. Copy the **Application (client) ID** into `MICROSOFT_CLIENT_ID` in `backend/.env`.
5. Under **Certificates & secrets**, create a client secret and copy its **Value** into `MICROSOFT_CLIENT_SECRET`.
6. Run both servers, with `VITE_PREVIEW_WITHOUT_SIGN_IN` set to `false`:

```bash
cd backend && .venv/bin/python manage.py migrate && .venv/bin/python manage.py runserver
```

```bash
cd frontend && npm run dev
```

Sign in at http://localhost:5173. Add your production callback address to the app registration when you deploy.

## 5. Move the app's database to Supabase

Tests always stay on the local Docker database. Only `DATABASE_URL` points to Supabase.

1. Create a Supabase project in the region you've decided on.
2. Select **Connect** and copy the **session pooler** connection string. Don't use the transaction pooler.
3. Put it in `DATABASE_URL` in `backend/.env`, adding `?sslmode=require` to the end. Percent-encode any special characters in the password.
4. Run `cd backend && .venv/bin/python manage.py migrate`.
5. In the project's Data API settings, turn off the Data API, because Django is the only app that should reach this database.

Each migration also turns on row level security for every table as a second layer of protection.

## Rename the product

Change `frontend/src/brand.ts` and the `<title>` in `frontend/index.html`.

## Sign in without Microsoft

For local development, add `DJANGO_DEV_SIGN_IN=true` to `backend/.env` and `VITE_DEV_SIGN_IN=true` to `frontend/.env.local`. The sign-in page then shows two test users from one company. The backend refuses to start if `DJANGO_DEV_SIGN_IN` is on while `DJANGO_DEBUG` is off.
