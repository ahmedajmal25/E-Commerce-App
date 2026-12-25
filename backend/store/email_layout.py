"""The HTML version of our emails. A paragraph is a string; the kinds below are
strings too, so the plain text stays what it says, but they look different in HTML."""

from urllib.parse import urljoin

from django.conf import settings
from django.template.loader import render_to_string
from django.utils.translation import get_language

PLATFORM_LOOK = {"strip": "#ffdc2e", "button": "#ffdc2e", "on_button": "#2e1538",
                 "edge": "#2e1538"}  # fmt: skip


class Greeting(str):
    kind = "greeting"


class Fine(str):
    """Legal small print."""

    kind = "fine"


class Panel(str):
    """A boxed block, such as an address or a list. A first line ending in ":" heads it."""

    kind = "panel"

    @property
    def heading(self):
        first, newline, _ = self.partition("\n")
        return first if newline and first.endswith(":") else ""

    @property
    def rest(self):
        return self[len(self.heading) :].lstrip("\n")


class Link(str):
    """A link with a button's label. The first one in an email becomes its button.
    The plain text is the address, or `text` with the address at %(link)s."""

    kind = "link"

    def __new__(cls, label, url, text="%(link)s"):
        link = super().__new__(cls, text % {"link": url})
        link.label, link.url = label, url
        return link


def _luminance(color):
    channels = (int(color[start : start + 2], 16) / 255 for start in (1, 3, 5))
    r, g, b = (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def shop_look(accent):
    """The same rule as the storefront's: white text if it's readable, else black."""
    light = _luminance(accent)
    on_button = "#ffffff" if 1.05 / (light + 0.05) >= 4.5 else "#000000"
    # A slightly darker rim keeps a white or pale accent visible on white.
    edge = "#" + "".join(f"{int(accent[i : i + 2], 16) * 4 // 5:02x}" for i in (1, 3, 5))
    return {"strip": accent, "button": accent, "on_button": on_button, "edge": edge}


def absolute(shop, url):
    """Mail programs can't follow a path such as /media/logos/x.png."""
    return urljoin(f"{shop.url}/", url) if url else ""


def render(subject, blocks, shop=None):
    button = next((block for block in blocks if isinstance(block, Link)), None)
    logo = shop.logo.url if shop and shop.logo else ""
    return render_to_string(
        "store/email.html",
        {
            "language": get_language(),
            "subject": subject,
            # Shown by mail programs next to the subject.
            "preview": next((block for block in blocks if type(block) is str), ""),
            "blocks": blocks,
            "button": button,
            "shop": shop,
            "name": shop.name if shop else settings.PLATFORM_NAME,
            "logo": absolute(shop, logo) if logo else "",
            "look": shop_look(shop.accent) if shop else PLATFORM_LOOK,
        },
    )
