"use client";

import type { ShopSettings } from "@/lib/manage-types";
import { decimal, money } from "@/lib/platform/format";
import { CURRENCIES, withImage } from "@/lib/platform/shop";
import { useShop } from "../ShopContext";
import Shopfront from "../Shopfront";
import SwatchPicker from "../SwatchPicker";
import { CheckField, SelectField, TextArea, TextField } from "../ui/Field";
import ImageField, { useImagePreview, type ImageChange } from "../ui/ImageField";
import SettingsSection from "./SettingsSection";
import ShippingFields from "./ShippingFields";
import { useShopForm } from "./useShopForm";

export const DetailsSection = () => {
  const { shop } = useShop();
  const form = useShopForm(({ name, tagline, description, contact_email, currency }) => ({
    name,
    tagline,
    description,
    contact_email,
    currency: currency as string,
  }));
  const { values, set, fields } = form;
  return (
    <SettingsSection id="details" title="Details" form={form}>
      <TextField label="Shop name" maxLength={60} value={values.name} onChange={(name) => set({ name })} error={fields.name} />
      <div>
        <p className="font-semibold">Web address</p>
        <p className="[overflow-wrap:anywhere]">{shop.url.replace(/^https?:\/\//, "")}</p>
        <p className="text-[0.9375rem] text-(--muted-ink)">This can&apos;t be changed.</p>
      </div>
      <TextField
        label="Tagline"
        optional
        maxLength={200}
        hint="The big line on your front page."
        value={values.tagline}
        onChange={(tagline) => set({ tagline })}
        error={fields.tagline}
      />
      <TextArea
        label="About the shop"
        optional
        hint="A few sentences for customers and for search engines."
        value={values.description}
        onChange={(description) => set({ description })}
        error={fields.description}
      />
      <TextField
        label="Contact email"
        type="email"
        hint="Customers see it, and new orders are sent to it."
        value={values.contact_email}
        onChange={(contact_email) => set({ contact_email })}
        error={fields.contact_email}
      />
      <SelectField
        label="Currency"
        className="max-w-sm"
        hint="This can't be changed once you have an order."
        value={values.currency}
        onChange={(currency) => set({ currency })}
        error={fields.currency}
      >
        {CURRENCIES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
      </SelectField>
    </SettingsSection>
  );
};

export const LookSection = () => {
  const { shop } = useShop();
  const form = useShopForm(
    ({ accent }: ShopSettings) => ({ accent, logo: undefined as ImageChange }),
    ({ accent, logo }) => withImage({ accent }, "logo", logo)
  );
  const { values, set, fields } = form;
  const preview = useImagePreview(shop.logo, values.logo);

  return (
    <SettingsSection id="look" title="Look" form={form}>
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className="flex flex-col gap-6">
          <ImageField
            label="Logo"
            fit="contain"
            current={shop.logo}
            change={values.logo}
            onChange={(logo) => set({ logo })}
            error={fields.logo}
          />
          <SwatchPicker label="Color" value={values.accent} onChange={(accent) => set({ accent })} error={fields.accent} />
        </div>
        <div className="self-end px-2">
          <Shopfront
            name={shop.name}
            accent={values.accent}
            logo={preview}
            address={shop.url.replace(/^https?:\/\//, "")}
            isOpen={shop.is_published}
          />
        </div>
      </div>
    </SettingsSection>
  );
};

export const MessagesSection = () => {
  const form = useShopForm(({ announcement, returns_policy }) => ({ announcement, returns_policy }));
  const { values, set, fields } = form;
  return (
    <SettingsSection id="messages" title="Announcement and returns" form={form}>
      <TextField
        label="Announcement"
        optional
        maxLength={140}
        placeholder="Closed for the holidays until January 5"
        hint={`A strip across the top of every page. ${140 - values.announcement.length} characters left.`}
        value={values.announcement}
        onChange={(announcement) => set({ announcement })}
        error={fields.announcement}
      />
      <TextArea
        label="Returns policy"
        optional
        placeholder="Send anything back within 30 days, unused, for a full refund."
        hint="Say how long people have, what condition things should be in and who pays for sending them back."
        value={values.returns_policy}
        onChange={(returns_policy) => set({ returns_policy })}
        error={fields.returns_policy}
      />
    </SettingsSection>
  );
};

export const TaxSection = () => {
  const { shop } = useShop();
  const form = useShopForm(
    ({ tax_rate, prices_include_tax }) => ({ tax_rate: tax_rate.replace(/\.?0+$/, "") || "0", prices_include_tax }),
    (values) => ({ ...values, tax_rate: decimal(values.tax_rate) || "0" })
  );
  const { values, set, fields } = form;
  const rate = Number(decimal(values.tax_rate));
  const example = (amount: number) => money(amount.toFixed(2), shop.currency);

  return (
    <SettingsSection id="tax" title="Tax" form={form}>
      <TextField
        label="Tax rate"
        className="max-w-48"
        inputMode="decimal"
        suffix="%"
        hint="0 if you don't charge tax."
        value={values.tax_rate}
        onChange={(tax_rate) => set({ tax_rate })}
        error={fields.tax_rate}
      />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-semibold">How your prices work</legend>
        <CheckField
          type="radio"
          name="tax"
          label="Add tax at checkout"
          hint="Usual in the US."
          checked={!values.prices_include_tax}
          onChange={() => set({ prices_include_tax: false })}
        />
        <CheckField
          type="radio"
          name="tax"
          label="My prices already include tax"
          hint="Usual in the UK and the EU, where prices are shown with VAT."
          checked={values.prices_include_tax}
          onChange={() => set({ prices_include_tax: true })}
        />
      </fieldset>
      {rate > 0 && rate <= 100 && (
        <p className="rounded-md bg-(--ground) px-4 py-3">
          {values.prices_include_tax
            ? `Something priced at ${example(100)} costs the customer ${example(100)}. ${example(100 - 100 / (1 + rate / 100))} of that is tax.`
            : `Something priced at ${example(100)} costs the customer ${example(100 + rate)}. ${example(rate)} of that is tax.`}
        </p>
      )}
    </SettingsSection>
  );
};

export const ShippingSection = () => {
  const { shop } = useShop();
  const form = useShopForm(
    ({ shipping_fee, free_shipping_over }) => ({ shipping_fee, free_shipping_over: free_shipping_over ?? "" }),
    (values) => ({
      shipping_fee: decimal(values.shipping_fee) || "0",
      free_shipping_over: decimal(values.free_shipping_over) || null,
    })
  );
  return (
    <SettingsSection id="shipping" title="Shipping" form={form}>
      <ShippingFields currency={shop.currency} values={form.values} onChange={form.set} fields={form.fields} />
    </SettingsSection>
  );
};

export const PayOnDeliverySection = () => {
  const form = useShopForm(({ accepts_pay_on_delivery }) => ({ accepts_pay_on_delivery }));
  return (
    <SettingsSection id="pay-on-delivery" title="Pay on delivery" form={form}>
      <CheckField
        label="Let customers pay when the order arrives"
        hint="They pay you or your courier at the door. The payment is recorded when you mark the order as delivered."
        checked={form.values.accepts_pay_on_delivery}
        onChange={(accepts_pay_on_delivery) => form.set({ accepts_pay_on_delivery })}
      />
    </SettingsSection>
  );
};
