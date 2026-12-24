# ShopMind

An online store: a Next.js storefront backed by a Django API. Products can be
imported from a CSV file.

It runs one shop today. Every product, category, cart and order already belongs
to a shop, so shop sign-ups and subscriptions can be added later.

## Run it locally

You need Node.js 20+ and Python 3.12+.

**First time only: set up the API**

```bash
cd backend
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_store        # sample shop and products
.venv/bin/python manage.py createsuperuser   # your admin sign-in
```

**Start the API** (from `backend/`)

```bash
.venv/bin/python manage.py runserver
```

**Start the storefront** (from this folder, in a second terminal)

```bash
npm install
npm run dev
```

- Store: http://localhost:3000
- Admin: http://localhost:8000/admin/

## Import products

In the admin, open **Products > Import from CSV**. You get a preview, with any
problems listed by line, before anything is saved. The same page has a sample
file.

| Column | | Notes |
| --- | --- | --- |
| `sku` | required | Your own product code. An existing SKU is updated, a new one is added. |
| `name` | required | |
| `category` | required | Created if it doesn't exist. |
| `price` | required | A plain number, such as `19.99`. |
| `description` | optional | |
| `stock` | optional | New products start at 0. |
| `image_url` | optional | A full `https://` address. Photos can also be uploaded in the admin. |
| `featured` | optional | `yes` shows the product on the home page. |

Blank optional cells leave an existing product's value unchanged. From the
command line: `manage.py import_products products.csv --check`.

The shop's name, logo, currency and tax rate are under **Shops** in the admin.

## Payments

Without a Stripe key, local development uses a demo payment page that takes no
money. It is always off when `DEBUG` is off.

To use Stripe, put your **test** key in `backend/.env` and restart the API:

```
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

The webhook address is `/api/stripe/webhook`. It needs the events
`checkout.session.completed` and `checkout.session.expired`. With the Stripe CLI
you can forward them to your machine and get a webhook secret:

```bash
stripe listen --forward-to localhost:8000/api/stripe/webhook
```

Stock is set aside when checkout starts and returned if the payment isn't
finished. Refunds are made in Stripe, not here.

## Tests

```bash
cd backend && .venv/bin/python manage.py test
npm run lint && npm run build
```

## Before going live

- Set `SECRET_KEY`, `DATABASE_URL` (Postgres), `ALLOWED_HOSTS`, `FRONTEND_URL`
  and the Stripe settings for the API. Leave `DEBUG` unset.
- Set `API_URL` for the storefront to the API's address, both when building and
  when running.
- Run `manage.py migrate` and `manage.py collectstatic`, then serve the API with
  `gunicorn config.wsgi`.
- Django doesn't serve uploaded photos and logos in production. Have your web
  server or a storage service serve `/media/`.
- Run `manage.py release_unpaid_orders` every few minutes, as a backup for missed
  Stripe events.
- Make sure your proxy or host overwrites the `X-Forwarded-For` header. Sign-in
  limits by address rely on it; the limit per account doesn't.
- Sign-in limits are counted per API process. Configure a shared Django cache if
  you run more than one.

## How it fits together

| Where | What |
| --- | --- |
| `app/`, `components/` | Storefront pages and components |
| `lib/api.ts` | Catalogue reads made on the Next.js server |
| `lib/client.ts` | Calls made from the browser |
| `backend/accounts/` | Users, who sign in by email |
| `backend/store/checkout.py` | Orders, stock and Stripe |
| `backend/store/csv_import.py` | CSV checking and saving |
| `backend/store/shop.py` | Decides which shop a request is for |

The browser only talks to Next.js, which passes `/api` and `/media` on to Django.
