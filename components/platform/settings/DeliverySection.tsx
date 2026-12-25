"use client";

import { decimal } from "@/lib/platform/format";
import { currencySymbol } from "@/lib/platform/shop";
import { useFormat } from "@/lib/platform/useFormat";
import { useNames } from "@/lib/platform/useNames";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { CheckField, SelectField, TextArea, TextField } from "../ui/Field";
import SettingsSection from "./SettingsSection";
import { useShopForm } from "./useShopForm";

const EU = "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE".split(" ");

const DeliverySection = () => {
  const t = useTranslations("platform.delivery");
  const { locale } = useFormat();
  const { country } = useNames();
  const { shop, platform } = useShop();
  const form = useShopForm(
    (s) => ({
      country: s.country,
      shipping_fee: s.shipping_fee,
      free_shipping_over: s.free_shipping_over ?? "",
      ships_abroad_to: s.ships_abroad_to,
      shipping_fee_abroad: s.shipping_fee_abroad,
      offers_pickup: s.offers_pickup,
      pickup_address: s.pickup_address,
      delivery_days_min: s.delivery_days_min?.toString() ?? "",
      delivery_days_max: s.delivery_days_max?.toString() ?? "",
    }),
    (values) => ({
      ...values,
      shipping_fee: decimal(values.shipping_fee) || "0",
      shipping_fee_abroad: decimal(values.shipping_fee_abroad) || "0",
      free_shipping_over: decimal(values.free_shipping_over) || null,
      delivery_days_min: values.delivery_days_min || null,
      delivery_days_max: values.delivery_days_max || null,
    })
  );
  const { values, set, fields } = form;
  const symbol = currencySymbol(shop.currency);
  const countries = platform.countries
    .map((code) => ({ code, name: country(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
  const abroad = countries.filter(({ code }) => values.ships_abroad_to.includes(code) && code !== values.country);

  return (
    <SettingsSection id="delivery" title={t("title")} form={form}>
      <SelectField label={t("country")} className="max-w-sm" value={values.country} onChange={(next) => set({ country: next })} error={fields.country}>
        {countries.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
      </SelectField>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label={t("fee")} inputMode="decimal" prefix={symbol} hint={t("feeHint")} value={values.shipping_fee} onChange={(shipping_fee) => set({ shipping_fee })} error={fields.shipping_fee} />
        <TextField label={t("freeOver")} optional inputMode="decimal" prefix={symbol} hint={t("freeOverHint")} value={values.free_shipping_over} onChange={(free_shipping_over) => set({ free_shipping_over })} error={fields.free_shipping_over} />
      </div>

      <fieldset className="flex flex-col gap-3 border-t border-(--line) pt-4">
        <legend className="mb-2 font-semibold">{t("abroad")}</legend>
        {abroad.length ? (
          <ul className="flex max-h-48 flex-wrap gap-2 overflow-auto">
            {abroad.map(({ code, name }) => (
              <li key={code}>
                <button
                  type="button"
                  aria-label={t("removeCountry", { name })}
                  onClick={() => set({ ships_abroad_to: values.ships_abroad_to.filter((c) => c !== code) })}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border-[1.5px] border-(--edge) px-3"
                >
                  {name} <X aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-(--muted-ink)">{t("homeOnly")}</p>
        )}
        <SelectField
          label={t("addCountry")}
          className="max-w-sm"
          value=""
          onChange={(code) => code && set({ ships_abroad_to: [...values.ships_abroad_to, code] })}
          error={fields.ships_abroad_to}
        >
          <option value="">{t("choose")}</option>
          {countries
            .filter(({ code }) => code !== values.country && !values.ships_abroad_to.includes(code))
            .map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
        </SelectField>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => set({ ships_abroad_to: [...new Set([...values.ships_abroad_to, ...EU])].filter((c) => c !== values.country) })}
          >
            {t("wholeEu")}
          </Button>
          {abroad.length > 0 && <Button variant="quiet" onClick={() => set({ ships_abroad_to: [] })}>{t("removeAll")}</Button>}
        </div>
        {abroad.length > 0 && (
          <TextField label={t("feeAbroad")} className="max-w-xs" inputMode="decimal" prefix={symbol} value={values.shipping_fee_abroad} onChange={(shipping_fee_abroad) => set({ shipping_fee_abroad })} error={fields.shipping_fee_abroad} />
        )}
      </fieldset>

      <div className="grid gap-5 border-t border-(--line) pt-4 sm:grid-cols-2">
        <TextField label={t("daysMin")} optional type="number" min={0} inputMode="numeric" value={values.delivery_days_min} onChange={(delivery_days_min) => set({ delivery_days_min })} error={fields.delivery_days_min} />
        <TextField label={t("daysMax")} optional type="number" min={0} inputMode="numeric" value={values.delivery_days_max} onChange={(delivery_days_max) => set({ delivery_days_max })} error={fields.delivery_days_max} />
      </div>

      <div className="flex flex-col gap-4 border-t border-(--line) pt-4">
        <CheckField label={t("pickup")} hint={t("pickupHint")} checked={values.offers_pickup} onChange={(offers_pickup) => set({ offers_pickup })} />
        {values.offers_pickup && (
          <TextArea label={t("pickupAddress")} value={values.pickup_address} onChange={(pickup_address) => set({ pickup_address })} error={fields.pickup_address} />
        )}
      </div>
    </SettingsSection>
  );
};

export default DeliverySection;
