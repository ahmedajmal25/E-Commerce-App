"""Where shops deliver, and how parcels are followed."""

from urllib.parse import quote

from babel import Locale
from django.core.exceptions import ValidationError
from django.utils.translation import gettext_lazy as _

COUNTRIES = {
    code
    for code in Locale("en").territories
    if len(code) == 2 and code.isalpha() and code not in {"EU", "EZ", "UN", "XA", "XB", "ZZ", "QO"}
}

# code: (name, address of the tracking page for a number)
CARRIERS = {
    "dhl": ("DHL", "https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode={}"),
    "dhl_express": ("DHL Express", "https://www.dhl.com/global-en/home/tracking.html?tracking-id={}"),
    "dpd": ("DPD", "https://tracking.dpd.de/status/en_US/parcel/{}"),
    "gls": ("GLS", "https://gls-group.com/EU/en/parcel-tracking?match={}"),
    "hermes": (
        "Hermes",
        "https://www.myhermes.de/empfangen/sendungsverfolgung/sendungsinformation#{}",
    ),
    "ups": ("UPS", "https://www.ups.com/track?tracknum={}"),
    "fedex": ("FedEx", "https://www.fedex.com/fedextrack/?trknbr={}"),
    "colissimo": ("La Poste / Colissimo", "https://www.laposte.fr/outils/suivre-vos-envois?code={}"),
    "chronopost": (
        "Chronopost",
        "https://www.chronopost.fr/tracking-no-cms/suivi-page?listeNumerosLT={}",
    ),
    "correos": (
        "Correos",
        "https://www.correos.es/es/es/herramientas/localizador/envios/detalle?tracking-number={}",
    ),
    "seur": ("SEUR", "https://www.seur.com/livetracking/?segOnlineIdentificador={}"),
    "royal_mail": ("Royal Mail", "https://www.royalmail.com/track-your-item#/tracking-results/{}"),
    "evri": ("Evri", "https://www.evri.com/track/parcel/{}"),
    "usps": ("USPS", "https://tools.usps.com/go/TrackConfirmAction?tLabels={}"),
}
OTHER = "other"


def carrier_name(code):
    return CARRIERS[code][0] if code in CARRIERS else ""


def tracking_link(carrier, number, own_link=""):
    if number and carrier in CARRIERS:
        return CARRIERS[carrier][1].format(quote(number, safe=""))
    return own_link


def country_name(code, language="en"):
    return Locale(language).territories.get(code, code)


def validate_country(value):
    if value not in COUNTRIES:
        raise ValidationError(_("Choose a country from the list."))


def validate_countries(value):
    if not isinstance(value, list) or not all(isinstance(v, str) and v in COUNTRIES for v in value):
        raise ValidationError(_("Choose countries from the list."))
