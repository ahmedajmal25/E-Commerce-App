# ShopMind

Open an online shop in a few minutes: upload the product list you
already have, pick a name, and publish. Owners pay a monthly subscription after a free trial.
Next.js serves the pages; Django runs the API.

- The main address is the platform: landing page, sign-up and owner dashboard.
- Every shop has its own subdomain, such as `demo.example.com`.
- One customer account works in every shop. Carts and orders stay separate.

## Run it locally

You need Node.js 20+ and Python 3.12+.

**First time only: set up the API**

```bash
cd backend
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_store        # a demo shop with products
.venv/bin/python manage.py createsuperuser   # your platform admin sign-in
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

- Platform: http://localhost:3000
- Demo shop: http://demo.localhost:3000
- Platform admin: http://localhost:8000/admin/

`*.localhost` addresses work without any setup in current browsers.

## Product lists

A shop starts from the owner's own spreadsheet, Excel (`.xlsx`) or CSV, with
whatever column names it has. Visitors can upload one and see the result before
they sign up. Nothing is saved to a shop until they confirm.

- Only a name and a price are needed. Columns are matched by their names, in
  English and German, and the owner can correct the match. It is remembered for
  the next upload.
- Uploading a new list updates the shop. Products are recognised by their code,
  or by name if the list has no codes. Products missing from the list can be
  hidden, and come back when a later list has them again.
- Title rows, category headings, totals, currency signs and prices such as
  `1.299,00` are understood. Rows with the same name and different sizes become
  one product with options.
- Columns that look like cost or trade prices are never used by a guess.
- Rows with problems are listed by line and left out.

The matching rules are in `FIELDS` in `backend/store/product_list.py`. From the
command line: `manage.py import_products demo list.xlsx --check`.

## Payments

Without a Stripe key, local development uses a demo payment page that takes no
money. It is always off when `DEBUG` is off.

To use Stripe, put your **test** key in `backend/.env` and restart the API:

```
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

The webhook address is `/api/stripe/webhook`. It needs the events
`checkout.session.completed`, `checkout.session.expired`,
`customer.subscription.created`, `customer.subscription.updated`,
`customer.subscription.deleted`, `charge.refunded`, `account.updated` and
`account.application.deauthorized`. In production, add two
webhooks: one for your account and one for connected accounts. With the Stripe
CLI you can forward them to your machine and get a webhook secret:

```bash
stripe listen --forward-to localhost:8000/api/stripe/webhook \
  --forward-connect-to localhost:8000/api/stripe/webhook
```

Stock is set aside when checkout starts and returned if the payment isn't
finished. Cancelling a paid order refunds it.

**Two kinds of payment.** Shoppers pay the shop directly: each owner connects
their own Stripe account, so turn on Stripe Connect. Owners pay you for their
plan: create a monthly price in Stripe, and set `STRIPE_PLAN_PRICE` to its ID and
`PLAN_PRICE` and `PLAN_CURRENCY` to what it costs a month. When a plan ends, the shop stays
visible but can't take orders. A shop marked "complimentary" in the platform admin
never pays and uses your own Stripe account.

## Emails

Customers get an email to reset their password and one when an order is paid.
Without `EMAIL_HOST`, local development prints them in the API's terminal, so
that's where to find a reset link. To send them, fill in the email settings from
`backend/.env.example` with your email provider's SMTP details.

They are written in the customer's language, and in the shop's for its owner.

## Delivery

A shop sets one price for its own country and one for the other countries it
delivers to, and can offer pickup. Owners choose a carrier and enter the tracking
number; `backend/store/shipping.py` knows each carrier's tracking page. Orders to
send can be downloaded as a CSV for a carrier's own label upload.

## Languages

English, German, French and Spanish. The visitor's own choice comes first, then
the shop's language, then the browser's.

- Website texts are in `messages/<language>/`. `npm run check:messages` finds
  missing ones.
- API messages and emails are in `backend/locale/`. After changing one, run
  `manage.py makemessages -a --no-location -i .venv` and `manage.py compilemessages`
  (both need GNU gettext).

## Tests

```bash
cd backend && .venv/bin/python manage.py test
npm run lint && npm run check:messages && npm run build
```

## Before going live

- Set `SECRET_KEY`, `DATABASE_URL` (Postgres), `ALLOWED_HOSTS`, `FRONTEND_URL`,
  the Stripe settings and the email settings for the API. Leave `DEBUG` unset.
- Point your domain and `*.yourdomain` at the storefront, with a wildcard HTTPS
  certificate, and set `ROOT_DOMAIN` to your domain when
  building the storefront.
- Set `API_URL` for the storefront to the API's address, both when building and
  when running.
- Run `manage.py migrate` and `manage.py collectstatic`, then serve the API with
  `gunicorn config.wsgi`.
- Django doesn't serve uploaded photos and logos in production. Have your web
  server or a storage service serve `/media/`.
- Run `manage.py run_jobs` every few minutes. It releases abandoned checkouts,
  sends back-in-stock emails and trial reminders, and clears old uploads.
- Make sure your proxy or host overwrites the `X-Forwarded-For` header. Sign-in
  limits by address rely on it; the limit per account doesn't.
- Sign-in limits are counted per API process. Configure a shared Django cache if
  you run more than one.

## How it fits together

| Where | What |
| --- | --- |
| `middleware.ts` | Works out the shop from the subdomain |
| `app/(shop)/` | Storefront pages |
| `app/platform/` | Landing page, sign-up and owner dashboard |
| `lib/api.ts` | Catalogue reads made on the Next.js server |
| `lib/client.ts` | Calls made from the browser |
| `backend/accounts/` | Users, who sign in by email |
| `backend/store/pricing.py` | Discounts, shipping and tax |
| `backend/store/checkout.py` | Orders, stock, card payments and refunds |
| `backend/store/billing.py` | Owners' plans and their Stripe accounts |
| `backend/store/manage_views.py` | The API behind the owner dashboard |
| `backend/store/tables.py` | Reads Excel and CSV files |
| `backend/store/product_list.py` | Works out what the columns mean, checks and saves |
| `backend/store/shop.py` | Decides which shop a request is for |

The browser only talks to Next.js, which passes `/api` and `/media` on to Django.
