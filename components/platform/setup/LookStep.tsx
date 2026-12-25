"use client";

import type { ManagedProduct, ShopSettings } from "@/lib/manage-types";
import { LANGUAGES, type Language } from "@/lib/languages";
import { suggestAddress } from "@/lib/platform/paths";
import { request } from "@/lib/platform/request";
import { CURRENCIES, openPreview, withImage } from "@/lib/platform/shop";
import { useFormat } from "@/lib/platform/useFormat";
import { useNames } from "@/lib/platform/useNames";
import { useForm } from "@/lib/platform/useForm";
import type { List } from "@/lib/platform/useList";
import { useLoad } from "@/lib/platform/useLoad";
import { useUnsavedWarning } from "@/lib/platform/useUnsavedWarning";
import type { Page, Platform, Theme } from "@/lib/types";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { saveList } from "../list/ListSave";
import SwatchPicker from "../SwatchPicker";
import ThemePicker from "../ThemePicker";
import Button from "../ui/Button";
import { SelectField, TextField } from "../ui/Field";
import ImageField, { useImagePreview, type ImageChange } from "../ui/ImageField";
import Notice from "../ui/Notice";
import type { Sketch } from "./SetupFlow";
import { useAddressCheck } from "./useAddressCheck";

interface Props {
  shop: ShopSettings | null;
  platform: Platform;
  host: string;
  list: List;
  sketch: Sketch;
  onSketch: (changes: Partial<Sketch>) => void;
  /** `listFailed`: the shop was made, but the products still have to go in. */
  onDone: (shop: ShopSettings, listFailed: boolean) => void;
}

const LookStep = ({ shop, platform, host, list, sketch, onSketch, onDone }: Props) => {
  const t = useTranslations("platform.setup");
  const themes = useTranslations("platform.theme");
  const { locale } = useFormat();
  const { country, currencyName } = useNames();
  const { draft } = list;
  const products = useLoad<Page<ManagedProduct>>("manage/products");
  const form = useForm({
    currency: (shop?.currency ?? draft?.currency ?? "EUR") as string,
    theme: (shop?.theme ?? draft?.suggested_theme ?? "shelf") as Theme,
    country: shop?.country ?? "DE",
    language: (shop?.language ?? locale) as Language,
    logo: undefined as ImageChange,
  });
  const { values, set, fields } = form;
  const preview = useImagePreview(shop?.logo ?? null, values.logo);
  // null while the address still follows the name.
  const [typed, setTyped] = useState<string | null>(null);
  const slug = shop?.slug ?? typed ?? suggestAddress(sketch.name);
  const check = useAddressCheck(shop ? "" : slug);

  useUnsavedWarning(Boolean(shop) && form.dirty && !form.busy);
  useEffect(() => onSketch({ logo: preview }), [preview, onSketch]);

  // A new shop is probably where its owner is sitting.
  useEffect(() => {
    if (shop) return;
    const region = new Intl.Locale(navigator.language).region;
    // A euro list from a browser set to US English is rarely a US shop.
    const { currency } = values;
    const likely = currency === "GBP" ? "GB" : currency === "USD" ? "US" : region;
    const fits = currency !== "EUR" || (likely !== "US" && likely !== "GB");
    if (likely && fits && platform.countries.includes(likely)) set({ country: likely });
    // Once, on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = form.submit(async () => {
    const { logo, ...rest } = values;
    const body = withImage({ ...rest, name: sketch.name.trim(), accent: sketch.accent }, "logo", logo);
    if (shop) return onDone(await request<ShopSettings>("manage/shop", "PATCH", body), false);
    if (body instanceof FormData) body.set("slug", slug);
    let created: ShopSettings;
    try {
      created = await request<ShopSettings>("manage/shop", "POST", body instanceof FormData ? body : { ...body, slug });
    } catch (error) {
      // Made in another tab, or the first answer never arrived: carry on with that one.
      const existing = await request<ShopSettings>("manage/shop").catch(() => null);
      if (!existing) throw error;
      created = existing;
    }
    let failed = false;
    if (draft && !draft.missing_fields.length && draft.to_add + draft.to_update) {
      try {
        await saveList(false);
        list.clear();
      } catch {
        failed = true; // The list is still there, on the first step.
      }
    }
    onDone(created, failed);
  });

  const mockProducts =
    draft?.rows.length
      ? draft.rows
      : (products.data?.results.map((p) => ({ name: p.name, price: p.price, image: p.picture, category: p.category_name })) ?? []);
  const categories = draft?.rows.length
    ? draft.categories
    : [...new Set(mockProducts.map((p) => p.category))];
  const address = `${slug || t("exampleAddress")}.${host}`;

  return (
    <form method="post" onSubmit={save} noValidate className="flex flex-col gap-7">
      <TextField
        label={t("name")}
        maxLength={60}
        autoComplete="off"
        value={sketch.name}
        onChange={(name) => onSketch({ name })}
        error={fields.name}
        hint={t("nameHint")}
      />
      {shop ? (
        <div>
          <p className="font-semibold">{t("address")}</p>
          <p className="mt-1 [overflow-wrap:anywhere]">{shop.url.replace(/^https?:\/\//, "")}</p>
          <p className="mt-1 text-[0.9375rem] text-(--muted-ink)">{t("addressFixed")}</p>
        </div>
      ) : (
        <div>
          <TextField
            label={t("address")}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={40}
            value={slug}
            onChange={(value) => setTyped(value.toLowerCase().replace(/[\s_]/g, "-"))}
            error={fields.slug || check?.problem}
          />
          <p aria-live="polite" className="mt-3 rounded-md bg-(--ground) px-4 py-3">
            <span className="font-semibold [overflow-wrap:anywhere]">{address}</span>
            <span className="block text-[0.9375rem] text-(--muted-ink)">
              {!slug ? t("addressEmpty") : !check ? t("addressChecking") : check.available ? t("addressFree") : t("addressChange")}
            </span>
          </p>
          <p className="mt-3 font-medium">{t("addressNote")}</p>
        </div>
      )}
      <ImageField
        label={t("logo")}
        hint={t("logoHint")}
        fit="contain"
        current={shop?.logo ?? null}
        change={values.logo}
        onChange={(logo) => set({ logo })}
        error={fields.logo}
      />
      <SwatchPicker label={t("color")} value={sketch.accent} onChange={(accent) => onSketch({ accent })} error={fields.accent} />
      <ThemePicker
        value={values.theme}
        onChange={(theme) => set({ theme })}
        note={!shop && draft?.rows.length ? themes(`why.${draft.suggested_theme}`) : undefined}
        onTry={shop ? (theme) => void openPreview(theme) : undefined}
        name={sketch.name}
        accent={sketch.accent}
        logo={preview}
        currency={values.currency}
        products={mockProducts}
        categories={categories}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField label={t("country")} value={values.country} onChange={(country) => set({ country })} error={fields.country}>
          {platform.countries
            .map((code) => [code, country(code)] as const)
            .sort((a, b) => a[1].localeCompare(b[1], locale))
            .map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </SelectField>
        <SelectField label={t("language")} hint={t("languageHint")} value={values.language} onChange={(language) => set({ language: language as Language })} error={fields.language}>
          {Object.entries(LANGUAGES).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </SelectField>
        <SelectField label={t("currency")} hint={t("currencyHint")} value={values.currency} onChange={(currency) => set({ currency })} error={fields.currency}>
          {CURRENCIES.map((code) => <option key={code} value={code}>{currencyName(code)}</option>)}
        </SelectField>
      </div>
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div>
        <Button type="submit" className="min-h-13 px-6 text-lg" busy={form.busy} disabled={check?.available === false}>
          {shop ? t("save") : t("make")}
        </Button>
      </div>
    </form>
  );
};

export default LookStep;
