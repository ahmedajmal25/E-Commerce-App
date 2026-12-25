"use client";

import { useCountryName } from "@/components/store/formats";
import type { Shop } from "@/lib/types";
import { Banknote, CreditCard, Store, Truck } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

/** What a customer wants to know before buying, at a glance. Only what the shop offers. */
const FooterFacts = ({ shop }: { shop: Shop }) => {
  const t = useTranslations("shop");
  const format = useFormatter();
  const countryName = useCountryName();
  // A shop that can't take orders has nothing to promise.
  if (!shop.payment_methods.length) return null;

  const money = (amount: string) => format.number(Number(amount), { style: "currency", currency: shop.currency });
  const place = countryName(shop.ships_to[0]);
  const delivery = !Number(shop.shipping_fee)
    ? t("shell.freeDelivery", { place })
    : shop.free_shipping_over !== null
      ? t("shell.freeDeliveryOver", { place, price: money(shop.free_shipping_over) })
      : t("shell.deliveryFee", { place, price: money(shop.shipping_fee) });
  const facts = [
    { Icon: Truck, text: delivery },
    ...(shop.offers_pickup ? [{ Icon: Store, text: t("shell.freePickup") }] : []),
    ...shop.payment_methods.map((method) =>
      method === "card"
        ? { Icon: CreditCard, text: t("checkout.card") }
        : { Icon: Banknote, text: t("checkout.onDelivery") }
    ),
  ];

  return (
    <div className="bg-pop text-ink">
      <ul className="container-shop grid gap-x-8 gap-y-3 py-4 font-semibold min-[30rem]:grid-cols-2 lg:flex lg:justify-between">
        {facts.map(({ Icon, text }) => (
          <li key={text} className="flex items-center gap-3">
            <Icon className="size-6 shrink-0" aria-hidden />
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default FooterFacts;
