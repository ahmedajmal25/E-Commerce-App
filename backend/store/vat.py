"""What a new shop starts with, so that nobody sells at 0% VAT by accident."""

# Standard rates from the EU's "Your Europe" page (checked there on 13 July 2026), and the UK.
# Reduced rates differ per kind of goods, so those come from the owner's list.
STANDARD_RATES = {
    "AT": "20", "BE": "21", "BG": "20", "CY": "19", "CZ": "21", "DE": "19", "DK": "25",
    "EE": "24", "ES": "21", "FI": "25.5", "FR": "20", "GB": "20", "GR": "24", "HR": "25",
    "HU": "27", "IE": "23", "IT": "22", "LT": "21", "LU": "17", "LV": "21", "MT": "18",
    "NL": "21", "PL": "23", "PT": "23", "RO": "21", "SE": "25", "SI": "22", "SK": "23",
}


def starting_settings(data):
    """Extra fields for a new shop, unless the request already says something about VAT."""
    rate = STANDARD_RATES.get(data.get("country"))
    if not rate or "tax_rate" in data or data.get("small_business"):
        return {}
    return {"tax_rate": rate, "prices_include_tax": True}
