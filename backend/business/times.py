"""A shop's days start at its own midnight, not at the server's."""

from zoneinfo import ZoneInfo

from django.utils import timezone

ZONES = {
    "UTC": "GL IS",
    "Europe/London": "GB IE PT GG JE IM",
    "Europe/Berlin": "AD AL AT BA BE CH CZ DE DK ES FR HR HU IT LI LU MC ME MK MT NL NO PL RS SE SI SK SM VA XK",
    "Europe/Helsinki": "AX BG CY EE FI GR LT LV MD RO UA",
    "Europe/Istanbul": "TR",
}
ZONE_OF = {country: zone for zone, countries in ZONES.items() for country in countries.split()}


def shop_time(shop):
    """`with shop_time(shop):` makes Django cut days, months and years where the shop does."""
    return timezone.override(ZoneInfo(ZONE_OF.get(shop.country, "UTC")))
