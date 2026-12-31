# Putting ShopMind online

This guide takes you from a new server to a working site. The whole set-up has been
run on a computer, but not on a real server yet (see "Tested so far").

## What costs money at launch

No prices are given, because none have been checked.

| What | Needed? | Free alternative |
| --- | --- | --- |
| A domain name | Yes | For a demo only: see "A free live demo" |
| A server with a public address (2 GB memory or more) | Yes | For a demo only: see "A free live demo" |
| Sending email | Yes, for real customers | `EMAIL_HOST=console` prints emails instead; some providers have a free allowance |
| Stripe fees on card payments | Only with card payments | Pay on delivery needs no Stripe |
| A lawyer to check the legal texts | Strongly advised | None |
| Business registration and tax advice | Depends on your situation | None |
| A copy of the backups elsewhere | Advised | Copy them to another computer of yours |
| Watching whether the site is up | Advised | Self-hosted Uptime Kuma (open source) |
| HTTPS certificates | Yes | Free: Let's Encrypt, fetched by Caddy |
| GitHub Actions | Optional | Run the tests yourself; see "Tests" in README.md |

All the software used is free and open source.

## Try it on your own computer (free)

You need [Docker](https://docs.docker.com/get-started/get-docker/) with Compose.

```bash
cp .env.example .env
```

Fill in `SECRET_KEY` and `POSTGRES_PASSWORD`, each with the output of
`openssl rand -hex 32`. Keep `DOMAIN=localhost`. Then:

```bash
docker compose up -d --build
```

```bash
docker compose exec api python manage.py createsuperuser
```

Open https://localhost. The browser warns about the certificate, which Caddy
made itself; that is expected on your own computer, and again for each shop. Card
payments are off here: the pretend payment page only exists in development.

Emails are printed, including the link that confirms a new account:

```bash
docker compose logs api jobs
```

Other devices on your network can reach ports 80 and 443 while it runs. This stops
it and keeps the data; adding `-v` deletes the data too:

```bash
docker compose down
```

## Put it on a server

1. **Get a server** with Linux and Docker installed. Open ports 80 and 443, and
   nothing else apart from your SSH port.
2. **Point your domain at it.** At your domain provider, make two `A` records with
   the server's address: one for `@` and one for `*`. The second one covers every
   shop, `api.` and `www.`.
3. **Copy the project to the server** (for example with `git clone`).
4. **Settings.** `cp .env.example .env`, then set `DOMAIN`, `SECRET_KEY`,
   `POSTGRES_PASSWORD`, `SUPPORT_EMAIL` and the email settings. Keep a copy of
   `.env` somewhere safe and private.
5. **Start it:** `docker compose up -d --build`
6. **Make your admin account:**
   `docker compose exec api python manage.py createsuperuser`
7. **Check it:** `https://YOURDOMAIN/api/health` answers `{"status": "ok"}`.
   Sign in at `https://YOURDOMAIN/login?next=/admin`. A red notice about
   background jobs should not be there after a few minutes.

Changing `DOMAIN` later needs `docker compose up -d --build`, because the web app
is built for one domain.

Caddy gets a certificate the first time someone opens a shop's address, and only
for shops that exist. Let's Encrypt allows 50 new certificates per domain per
week, so more than 50 new shops in a week would have to wait
([rate limits](https://letsencrypt.org/docs/rate-limits/)).

## A free live demo

For showing the project to people, not for real customers. Vercel runs both the web
app and the API, and Supabase keeps the database. **It has been
online since 29 December 2026:** [main site](https://shopmind-demo.vercel.app),
[demo shop](https://linden-market-demo.vercel.app).

Vercel's free Hobby plan is for
[personal, non-commercial use](https://vercel.com/docs/limits/fair-use-guidelines).
A real shop needs a paid plan or a server of your own (above).

1. In Vercel, make two projects from this repository: one for the API with
   `backend` as its root directory, and one for the web app with the top folder.
2. Add a free Supabase database to the **API** project, in Frankfurt. It sets
   `POSTGRES_URL` and `POSTGRES_URL_NON_POOLING`.
3. Give the web project a second address for the demo shop.
4. Set these for production, then deploy the API first:

| Setting | Project | Example |
|---|---|---|
| `SECRET_KEY` | API | the output of `openssl rand -hex 32` |
| `EMAIL_HOST` | API | `console` |
| `FRONTEND_URL` | API | `https://MY-DEMO.vercel.app` |
| `SHOP_HOSTS` | both | `linden-market=MY-SHOP.vercel.app` |
| `ROOT_DOMAIN` | web | `MY-DEMO.vercel.app` |
| `DEMO` | web | `true` shows a notice on the main site |
| `API_URL` | web | `https://MY-API.vercel.app` |

Don't set `AI_API_KEY` for a public demo: anybody can sign up and use it.

Every deployment of the API brings the database up to date and makes the shop
"Linden Market" with photos, if it isn't there (`manage.py seed_demo`).

What this demo can't do:

- **Only the shops named in `SHOP_HOSTS` have an address.** The others would need a
  domain of your own.
- Uploaded photos and logos disappear. Photos given as web addresses stay.
- Emails are only printed in the logs, so visitors can sign up but not open a shop.
- The background jobs don't run.
- Supabase [pauses a free database](https://supabase.com/docs/guides/platform/free-project-pausing)
  after a week with little use. `backend/vercel.json` opens it three times a day,
  which should prevent that but is no guarantee.

## Card payments

Set `STRIPE_SECRET_KEY` (start with a test key), `STRIPE_WEBHOOK_SECRET` and
`STRIPE_PLAN_PRICE`, then run `docker compose up -d`. In Stripe, add two
webhooks to `https://api.YOURDOMAIN/api/stripe/webhook`: one for your account and
one for connected accounts. The events are listed in README.md.

## Descriptions written by AI

Optional. Set `AI_API_KEY` in `.env` and run `docker compose up -d`. Without it the
feature stays hidden. Before you do:

- **Limits.** `AI_DRAFTS_PER_SHOP` (10) and `AI_REQUESTS_PER_DAY` (60) are for a day
  in UTC. 60 leaves room for tests on
  [Groq's free plan](https://console.groq.com/docs/rate-limits), which allows 100 a day
  for each model. With a paid plan, set a spending limit at the service too.
- **Privacy.** Product names, categories, options and pack sizes go to the AI
  service, for Groq in the USA. Read [how it handles data](https://console.groq.com/docs/your-data)
  and name the service in your privacy policy if your lawyer asks for it. No
  customer data is sent, unless an owner puts some in a product's name.
- **Time.** A draft takes up to 25 seconds. A proxy in front of the API has to wait
  at least 30.

## Updating

```bash
git pull
```

```bash
docker compose up -d --build
```

The database is brought up to date before the API starts. Make a backup first:

```bash
docker compose run --rm backup sh /scripts/backup.sh
```

## Backups

The `backup` service saves the database and uploaded files into `backups/` once
a day, and keeps 14 days. **A backup on the same server is lost with the
server**: copy the folder elsewhere regularly. It contains customers' data, so
keep the copy private.

To restore, stop the app, restore, and start it again. This replaces what is in
the database. Use the file name without `.dump`:

```bash
docker compose stop api jobs web
```

```bash
docker compose run --rm backup sh /scripts/restore.sh /backups/2026-12-25_030000
```

```bash
docker compose up -d
```

On a new server, first do steps 3 to 5 above and copy the backup into `backups/`.
Try this once before you need it.

## Watching it

- `/api/health` answers 503 if the database is unreachable.
- `/api/health/jobs` answers 503 if the background jobs haven't succeeded for 30
  minutes. Point a monitor at both.
- `docker compose logs -f api jobs` shows errors, one line of JSON each. They
  contain no names or email addresses. With `EMAIL_HOST=console`, the logs also
  contain whole emails.

## Security

- Caddy adds HTTPS and HSTS; the web app adds headers against framing and content
  sniffing. There is no full script policy (Content-Security-Policy).
- Caddy replaces the `X-Forwarded-For` header, which the sign-in limits rely on.
  If you put another proxy or a CDN in front, configure Caddy's `trusted_proxies`.
- Keep the server updated, and run `docker compose pull` then
  `docker compose up -d --build` now and then for newer images.

## Before you open to the public

- **The platform has no imprint, terms or privacy policy of its own yet.** Shops
  have theirs; ShopMind needs its own pages before launch.
- Ask a lawyer about your duties as a host, including under the EU Digital
  Services Act (Regulation (EU) 2022/2065). The report form, the reasons sent
  with a suspension and the log are a starting point, not legal advice, and their
  wording has not been checked against the official text.
- Name a contact address for authorities and users.
- Set `OPERATOR_NAME`, `OPERATOR_ADDRESS` and `OPERATOR_EMAIL` in `.env`, and have
  ShopMind's imprint, terms and privacy page checked.
- Sign data processing agreements with your hosting and email providers.

## Tested so far

On 25 December 2026 all of it was run with Docker on a Mac: building and starting,
signing up, making shops from a product list, uploading a logo, ordering, both
admins, a backup, restoring it onto an empty server, and recovering after crashes.
Certificates were tried with a pretend domain and Caddy standing in for Let's
Encrypt: every shop got one, and an address without a shop did not.

Not tried yet: this set-up on a real server and domain, Let's Encrypt itself, an Intel or AMD
processor, many visitors at once, real email from this set-up and real Stripe
payments.
