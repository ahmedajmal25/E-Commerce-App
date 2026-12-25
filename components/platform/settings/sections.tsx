"use client";

import { LANGUAGES, type Language } from "@/lib/languages";
import type { ManagedProduct, ShopSettings } from "@/lib/manage-types";
import { decimal } from "@/lib/platform/format";
import { CURRENCIES, openPreview, withImage } from "@/lib/platform/shop";
import { useFormat } from "@/lib/platform/useFormat";
import { useNames } from "@/lib/platform/useNames";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page, Theme } from "@/lib/types";
import { useTranslations } from "next-intl";
import { useShop } from "../ShopContext";
import SwatchPicker from "../SwatchPicker";
import ThemePicker from "../ThemePicker";
import { CheckField, SelectField, TextArea, TextField } from "../ui/Field";
import ImageField, { useImagePreview, type ImageChange } from "../ui/ImageField";
import { useToaster } from "../ui/Toaster";
import SettingsSection from "./SettingsSection";
import { useShopForm } from "./useShopForm";

export const DetailsSection = () => {
  const t = useTranslations("platform.settings");
  const { currencyName } = useNames();
  const { shop } = useShop();
  const form = useShopForm(({ name, tagline, description, contact_email, currency, language }) => ({
    name,
    tagline,
    description,
    contact_email,
    currency: currency as string,
    language,
  }));
  const { values, set, fields } = form;
  return (
    <SettingsSection id="details" title={t("details")} form={form}>
      <TextField label={t("name")} maxLength={60} value={values.name} onChange={(name) => set({ name })} error={fields.name} />
      <div>
        <p className="font-semibold">{t("address")}</p>
        <p className="[overflow-wrap:anywhere]">{shop.url.replace(/^https?:\/\//, "")}</p>
        <p className="text-[0.9375rem] text-(--muted-ink)">{t("addressFixed")}</p>
      </div>
      <TextField label={t("tagline")} optional maxLength={200} hint={t("taglineHint")} value={values.tagline} onChange={(tagline) => set({ tagline })} error={fields.tagline} />
      <TextArea label={t("about")} optional hint={t("aboutHint")} value={values.description} onChange={(description) => set({ description })} error={fields.description} />
      <TextField label={t("email")} type="email" hint={t("emailHint")} value={values.contact_email} onChange={(contact_email) => set({ contact_email })} error={fields.contact_email} />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField label={t("language")} hint={t("languageHint")} value={values.language} onChange={(language) => set({ language: language as Language })} error={fields.language}>
          {Object.entries(LANGUAGES).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </SelectField>
        <SelectField label={t("currency")} hint={t("currencyHint")} value={values.currency} onChange={(currency) => set({ currency })} error={fields.currency}>
          {CURRENCIES.map((code) => <option key={code} value={code}>{currencyName(code)}</option>)}
        </SelectField>
      </div>
    </SettingsSection>
  );
};

export const LookSection = () => {
  const t = useTranslations("platform.settings");
  const { shop } = useShop();
  const { sayError } = useToaster();
  const products = useLoad<Page<ManagedProduct>>("manage/products");
  const form = useShopForm(
    ({ accent, theme }: ShopSettings) => ({ accent, theme: theme as Theme, logo: undefined as ImageChange }),
    ({ accent, theme, logo }) => withImage({ accent, theme }, "logo", logo)
  );
  const { values, set, fields } = form;
  const preview = useImagePreview(shop.logo, values.logo);
  const mock = (products.data?.results ?? []).map((p) => ({ name: p.name, price: p.price, image: p.picture, category: p.category_name }));

  return (
    <SettingsSection id="look" title={t("look")} form={form}>
      <ImageField label={t("logo")} fit="contain" current={shop.logo} change={values.logo} onChange={(logo) => set({ logo })} error={fields.logo} />
      <SwatchPicker label={t("color")} value={values.accent} onChange={(accent) => set({ accent })} error={fields.accent} />
      <ThemePicker
        value={values.theme}
        onChange={(theme) => set({ theme })}
        onTry={(theme) => void openPreview(theme).catch(sayError)}
        name={shop.name}
        accent={values.accent}
        logo={preview}
        currency={shop.currency}
        products={mock}
        categories={[...new Set(mock.map((p) => p.category))]}
      />
    </SettingsSection>
  );
};

export const MessagesSection = () => {
  const t = useTranslations("platform.settings");
  const form = useShopForm(({ announcement, returns_policy }) => ({ announcement, returns_policy }));
  const { values, set, fields } = form;
  return (
    <SettingsSection id="messages" title={t("messages")} form={form}>
      <TextField
        label={t("announcement")}
        optional
        maxLength={140}
        hint={t("announcementHint", { left: 140 - values.announcement.length })}
        value={values.announcement}
        onChange={(announcement) => set({ announcement })}
        error={fields.announcement}
      />
      <TextArea label={t("returns")} optional hint={t("returnsHint")} value={values.returns_policy} onChange={(returns_policy) => set({ returns_policy })} error={fields.returns_policy} />
    </SettingsSection>
  );
};

export const TaxSection = () => {
  const t = useTranslations("platform.settings");
  const vat = useTranslations("aftersales.owner");
  const { money } = useFormat();
  const { shop } = useShop();
  const form = useShopForm(
    ({ tax_rate, reduced_tax_rate, small_business, prices_include_tax }) => ({
      tax_rate: tax_rate.replace(/\.?0+$/, "") || "0",
      reduced_tax_rate: reduced_tax_rate.replace(/\.?0+$/, "") || "0",
      small_business,
      prices_include_tax,
    }),
    (values) => ({ ...values, tax_rate: decimal(values.tax_rate) || "0", reduced_tax_rate: decimal(values.reduced_tax_rate) || "0" })
  );
  const { values, set, fields } = form;
  const rate = Number(decimal(values.tax_rate));
  const example = (amount: number) => money(amount.toFixed(2), shop.currency);
  const included = values.prices_include_tax;

  return (
    <SettingsSection id="tax" title={t("tax")} form={form}>
      <CheckField label={vat("smallBusiness")} hint={vat("smallBusinessHint")} checked={values.small_business} onChange={(small_business) => set({ small_business })} />
      {!values.small_business && <>
      <TextField label={t("taxRate")} className="max-w-48" inputMode="decimal" suffix="%" hint={t("taxRateHint")} value={values.tax_rate} onChange={(tax_rate) => set({ tax_rate })} error={fields.tax_rate} />
      <TextField label={vat("reducedRate")} className="max-w-48" inputMode="decimal" suffix="%" hint={vat("reducedRateHint")} value={values.reduced_tax_rate} onChange={(reduced_tax_rate) => set({ reduced_tax_rate })} error={fields.reduced_tax_rate} />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-semibold">{t("taxHow")}</legend>
        <CheckField type="radio" name="tax" label={t("taxAdd")} hint={t("taxAddHint")} checked={!included} onChange={() => set({ prices_include_tax: false })} />
        <CheckField type="radio" name="tax" label={t("taxIncluded")} hint={t("taxIncludedHint")} checked={included} onChange={() => set({ prices_include_tax: true })} />
      </fieldset>
      {rate > 0 && rate <= 100 && (
        <p className="rounded-md bg-(--ground) px-4 py-3">
          {t("taxExample", {
            price: example(100),
            total: example(included ? 100 : 100 + rate),
            tax: example(included ? 100 - 100 / (1 + rate / 100) : rate),
          })}
        </p>
      )}
      </>}
    </SettingsSection>
  );
};

export const PayOnDeliverySection = () => {
  const t = useTranslations("platform.settings");
  const form = useShopForm(({ accepts_pay_on_delivery }) => ({ accepts_pay_on_delivery }));
  return (
    <SettingsSection id="pay-on-delivery" title={t("payOnDelivery")} form={form}>
      <CheckField
        label={t("payOnDeliveryLabel")}
        hint={t("payOnDeliveryHint")}
        checked={form.values.accepts_pay_on_delivery}
        onChange={(accepts_pay_on_delivery) => form.set({ accepts_pay_on_delivery })}
      />
    </SettingsSection>
  );
};
