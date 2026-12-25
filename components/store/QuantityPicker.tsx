"use client";

import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

interface Props {
  value: number;
  max: number;
  /** What is being counted, for screen readers. */
  name: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

const button =
  "grid size-11 place-items-center rounded-button enabled:hover:bg-tile disabled:cursor-not-allowed disabled:text-edge";

const QuantityPicker = ({ value, max, name, disabled, onChange }: Props) => {
  const t = useTranslations("shop.product");
  return (
    <div role="group" aria-label={t("quantity", { name })} className="inline-flex items-center rounded-button border border-edge bg-white">
      <button type="button" aria-label={t("fewer")} className={button} disabled={disabled || value <= 1} onClick={() => onChange(value - 1)}>
        <Minus className="size-4" aria-hidden />
      </button>
      <output className="min-w-8 text-center font-medium tabular-nums">{value}</output>
      <button type="button" aria-label={t("more1")} className={button} disabled={disabled || value >= max} onClick={() => onChange(value + 1)}>
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
};

export default QuantityPicker;
