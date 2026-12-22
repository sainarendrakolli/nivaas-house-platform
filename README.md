<<<<<<< HEAD
# Nivaas — build or buy your home

Location-based platform for people building or buying a home in Hyderabad, plus the developers, interior studios, shops, land sellers, workers and organizations who serve them.

## What's in this version

**Backend (Django + PostGIS):** accounts with passwords and per-type portals, partner profiles (logo, photos, documents, Verified badge, team members), listings with photos and room walkthroughs, unit inventory, enquiries/bookings/job requests as conversations, wishlist, build project, shop orders, reviews, requirements and proposals, admin-managed material prices and Build sidebar, and a **RAG help assistant**.

**Frontend (Next.js):** landing page, register/login, the customer dashboard, a separate partner portal per account type, admin tools, map views (Leaflet + OpenStreetMap) and the assistant panel on the right of every page.

**Deploying:** see [DEPLOY.md](DEPLOY.md) (Vercel frontend, Render backend, Neon PostGIS, Cloudflare R2).

| Area | Pages |
| --- | --- |
| Public | Landing, `/register`, `/login`, `/forgot-password`, `/reset-password` |
| Customer: build | Overview, Lands, Budget estimate, House design (soon), Developers + profile, Interiors + studio page, Paints, Materials, Workers |
| Customer: buy | Browse homes (cards or map), home detail (towers, floors, real units, room tour), Wishlist, Compare (with distance to your saved places) |
| Customer: activity | Messages, Orders & bookings, Sell my land, Account |
| Partner portal | Dashboard, profile (logo, photos, documents, Verified badge), forms for their type (below), Units, Inbox, Orders (shops), Opportunities, Requirements, Team |
| Admin | Partner verification, Admin tools (metrics, hide listings, hide reviews, material prices, Build sidebar), Django admin |

## Accounts and portals

At `/register` the user picks what they are. Login sends each type to its own area; partners can't open the customer area and customers can't open `/partner`.

| Register as | Lands on | What they add | Where customers see it |
| --- | --- | --- | --- |
| General user | `/dashboard` | — | Build and buy pages |
| Developer | `/partner` | Logo & photos, My works and Homes for sale (cover photos + room photos for the walkthrough), Lands | Developers, developer profile, Browse homes, Lands |
| Interior designer / team | `/partner` | Logo & photos, Portfolio projects (with room photos) | Interiors → Designers, studio page |
| Shop (paints, materials, tiles, hardware, furniture) | `/partner` | Products with pack sizes, prices, colours, photos | Paints, Materials, or Interiors → Furniture / Lighting / Decor |
| Land seller | `/partner` | Plots with photos | Lands |
| Worker | `/partner` | Trade profile, availability | Workers |
| Organization | `/partner` | Project requirements | Developers and workers see them under Opportunities and send proposals |

Every form saves to the database and shows to customers immediately. Photos: JPG/PNG/WEBP, up to 5 MB each, 40 per item.

**Room walkthrough:** on My works, Homes for sale and interior Portfolio, partners add *cover photos* plus *room photos* tagged with a room name (Living room, Kitchen, Master bedroom…). Customers get "Walk through N rooms": the first room is the hub with arrows to every other room; each room has arrows back, to its next view and to the next room. Homes without room photos show a labelled illustration instead.

**Customer ↔ partner:** every "Send enquiry", "Book consultation / site visit / painter visit" and worker "Hire" is a conversation: the partner sees it in **Inbox** (with phone and email), replies, and marks it Accepted / Declined / Completed; the customer follows it in **Messages**. Both get an email for each new request, reply and status change. Unread counts show in the sidebars.

**Orders:** the cart checks out into one order per shop, priced from the database (cash on delivery). Shops move orders Placed → Confirmed → Out for delivery → Delivered; customers can cancel while Placed.

**Reviews:** allowed only after an enquiry, booking or order with that partner; one per partner; updates the partner's rating. Admins can hide reviews.

**Units:** a home for sale creates every unit from towers × floors × units per floor (0.5% premium per floor). Developers edit each unit's price, BHK, size, facing and status (available, on hold, booked, sold), or bulk-update. Customers see the real status in the floor picker.

**Requirements & proposals:** organizations and developers post requirements; other partners see them under Opportunities (matching ones flagged), send proposals with a quote; the poster shortlists or declines.

**Team:** a partner owner adds staff by email; they get a set-password link and work in the same portal.

**Budget estimator:** quantities × the admin-managed material and labour rates (city-wide, with optional per-locality overrides and history). When partners record the private actual cost of finished projects, the estimate blends toward the median real ₹/sq ft (in the locality once 3+ projects exist).

**Help assistant (RAG):** the "Ask Nivaas" button opens a panel on the right. Questions are answered from (1) help articles in `backend/apps/assistant/knowledge/*.md` (and any added in Django admin) and (2) live data: partners, plots, homes with unit availability, products, past work and current material rates. Retrieval uses PostgreSQL full-text search with trigram matching, boosted by the locality, listing type and budget in the question ("plots in Kondapur under 1 crore"). The top passages go to the configured model (`LLM_PROVIDER`: gemini, anthropic, openai, groq or any OpenAI-compatible server) with instructions to answer only from them and cite sources; answers link to the pages they came from. Without a key it answers straight from the best passages. The index updates automatically when partners edit; every question is logged with thumbs up/down in Django admin → Chat logs.

**No sample data:** the site starts empty and fills with what real partners add. Old sample partners are deleted automatically on backend start (`remove_sample_data`; real accounts are never touched). `seed_providers` / `seed_listings` still exist for local demos if you ever want them.

**Verification:** partners go live as soon as they register (`PROVIDER_AUTO_PUBLISH=True`, the default). From their profile they can **Request Verified badge**; an admin verifies, rejects (with a reason) or suspends at `/dashboard/moderation` or in Django admin. Suspended partners and their listings disappear from customer pages. Set `PROVIDER_AUTO_PUBLISH=False` in `backend/.env` to require approval before anyone goes live.

**Passwords:** min 8 characters, not common or all-numbers. "Forgot password" emails a reset link valid for 3 days. Accounts made with the old email-only sign-in have no password: use **Forgot password** once to set one.

To get an admin on the website: `createsuperuser`, then log in at `/login` with that email and password.

## Run it (Windows)

Requirements: Docker Desktop (WSL 2) and Node.js 20+.

```powershell
cd house-platform
copy backend\.env.example backend\.env
docker compose up --build
```

New terminal:

```powershell
docker compose exec backend python manage.py createsuperuser
cd frontend
copy .env.local.example .env.local
npm install
npm run dev
```

| URL | What |
| --- | --- |
| http://localhost:3000 | App |
| http://localhost:8025 | Mailpit: all emails in development (welcome, password reset, verification) |
| http://localhost:8000/admin | Admin panel (users, partners, lands, products, listings, photos) |
| http://localhost:8080 | Adminer: browse every database table. System *PostgreSQL*, Server `db`, User `house`, Password `house`, Database `house_platform` |
| http://localhost:8000/api/v1 | API |

Backend start runs migrations, `seed_geo` (Hyderabad localities), `remove_sample_data` and `index_knowledge` (the assistant's search index).

### Chatbot model

In `backend\.env` set `LLM_PROVIDER=gemini` and `LLM_API_KEY=<key from https://aistudio.google.com/apikey>` (free tier), then `docker compose restart backend`. Other options: `anthropic`, `openai`, `groq`, or `openai_compatible` with `LLM_BASE_URL` (e.g. Ollama on your PC: `http://host.docker.internal:11434/v1`, `LLM_MODEL=llama3.1`). With `LLM_PROVIDER=none` it still answers from the matching help articles and listings. Edit or add help articles in `backend/apps/assistant/knowledge/*.md` (one `## Question` per article; `Page: /path` links it) or in Django admin → Knowledge docs, then `docker compose exec backend python manage.py index_knowledge`.

Desktop DB tools (pgAdmin, DBeaver, VS Code PostgreSQL extension) can also connect: host `localhost`, port `5432`, user/password `house`, database `house_platform`.

### Emails

In development every email goes to **Mailpit** (http://localhost:8025), never to a real inbox. Sent: welcome email on register, password reset, verification decisions. Check delivery with:

```powershell
docker compose exec backend python manage.py send_test_email you@gmail.com
docker compose logs -f worker
```

### Real emails through Gmail

Turn on 2-Step Verification, create an App Password (Google Account → Security → App passwords), fill the Gmail block in `backend\.env`, then `docker compose restart backend worker`.

## API

| Method | Path | Notes |
| --- | --- | --- |
| POST | /auth/register/ | `{name, email, password, phone, account_type, business_name, category, locality}` → `{access, refresh, user}` |
| POST | /auth/login/ | `{email, password}` |
| POST | /auth/password/forgot/ · /auth/password/reset/ | `{email}` · `{uid, token, password}` |
| POST | /auth/refresh/ | `{refresh}` |
| GET / PATCH | /auth/me/ | name, phone, avatar |
| GET | /geo/localities/?q=&lat=&lng= · /geo/localities/resolve/ | |
| GET | /provider-categories/?group= | categories + attribute form schema |
| GET | /providers/?group=&category=&lat=&lng= · /providers/{slug}/ | public partners |
| GET POST PATCH | /providers/me/ | own profile |
| POST | /providers/me/submit/ | request Verified badge |
| POST DELETE | /providers/me/logo/ · /providers/me/documents/ | multipart |
| POST · DELETE | /me/photos/ · /me/photos/{id}/ | profile gallery (multipart `images`) |
| GET | /lands/ · /products/?group=paint\|material · /listings/ · /portfolio/ | public; filters `provider`, `locality`, `q`, `lat/lng` |
| GET POST PATCH DELETE | /me/lands/ · /me/products/ · /me/listings/ · /me/portfolio/ | partner's own items (by account type) |
| POST | /me/{kind}/{id}/photos/ | multipart `images` |
| PATCH · POST | /me/listings/{id}/units/{unit}/ · /me/listings/{id}/units/bulk/ · …/units/regenerate/ | unit inventory |
| GET POST | /threads/?box=inbox\|sent · /threads/{id}/ · /threads/{id}/messages/ · /threads/{id}/status/ · /threads/unread/ | enquiries, bookings, job requests |
| GET POST DELETE | /me/wishlist/ · /me/places/ · GET PATCH /me/build/ | per-account wishlist, saved places, build project |
| GET POST | /orders/ · /orders/{id}/status/ · /partner/orders/ | checkout (one order per shop), status flow |
| GET POST | /providers/{slug}/reviews/ | reviews (`can_review`, `my_review`) |
| GET POST PATCH | /me/requirements/ · /me/requirements/{id}/proposals/ · /opportunities/?matching=1 · /opportunities/{id}/propose/ · /proposals/{id}/status/ · /me/proposals/ | requirements & proposals |
| GET POST DELETE | /providers/me/team/ · /providers/me/team/{id}/ | team members |
| GET | /build-steps/ · /estimator/prices/?locality= · /estimator/calibration/?locality=&quality= | Build sidebar, rates, real-cost calibration |
| POST | /assistant/chat/ `{message, history, page, locality}` · /assistant/feedback/ | help assistant |
| GET POST | /moderation/providers/ · /moderation/listings/ · /moderation/reviews/ · /moderation/prices/ · /moderation/metrics/ · PUT /build-steps/ | admins |

## Commands

```powershell
docker compose exec backend python manage.py test apps   # 54 backend tests
docker compose logs -f worker                            # watch emails go out
docker compose down                                      # stop (data kept)
```

## Structure

```
backend/
  apps/accounts/   User + account types, register/login/password reset, emails
  apps/geo/        City, Locality (PostGIS), seed_geo
  apps/providers/  Provider (logo, verification), categories + attribute schemas, moderation, seed_providers
  apps/listings/   Photo, Land, Product, PropertyListing, Unit, PortfolioProject, listing moderation
  apps/engagement/ Thread/Message, WishlistItem, SavedPlace, BuildProject, Order, Review, Requirement, Proposal (+ emails)
  apps/build/      BuildStep (sidebar), MaterialPrice, calibration, admin metrics
  apps/assistant/  KnowledgeDoc, Chunk (full-text index), ChatLog, retrieval, LLM client, knowledge/*.md
frontend/
  app/             landing, login, register, forgot/reset-password, dashboard/*, partner/*
  components/      assistant (chat panel), map (Leaflet), auth, partner (ItemManager, UnitsManager, RoomPhotos), dash (Conversations, Reviews, Modals…), ui, tour, art
  context/         Auth, Location, Store (account data from the API, cart, public catalog)
  lib/             api client, estimator, listings, providers, tours
```

Not built yet: online payments (orders are cash on delivery), house designer (Phase 3), push/SMS notifications, more cities.
=======
# nivaas-house-platform
Location-based platform for building or buying homes in Hyderabad
>>>>>>> 6a692b49ae54bf36f70ad66dbada6ecd38feec19
