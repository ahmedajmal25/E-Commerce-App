"use client";

import type { ShopSettings } from "@/lib/manage-types";
import { request } from "@/lib/platform/request";
import { CURRENCIES, withImage } from "@/lib/platform/shop";
import { useForm } from "@/lib/platform/useForm";
import { useUnsavedWarning } from "@/lib/platform/useUnsavedWarning";
import { useEffect } from "react";
import { useShop } from "../ShopContext";
import SwatchPicker from "../SwatchPicker";
import Button from "../ui/Button";
import { SelectField } from "../ui/Field";
import ImageField, { useImagePreview, type ImageChange } from "../ui/ImageField";
import Notice from "../ui/Notice";
import type { Sketch } from "./SetupFlow";

interface Props {
  sketch: Sketch;
  onSketch: (changes: Partial<Sketch>) => void;
  onDone: () => void;
}

const LookStep = ({ sketch, onSketch, onDone }: Props) => {
  const { shop, setShop } = useShop();
  const form = useForm({ currency: shop.currency as string, logo: undefined as ImageChange });
  const { currency, logo } = form.values;
  const preview = useImagePreview(shop.logo, logo);

  const changed = form.dirty || sketch.accent !== shop.accent;
  useUnsavedWarning(changed && !form.busy);

  useEffect(() => onSketch({ logo: preview }), [preview, onSketch]);

  const save = form.submit(async () => {
    const body = withImage({ accent: sketch.accent, currency }, "logo", logo);
    setShop(await request<ShopSettings>("manage/shop", "PATCH", body));
    onDone();
  });

  return (
    <form method="post" onSubmit={save} className="flex flex-col gap-7">
      <ImageField
        label="Logo"
        hint="No logo? Your name on the sign works fine. JPG, PNG or WebP, up to 5 MB."
        fit="contain"
        current={shop.logo}
        change={logo}
        onChange={(logo) => form.set({ logo })}
        error={form.fields.logo}
      />
      <SwatchPicker
        label="Color"
        value={sketch.accent}
        onChange={(accent) => onSketch({ accent })}
        error={form.fields.accent}
      />
      <SelectField
        label="Currency"
        className="max-w-sm"
        value={currency}
        onChange={(currency) => form.set({ currency })}
        error={form.fields.currency}
        hint="All your prices use it. It can't be changed after your first order, so pick the one you want to be paid in."
      >
        {CURRENCIES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
      </SelectField>
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" busy={form.busy}>Save and continue</Button>
        <Button variant="quiet" onClick={onDone}>Skip for now</Button>
      </div>
    </form>
  );
};

export default LookStep;
