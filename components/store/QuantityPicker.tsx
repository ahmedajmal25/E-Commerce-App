"use client";

import { Minus, Plus } from "lucide-react";

interface Props {
  value: number;
  max: number;
  /** What is being counted, for screen readers. */
  name: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

const button =
  "grid size-11 place-items-center enabled:hover:bg-wash disabled:cursor-not-allowed disabled:text-edge";

const QuantityPicker = ({ value, max, name, disabled, onChange }: Props) => (
  <div role="group" aria-label={`Quantity of ${name}`} className="inline-flex items-center rounded-[4px] border border-edge bg-white">
    <button type="button" aria-label="One fewer" className={button} disabled={disabled || value <= 1} onClick={() => onChange(value - 1)}>
      <Minus className="size-4" aria-hidden />
    </button>
    <output className="min-w-8 text-center font-medium tabular-nums">{value}</output>
    <button type="button" aria-label="One more" className={button} disabled={disabled || value >= max} onClick={() => onChange(value + 1)}>
      <Plus className="size-4" aria-hidden />
    </button>
  </div>
);

export default QuantityPicker;
