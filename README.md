# RAZYNE Leads

Company → contacts → email. Sending (or marking as sent) moves the pipeline.

- `backend/` — Rust, Axum, PostgreSQL (Supabase). API on `/api`, serves `frontend/dist` in production.
- `frontend/` — React, Vite, Tailwind, shadcn/ui.

## Run in development

```powershell
cd backend; cargo run          # http://localhost:3000
cd frontend; npm run dev       # http://localhost:5173, /api is proxied to 3000
```

From a phone on the same Wi-Fi, open `http://<PC IP>:5173`.

## Run as one app

```powershell
cd frontend; npm run build
cd ../backend; cargo run --release   # http://localhost:3000
```

## Pipeline rules on send

| Before | After the email |
| --- | --- |
| Identified, On hold | Contacted |
| Any other stage | Unchanged (change it by hand when the work happens) |

Every send sets the last contact date to today, sets the first contact date if empty, and the next follow-up to today + 3 days (none for Won or Lost). The first email to a company is logged as "first", the rest as "follow-up".

## Sending

Copy `backend/.env.example` to `backend/.env`. With `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` set, the Send button sends from the server. Without them, copy the letter, send it from your mailbox, then press "Mark as sent".

The banner must be on a public URL for recipients to see it: set `VITE_BANNER_URL` in `frontend/.env` before building.
