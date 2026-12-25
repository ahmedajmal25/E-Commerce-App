"use client";

import { DeliveryEstimate } from "@/components/store/DeliveryCost";
import { useCountryName, useMoney } from "@/components/store/formats";
import type { Shop } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CreditCard, RotateCcw, Store, Truck } from "lucide-react";
import { useTranslations } from "next-intl";

/** What a customer wants to know before buying, at a glance. Only what the shop offers. */
const ShopFacts = ({ shop }: { shop: Shop }) => {
  const t = useTranslations("shop");
  const money = useMoney();
  const countryName = useCountryName();
  // A shop that can't take orders has nothing to promise.
  if (!shop.payment_methods.length) return null;

  const place = countryName(shop.ships_to[0]);
  const delivery = !Number(shop.shipping_fee)
    ? t("shell.freeDelivery", { place })
    : shop.free_shipping_over !== null
      ? t("shell.freeDeliveryOver", { place, price: money(shop.free_shipping_over) })
      : t("shell.deliveryFee", { place, price: money(shop.shipping_fee) });
  const facts = [
    { Icon: Truck, title: t("product.delivery"), text: <>{delivery}<DeliveryEstimate shop={shop} /></> },
    {
      Icon: CreditCard,
      title: t("checkout.payment"),
      text: shop.payment_methods.map((method) => (
        <span key={method} className="block">{method === "card" ? t("checkout.card") : t("checkout.onDelivery")}</span>
      )),
    },
    ...(shop.offers_pickup ? [{ Icon: Store, title: t("shell.freePickup"), text: shop.pickup_address }] : []),
    ...(shop.returns_policy
      ? [{ Icon: RotateCcw, title: t("shell.returns"), text: <span className="line-clamp-2">{shop.returns_policy}</span> }]
      : []),
  ];

  return (
    <ul className={cn("grid gap-x-8 gap-y-6 sm:grid-cols-2", facts.length === 3 && "lg:grid-cols-3", facts.length === 4 && "lg:grid-cols-4")}>
      {facts.map(({ Icon, title, text }) => (
        <li key={title} className="flex items-start gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-text">
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-semibold">{title}</p>
            <div className="text-[0.9375rem] leading-snug wrap-anywhere text-ink-soft">{text}</div>
          </div>
        </li>
      ))}
    </ul>
  );
};

export default ShopFacts;
