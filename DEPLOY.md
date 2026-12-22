# Deploying Nivaas

Vercel runs the **Next.js frontend** only. The Django backend needs GDAL/PostGIS and file uploads, which Vercel's
serverless functions can't run, so it goes on a container host. Everything below has a free tier.

| Piece | Service | Free tier notes |
| --- | --- | --- |
| Frontend | **Vercel** | Hobby plan |
| Backend API (Docker) | **Render** web service | Sleeps after 15 min idle; first request then takes ~1 min |
| Database (PostgreSQL + PostGIS) | **Neon** | 0.5 GB |
| Photos & documents | **Cloudflare R2** | 10 GB, no egress fees |
| Email | Gmail SMTP (App Password) or Brevo SMTP | Gmail ~500/day |
| Chatbot model | **Google AI Studio (Gemini)** key | Free tier with rate limits; or leave `LLM_PROVIDER=none` |

Order: database → storage → backend → frontend → connect them.

## 0. Put the code on GitHub

```powershell
cd house-platform
git init
git add .
git commit -m "Nivaas"
git branch -M main
git remote add origin https://github.com/<you>/nivaas.git
git push -u origin main
```

`.env` files are git-ignored. Never commit keys.

## 1. Database: Neon

1. neon.tech → New project → region **AWS Asia Pacific (Singapore)** (closest to India) → Postgres 16.
2. Dashboard → **Connection string** → copy it. It looks like
   `postgresql://user:pass@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`
3. Change the start to **`postgis://`** (keep `?sslmode=require`). That's your `DATABASE_URL`.
   PostGIS and pg_trgm are created automatically by the first migration.

## 2. Photo storage: Cloudflare R2

1. Cloudflare dashboard → R2 → **Create bucket** `nivaas-media`.
2. Bucket → Settings → **Public access → R2.dev subdomain → Allow**. Copy the `pub-….r2.dev` host → `AWS_S3_CUSTOM_DOMAIN`.
3. R2 → **Manage API tokens → Create token** with *Object Read & Write* on that bucket.
   Copy **Access Key ID**, **Secret Access Key**, and the **S3 endpoint** `https://<account-id>.r2.cloudflarestorage.com`.

## 3. Chatbot key (optional)

aistudio.google.com/apikey → Create API key → `LLM_API_KEY`, with `LLM_PROVIDER=gemini`.
Without a key the assistant still answers from the best matching help articles and listings.

## 4. Backend: Render

1. render.com → **New → Blueprint** → pick your repo. Render reads `render.yaml` and creates `nivaas-api`.
2. Fill the values it asks for:

| Key | Value |
| --- | --- |
| `DATABASE_URL` | from step 1 (`postgis://…?sslmode=require`) |
| `FRONTEND_URL` | your Vercel URL (set a placeholder now, update after step 5) |
| `CORS_ALLOWED_ORIGINS` | same Vercel URL |
| `SUPPORT_EMAIL` | the address customers should write to |
| `LLM_API_KEY` | from step 3 (or set `LLM_PROVIDER` to `none`) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_STORAGE_BUCKET_NAME`, `AWS_S3_ENDPOINT_URL`, `AWS_S3_CUSTOM_DOMAIN` | from step 2 |
| `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` | Gmail address, 16-character App Password, `Nivaas <you@gmail.com>` |

3. To create the first admin, also add `DJANGO_SUPERUSER_EMAIL` and `DJANGO_SUPERUSER_PASSWORD`, deploy once,
   then delete both variables.
4. Deploy. When the log shows `Booting worker`, open `https://nivaas-api.onrender.com/api/v1/health/` → `{"status": "ok"}`.
   The start script runs migrations, loads Hyderabad localities, builds the chatbot index and collects admin static files.

No Redis or Celery worker is needed in production: `CELERY_TASK_ALWAYS_EAGER=True` sends emails inside the request,
and rate limits use in-process memory. (Add a Redis URL as `REDIS_URL` and a worker service later if traffic grows.)

## 5. Frontend: Vercel

1. vercel.com → **Add New → Project** → import the repo.
2. **Root Directory: `frontend`** (Framework preset: Next.js is detected).
3. Environment variable: `NEXT_PUBLIC_API_URL` = `https://nivaas-api.onrender.com/api/v1`
4. Deploy → you get `https://<project>.vercel.app`.

## 6. Connect them

On Render, set `FRONTEND_URL` and `CORS_ALLOWED_ORIGINS` to the Vercel URL (no trailing slash) → **Manual deploy**.
Preview deployments (`*.vercel.app`) are already allowed by `CORS_ALLOWED_ORIGIN_REGEXES`.

Open the Vercel URL → Register → you're live. Log in with the admin account for Partner verification and Admin tools.

## Updating

`git push` → Vercel and Render both redeploy automatically. Migrations run on every backend start.

## Custom domain (optional)

Vercel → Project → Domains → add `nivaas.in` (follow the DNS steps). Then on Render update `FRONTEND_URL`,
`CORS_ALLOWED_ORIGINS`, and for an API subdomain (`api.nivaas.in`) add it in Render → Custom domains and to `ALLOWED_HOSTS`,
then change `NEXT_PUBLIC_API_URL` on Vercel and redeploy.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Frontend says "Can't reach the server" | Render is waking up (wait a minute), or `NEXT_PUBLIC_API_URL` is wrong (it must end in `/api/v1`, then redeploy Vercel) |
| Browser console shows a CORS error | `CORS_ALLOWED_ORIGINS` must exactly match the Vercel URL, `https://` and no trailing slash |
| Render log: `could not open extension control file "postgis"` | Your database isn't Neon/PostGIS-capable, or the URL starts with `postgresql://` instead of `postgis://` |
| Photos disappear after a redeploy | `USE_S3` isn't `True` or the R2 values are wrong |
| Emails don't arrive | Check Render logs for SMTP errors; Gmail needs an App Password (2-Step Verification on) |
| Chatbot replies only with article text | No `LLM_API_KEY`, or the model returned an error (logged as "assistant LLM failed") |
