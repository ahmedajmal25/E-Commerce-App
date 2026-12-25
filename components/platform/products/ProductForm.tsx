"use client";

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
import { CheckField, TextArea, TextField } from "../ui/Field";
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
    sku: product?.sku ?? "",
    description: from?.description ?? "",
    // Any shared text makes a group; the first product's SKU is unique already.
    group: product ? product.group : optionOf ? optionOf.group || optionOf.sku : "",
    option: product?.option ?? "",
    first_option: "",
    image_url: from?.image_url ?? "",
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
      ...(!values.name.trim() && { name: "Give the product a name." }),
      ...(!values.price.trim() && { price: "Type a price, such as 12.50." }),
      ...(!typed && { category: "Type a category, such as “Kitchen”." }),
      ...(optionOf && !values.option.trim() && { option: "Name this option, such as “Large”." }),
      ...(mustNameFirst &&
        !values.first_option.trim() && { first_option: `Say which one “${optionOf?.name}” is now.` }),
    };
    if (Object.keys(missing).length) {
      throw new ApiError("Please check the highlighted fields.", 400, missing);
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
      sku: values.sku.trim() || suggestSku(values.name),
      description: values.description,
      group: values.group.trim(),
      option: values.option.trim(),
      image_url: values.image_url.trim(),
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
          <legend className="sr-only">Which option this is</legend>
          <p>
            Customers will see one “{optionOf.name}” with a choice between its options. Each option has
            its own price, stock and photo.
          </p>
          {mustNameFirst && (
            <TextField
              label="What should the one you already have be called?"
              placeholder="Small"
              maxLength={60}
              value={values.first_option}
              onChange={(first_option) => set({ first_option })}
              error={fields.first_option}
            />
          )}
          <TextField
            label="What is the new one called?"
            placeholder="Large"
            maxLength={60}
            value={values.option}
            onChange={(option) => set({ option })}
            error={fields.option}
          />
        </fieldset>
      )}

      <div className="flex flex-col gap-5">
        <TextField
          label="Name"
          maxLength={200}
          value={values.name}
          onChange={(name) => set({ name })}
          error={fields.name}
        />
        <ImageField
          label="Photo"
          current={product?.picture || optionOf?.image_url || null}
          change={values.image}
          // "Remove" also has to let go of a picture that came from a web address.
          onChange={(image) => set(image === null ? { image, image_url: "" } : { image })}
          error={fields.image}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="Price"
            inputMode="decimal"
            prefix={symbol}
            value={values.price}
            onChange={(price) => set({ price })}
            error={fields.price}
          />
          {!simple && (
            <TextField
              label="Price before the sale"
              optional
              inputMode="decimal"
              prefix={symbol}
              hint="Fill this in to put the product on sale. It's shown crossed out."
              value={values.compare_at_price}
              onChange={(compare_at_price) => set({ compare_at_price })}
              error={fields.compare_at_price}
            />
          )}
          <TextField
            label="How many do you have?"
            inputMode="numeric"
            hint="Goes down by itself with each sale."
            value={values.stock}
            onChange={(stock) => set({ stock })}
            error={fields.stock}
          />
          <TextField
            label="Category"
            list={listId}
            autoComplete="off"
            maxLength={100}
            hint={typed && categories.data && !existing ? "This adds a new category." : "Pick one, or type a new one."}
            value={values.category}
            onChange={(category) => set({ category })}
            error={fields.category}
          />
          <datalist id={listId}>
            {categories.data?.map(({ id, name }) => <option key={id} value={name} />)}
          </datalist>
        </div>
        <TextArea
          label="Description"
          optional
          rows={5}
          value={values.description}
          onChange={(description) => set({ description })}
          error={fields.description}
        />
        {!simple && (
          <TextField
            label="Your code for it (SKU)"
            optional
            maxLength={64}
            hint="Each product needs its own. Leave it blank and we'll make one."
            value={values.sku}
            onChange={(sku) => set({ sku })}
            error={fields.sku}
          />
        )}
      </div>

      {product && (product.group || product.option || values.group) && (
        <fieldset className="flex flex-col gap-5">
          <legend className="display mb-4 text-3xl">Which option this is</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Option"
              placeholder="Large"
              maxLength={60}
              value={values.option}
              onChange={(option) => set({ option })}
              error={fields.option}
            />
            <TextField
              label="Group"
              optional
              maxLength={64}
              hint="Products with the same group are shown as one, with a choice. Clear it to sell this one by itself."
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
          <legend className="display mb-4 text-3xl">Where it shows</legend>
          <CheckField
            label="Show it in the shop"
            hint="Turn this off to hide it. Nothing is deleted."
            checked={values.is_active}
            onChange={(is_active) => set({ is_active })}
          />
          <CheckField
            label="Feature it on the front page"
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
