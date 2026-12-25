from django.conf import settings
from django.utils.translation import gettext as _

from store.email_layout import Link, Panel
from store.emails import send, written_in

MOST_SHOWN = 30


@written_in(lambda subject: subject[0].shop.language)
def send_invitation(subject):
    invitation, link = subject
    names = {"shop": invitation.shop.name, "platform": settings.PLATFORM_NAME}
    send(
        invitation.email,
        _("Work with %(shop)s on %(platform)s") % names,
        [
            _("%(shop)s invites you to help run their online shop on %(platform)s.") % names,
            _("Your role: %(role)s") % {"role": invitation.get_role_display()},
            Link(_("Accept invitation"), link, _("Accept the invitation: %(link)s")),
            _("The link works for 7 days. If you don't know this shop, you can ignore this email."),
        ],
    )


@written_in(lambda subject: subject[0].language)
def send_low_stock(subject):
    shop, products = subject
    lines = [
        _("%(product)s: %(stock)s left") % {"product": product, "stock": product.stock}
        if product.stock
        else _("%(product)s: sold out") % {"product": product}
        for product in products[:MOST_SHOWN]
    ]
    if len(products) > MOST_SHOWN:
        lines.append(_("And %(count)s more.") % {"count": len(products) - MOST_SHOWN})
    send(
        shop.contact_email or (shop.owner.email if shop.owner else ""),
        _("Running low at %(shop)s") % {"shop": shop.name},
        [
            _("These products are almost or completely sold out:"),
            Panel("\n".join(lines)),
            Link(
                _("See your stock"),
                f"{settings.FRONTEND_URL}/dashboard/products?status=low",
                _("See your stock: %(link)s"),
            ),
            _("You can change the level or turn this email off in your stock settings."),
        ],
    )
