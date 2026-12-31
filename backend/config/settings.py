"""Settings come from environment variables; backend/.env is read in development."""

import os
import re
import sys
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_env_file(path):
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


_load_env_file(BASE_DIR / ".env")


def env_list(name, default=""):
    return [v.strip() for v in os.environ.get(name, default).split(",") if v.strip()]


# Off unless asked for, so a deployment that forgets to configure this is safe.
DEBUG = os.environ.get("DEBUG", "false").lower() in {"1", "true", "yes"}

SECRET_KEY = os.environ.get("SECRET_KEY", "")
if not SECRET_KEY:
    if not DEBUG:
        raise ImproperlyConfigured("Set SECRET_KEY (or DEBUG=true for local development).")
    SECRET_KEY = "development-only-key-never-use-this-in-production"

ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", "localhost,127.0.0.1")
FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:3000").rstrip("/")
PLATFORM_NAME = "ShopMind"
# Vercel sets this one. Nothing written to disk there stays (see DEPLOY.md).
ON_VERCEL = bool(os.environ.get("VERCEL"))
if ON_VERCEL:
    ALLOWED_HOSTS += env_list("VERCEL_PROJECT_PRODUCTION_URL") + env_list("VERCEL_URL")
# Each shop lives on its own subdomain of FRONTEND_URL, except those named here:
# SHOP_HOSTS=slug=shop.example.com,other=other.example.com. proxy.ts reads it too.
SHOP_HOSTS = dict(pair.split("=", 1) for pair in env_list("SHOP_HOSTS"))
CSRF_TRUSTED_ORIGINS = [
    FRONTEND_URL,
    FRONTEND_URL.replace("://", "://*.", 1),
    *(f"{FRONTEND_URL.split('://')[0]}://{host}" for host in SHOP_HOSTS.values()),
    *env_list("CSRF_TRUSTED_ORIGINS"),
]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "accounts",
    "store",
    "aftersales",
    "business",
    "operations",
    "descriptions",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "config.middleware.LanguageMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

# Supabase calls it POSTGRES_URL, and adds a "supa" setting that Postgres refuses.
DATABASE_URL = os.environ.get("DATABASE_URL") or re.sub(
    r"&supa=[^&]*|supa=[^&]*&?", "", os.environ.get("POSTGRES_URL", "")
)
DATABASES = {
    "default": dj_database_url.parse(
        DATABASE_URL or f"sqlite:///{BASE_DIR / 'db.sqlite3'}",
        # There, a pooler shares the connections out anew for every transaction.
        conn_max_age=0 if ON_VERCEL else 60,
        disable_server_side_cursors=ON_VERCEL,
    )
}
if DATABASES["default"]["ENGINE"].endswith("sqlite3"):
    # Two people saving at once wait for each other, instead of "database is locked".
    DATABASES["default"].setdefault("OPTIONS", {})["transaction_mode"] = "IMMEDIATE"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

AUTH_USER_MODEL = "accounts.User"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": f"django.contrib.auth.password_validation.{name}"}
    for name in (
        "UserAttributeSimilarityValidator",
        "MinimumLengthValidator",
        "CommonPasswordValidator",
        "NumericPasswordValidator",
    )
]

LANGUAGE_CODE = "en"
LANGUAGES = [("en", "English"), ("de", "Deutsch"), ("fr", "Français"), ("es", "Español")]
LOCALE_PATHS = [BASE_DIR / "locale"]
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = Path("/tmp/media") if ON_VERCEL else BASE_DIR / "media"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["store.authentication.SessionAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "DEFAULT_THROTTLE_RATES": {
        "auth": "20/min",
        "account": "10/min",
        "password_reset": "5/hour",
        "confirm_email": "5/hour",
        "lookup": "10/min",
        "checkout": "10/min",
        "typing": "60/min",
        # The search box asks at most every 200 ms, and shoppers may share an address.
        "suggest": "240/min",
        "upload": "40/hour",
        "invite": "20/hour",
        "help": "20/hour",
        "report": "10/hour",
        "describe": "30/hour",
    },
    # Next.js sits in front of the API and adds the visitor's address.
    "NUM_PROXIES": int(os.environ.get("NUM_PROXIES", "1")),
}

if DEBUG and os.environ.get("RATE_LIMITS") == "off":
    # For the browser tests, which sign in more often than a person would.
    REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] = dict.fromkeys(
        REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
    )

# --- Email ----------------------------------------------------------------
EMAIL_HOST = os.environ.get("EMAIL_HOST", "")
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_SSL = EMAIL_PORT == 465
EMAIL_USE_TLS = not EMAIL_USE_SSL
EMAIL_TIMEOUT = 10
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "store@localhost")
# "console" prints them too, to try a production set-up without an email provider.
if (DEBUG and not EMAIL_HOST) or EMAIL_HOST == "console":
    # Print emails in the API's terminal instead of sending them.
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
# Gets questions from shops and reports about them, and the answers to our emails.
# Without it, every staff account is told.
SUPPORT_EMAIL = os.environ.get("SUPPORT_EMAIL", "")
DEMO_EMAILS = DEBUG and not EMAIL_HOST  # Never on in production.
PASSWORD_RESET_TIMEOUT = 60 * 60  # One hour; the email says so too.

# --- Payments -------------------------------------------------------------
STRIPE_SECRET_KEY = os.environ.get("STRIPE_SECRET_KEY", "")
# The recurring price that shop owners subscribe to, e.g. price_123.
STRIPE_PLAN_PRICE = os.environ.get("STRIPE_PLAN_PRICE", "")
PLAN_PRICE = os.environ.get("PLAN_PRICE", "19.00")  # For a month.
PLAN_CURRENCY = os.environ.get("PLAN_CURRENCY", "EUR")
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")
# Without a Stripe key, local development gets a pretend payment page.
# This can never be on in production.
DEMO_PAYMENTS = DEBUG and not STRIPE_SECRET_KEY

# Largest request with a file: a product photo or a CSV.
MAX_IMAGE_BYTES = 5 * 1024 * 1024

# --- Descriptions written by AI -------------------------------------------
# Any service that speaks OpenAI's chat completions. Without a key, it's all hidden.
AI_API_KEY = os.environ.get("AI_API_KEY", "")
AI_BASE_URL = os.environ.get("AI_BASE_URL") or "https://api.groq.com/openai/v1"
AI_WRITE_MODEL = os.environ.get("AI_WRITE_MODEL") or "openai/gpt-oss-120b"
AI_CHECK_MODEL = os.environ.get("AI_CHECK_MODEL") or "openai/gpt-oss-20b"  # Only for evals.
AI_PROMPT = os.environ.get("AI_PROMPT") or "write-v1"
# "none" leaves it out, for models that don't know this setting.
AI_REASONING_EFFORT = (os.environ.get("AI_REASONING_EFFORT") or "low").replace("none", "")
AI_TIMEOUT = float(os.environ.get("AI_TIMEOUT") or 10)  # Seconds, for one try.
# A day, counted in UTC. The second one counts every request, also retries.
AI_DRAFTS_PER_SHOP = int(os.environ.get("AI_DRAFTS_PER_SHOP") or 10)
AI_REQUESTS_PER_DAY = int(os.environ.get("AI_REQUESTS_PER_DAY") or 60)
if sys.argv[1:2] == ["test"]:
    # Tests must never reach a real service, whatever backend/.env says.
    AI_API_KEY, AI_BASE_URL = "", "http://127.0.0.1:9/v1"

# --- Logs -----------------------------------------------------------------
# In production, one line of JSON each and no personal data (operations/logs.py).
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "json": {"()": "operations.logs.JsonFormatter"},
        "plain": {"format": "%(levelname)s %(name)s: %(message)s"},
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "formatter": "plain" if DEBUG else "json"}
    },
    "root": {"handlers": ["console"], "level": "WARNING"},
    # Django's own set-up would print errors a second time, with their data.
    "loggers": {
        "django": {"handlers": [], "level": "INFO" if DEBUG else "WARNING"},
        "django.request": {"level": "ERROR"},  # A wrong address isn't a problem of ours.
    },
}

# --- Production hardening -------------------------------------------------
SESSION_COOKIE_AGE = 60 * 60 * 24 * 30
if not DEBUG:
    # Serves the admin's own CSS and scripts after `collectstatic`.
    MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    # Shared by all API processes, so that sign-in limits count correctly.
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.db.DatabaseCache",
            "LOCATION": "cache",
        }
    }
