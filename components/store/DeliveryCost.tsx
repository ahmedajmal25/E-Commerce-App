"use client";

import type { Shop } from "@/lib/types";
import { useLocale, useTranslations } from "next-intl";
import { useCountryName } from "./formats";

/** How long delivery takes, or nothing if the shop didn't say. */
export const DeliveryEstimate = ({ shop }: { shop: Shop }) => {
  const t = useTranslations("shop.delivery");
  const { delivery_days_min: min, delivery_days_max: max } = shop;
  if (min === null && max === null) return null;
  const text =
    min === null
      ? t("estimateMax", { days: max as number })
      : max === null || max === min
        ? t("estimateOne", { days: min })
        : t("estimate", { min, max });
  return <span className="block">{text}</span>;
};

/** What delivery costs at home and abroad, how long it takes, and whether to collect instead. */
const DeliveryCost = ({ shop }: { shop: Shop }) => {
  const t = useTranslations("shop.delivery");
  const locale = useLocale();
  const countryName = useCountryName();
  const money = (amount: string) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: shop.currency }).format(Number(amount));

  const [home, ...abroad] = shop.ships_to;
  const places = countryName(home);
  const others =
    abroad.length > 3
      ? t("otherCountries", { count: abroad.length })
      : new Intl.ListFormat(locale, { type: "conjunction" }).format(abroad.map(countryName));

  return (
    <>
      <span className="block">
        {!Number(shop.shipping_fee)
          ? t("costFree", { places })
          : shop.free_shipping_over !== null
            ? t("costFreeOver", { places, price: money(shop.shipping_fee), minimum: money(shop.free_shipping_over) })
            : t("cost", { places, price: money(shop.shipping_fee) })}
      </span>
      {abroad.length > 0 && (
        <span className="block">
          {Number(shop.shipping_fee_abroad)
            ? t("cost", { places: others, price: money(shop.shipping_fee_abroad) })
            : t("costFree", { places: others })}
        </span>
      )}
      <DeliveryEstimate shop={shop} />
      {shop.offers_pickup && <span className="block">{t("pickup", { address: shop.pickup_address })}</span>}
    </>
  );
};

export default DeliveryCost;
