"use client";

import { useTranslations } from "next-intl";
import type { ManagedCategory, ManagedProduct } from "@/lib/manage-types";
import { ApiError } from "@/lib/client";
import { decimal } from "@/lib/platform/format";
import { request } from "@/lib/platform/request";
import { currencySymbol, withImage } from "@/lib/platform/shop";
import { useForm } from "@/lib/platform/useForm";
import { useLoad } from "@/lib/platform/useLoad";
import { useUnsavedWarning } from "@/lib/platform/useUnsavedWarning";
import { useId, type ReactNode } from "react";
import Button from "../ui/Button";
import { CheckField, SelectField, TextArea, TextField } from "../ui/Field";
import ImageField, { type ImageChange } from "../ui/ImageField";
import Notice from "../ui/Notice";

interface Props {
  currency: string;
  /** The product being changed. */
  product?: ManagedProduct;
  /** Adding another option (size, color) of this product. */
  optionOf?: ManagedProduct;
  /** Only the basics, for the first product during setup. */
  simple?: boolean;
  submitLabel: string;
  onSaved: (product: ManagedProduct) => void;
  children?: ReactNode;
}

function startingValues(product?: ManagedProduct, optionOf?: ManagedProduct) {
  const from = product ?? optionOf;
  return {
    name: from?.name ?? "",
    category: from?.category_name ?? "",
    price: from?.price ?? "",
    compare_at_price: from?.compare_at_price ?? "",
    stock: String(product?.stock ?? 1),
    // Codes the API made up for itself aren't shown.
    sku: product?.sku.startsWith("auto-") ? "" : (product?.sku ?? ""),
    description: from?.description ?? "",
    // Any shared text makes a group; the first product's SKU is unique already.
    group: product ? product.group : optionOf ? optionOf.group || optionOf.sku : "",
    option: product?.option ?? "",
    first_option: "",
    image_url: from?.image_url ?? "",
    reduced_vat: from?.reduced_vat == null ? "" : String(from.reduced_vat),
    content_amount: from?.content_amount?.replace(/\.?0+$/, "") ?? "",
    content_unit: from?.content_unit ?? "",
    is_active: product?.is_active ?? true,
    is_featured: product?.is_featured ?? false,
    image: undefined as ImageChange,
  };
}

function suggestSku(name: string) {
  const letters = name.normalize("NFKD").replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase();
  return `${letters || "ITEM"}-${Math.floor(1000 + Math.random() * 9000)}`;
}

const ProductForm = ({ currency, product, optionOf, simple, submitLabel, onSaved, children }: Props) => {
  const t = useTranslations("platform.products");
  const vat = useTranslations("aftersales.owner");
  const form = useForm(startingValues(product, optionOf));
  const { values, set, fields } = form;
  const categories = useLoad<ManagedCategory[]>("manage/categories");
  const listId = useId();
  const symbol = currencySymbol(currency);
  // While adding the second option, the first one needs a name too.
  const mustNameFirst = Boolean(optionOf && !optionOf.group);

  useUnsavedWarning(form.dirty && !form.busy);

  const typed = values.category.trim().replace(/\s+/g, " ");
  const existing = categories.data?.find(({ name }) => name.toLowerCase() === typed.toLowerCase());

  const save = form.submit(async () => {
    // Checked here, so that a new category isn't made for a product that can't be saved.
    const missing: Record<string, string> = {
      ...(!values.name.trim() && { name: t("needName") }),
      ...(!values.price.trim() && { price: t("needPrice") }),
      ...(!typed && { category: t("needCategory") }),
      ...(optionOf && !values.option.trim() && { option: t("needOption") }),
      ...(mustNameFirst &&
        !values.first_option.trim() && { first_option: t("needFirst", { name: optionOf?.name ?? "" }) }),
    };
    if (Object.keys(missing).length) {
      throw new ApiError(t("check"), 400, missing);
    }
    let category = existing;
    if (!category) {
      try {
        category = await request<ManagedCategory>("manage/categories", "POST", { name: typed });
      } catch (error) {
        if (error instanceof ApiError && error.fields.name) {
          throw new ApiError(error.message, error.status, { category: error.fields.name });
        }
        throw error;
      }
      categories.setData((current) => [...(current ?? []), category as ManagedCategory]);
    }
    if (optionOf && mustNameFirst) {
      await request(`manage/products/${optionOf.id}`, "PATCH", {
        group: values.group,
        option: values.first_option.trim(),
      });
    }

    const body = {
      name: values.name.trim(),
      category: category.id,
      price: decimal(values.price),
      compare_at_price: decimal(values.compare_at_price) || null,
      stock: values.stock.trim() || "0",
      sku: values.sku.trim() || product?.sku || suggestSku(values.name),
      description: values.description,
      group: values.group.trim(),
      option: values.option.trim(),
      image_url: values.image_url.trim(),
      reduced_vat: values.reduced_vat === "" ? null : values.reduced_vat === "true",
      content_amount: decimal(values.content_amount) || null,
      content_unit: values.content_amount.trim() ? values.content_unit : "",
      is_active: values.is_active,
      is_featured: values.is_featured,
    };
    const saved = await request<ManagedProduct>(
      product ? `manage/products/${product.id}` : "manage/products",
      product ? "PATCH" : "POST",
      withImage(body, "image", values.image)
    );
    form.reset(startingValues(product ? saved : undefined));
    onSaved(saved);
  });

  return (
    <form method="post" onSubmit={save} className="flex flex-col gap-8" noValidate>
      {optionOf && (
        <fieldset className="panel flex flex-col gap-5 bg-(--lemon-soft)! p-5">
          <legend className="sr-only">{t("which")}</legend>
          <p>
            {t("oneWithChoice", { name: optionOf.name })}
          </p>
          {mustNameFirst && (
            <TextField
              label={t("firstOption")}
              placeholder={t("small")}
              maxLength={60}
              value={values.first_option}
              onChange={(first_option) => set({ first_option })}
              error={fields.first_option}
            />
          )}
          <TextField
            label={t("newOption")}
            placeholder={t("large")}
            maxLength={60}
            value={values.option}
            onChange={(option) => set({ option })}
            error={fields.option}
          />
        </fieldset>
      )}

      <div className="flex flex-col gap-5">
        <TextField
          label={t("name")}
          maxLength={200}
          value={values.name}
          onChange={(name) => set({ name })}
          error={fields.name}
        />
        <ImageField
          label={t("photo")}
          current={product?.picture || optionOf?.image_url || null}
          change={values.image}
          // "Remove" also has to let go of a picture that came from a web address.
          onChange={(image) => set(image === null ? { image, image_url: "" } : { image })}
          error={fields.image}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label={t("price")}
            inputMode="decimal"
            prefix={symbol}
            value={values.price}
            onChange={(price) => set({ price })}
            error={fields.price}
          />
          {!simple && (
            <TextField
              label={t("before")}
              optional
              inputMode="decimal"
              prefix={symbol}
              hint={t("beforeHint")}
              value={values.compare_at_price}
              onChange={(compare_at_price) => set({ compare_at_price })}
              error={fields.compare_at_price}
            />
          )}
          <TextField
            label={t("howMany")}
            inputMode="numeric"
            hint={t("howManyHint")}
            value={values.stock}
            onChange={(stock) => set({ stock })}
            error={fields.stock}
          />
          <TextField
            label={t("category")}
            list={listId}
            autoComplete="off"
            maxLength={100}
            hint={typed && categories.data && !existing ? t("newCategory") : t("pickCategory")}
            value={values.category}
            onChange={(category) => set({ category })}
            error={fields.category}
          />
          <datalist id={listId}>
            {categories.data?.map(({ id, name }) => <option key={id} value={name} />)}
          </datalist>
        </div>
        {!simple && (
          <div className="grid gap-5 sm:grid-cols-3">
            <SelectField label={vat("productVat")} value={values.reduced_vat} onChange={(reduced_vat) => set({ reduced_vat })} error={fields.reduced_vat}>
              <option value="">{vat("likeCategory")}</option>
              <option value="false">{vat("normalRate")}</option>
              <option value="true">{vat("reducedRate")}</option>
            </SelectField>
            <TextField label={vat("content")} optional inputMode="decimal" hint={vat("contentHint")} value={values.content_amount} onChange={(content_amount) => set({ content_amount })} error={fields.content_amount} />
            <SelectField label={vat("unit")} value={values.content_unit} onChange={(content_unit) => set({ content_unit })} error={fields.content_unit}>
              <option value="">–</option>
              {["g", "kg", "ml", "l", "cm", "m", "m2"].map((unit) => <option key={unit} value={unit}>{unit === "m2" ? "m²" : unit}</option>)}
            </SelectField>
          </div>
        )}
        <TextArea
          label={t("description")}
          optional
          rows={5}
          value={values.description}
          onChange={(description) => set({ description })}
          error={fields.description}
        />
        {!simple && (
          <TextField
            label={t("sku")}
            optional
            maxLength={64}
            hint={t("skuHint")}
            value={values.sku}
            onChange={(sku) => set({ sku })}
            error={fields.sku}
          />
        )}
      </div>

      {product && (product.group || product.option || values.group) && (
        <fieldset className="flex flex-col gap-5">
          <legend className="display mb-4 text-3xl">{t("which")}</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label={t("option")}
              placeholder={t("large")}
              maxLength={60}
              value={values.option}
              onChange={(option) => set({ option })}
              error={fields.option}
            />
            <TextField
              label={t("group")}
              optional
              maxLength={64}
              hint={t("groupHint")}
              value={values.group}
              onChange={(group) => set({ group })}
              error={fields.group}
            />
          </div>
        </fieldset>
      )}

      {children}

      {!simple && (
        <fieldset className="flex flex-col gap-4">
          <legend className="display mb-4 text-3xl">{t("where")}</legend>
          <CheckField
            label={t("visible")}
            hint={t("visibleHint")}
            checked={values.is_active}
            onChange={(is_active) => set({ is_active })}
          />
          <CheckField
            label={t("featured")}
            checked={values.is_featured}
            onChange={(is_featured) => set({ is_featured })}
          />
        </fieldset>
      )}

      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div>
        <Button type="submit" busy={form.busy}>{submitLabel}</Button>
      </div>
    </form>
  );
};

export default ProductForm;
