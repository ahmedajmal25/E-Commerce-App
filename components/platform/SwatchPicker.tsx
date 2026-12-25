"use client";

import { useTranslations } from "next-intl";
import { ACCENTS } from "@/lib/platform/draft";
import { useId } from "react";

interface Props {
  label: string;
  value: string;
  onChange: (color: string) => void;
  error?: string;
}

const SwatchPicker = ({ label, value, onChange, error }: Props) => {
  const t = useTranslations("platform.colors");
  const name = useId();
  const isCustom = !ACCENTS.some((accent) => accent.value === value.toLowerCase());
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold leading-tight">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {ACCENTS.map((accent) => (
          <label key={accent.value} title={t(accent.id)} className="relative size-11 cursor-pointer">
            <input
              type="radio"
              name={name}
              checked={value.toLowerCase() === accent.value}
              onChange={() => onChange(accent.value)}
              className="peer absolute inset-0 m-0! size-full! cursor-pointer opacity-0"
            />
            <span
              aria-hidden
              className="pointer-events-none block size-full rounded-sm border-4 border-white outline-2 outline-(--edge) peer-checked:outline-4 peer-checked:outline-(--ink) peer-focus-visible:outline-4 peer-focus-visible:outline-dashed peer-focus-visible:outline-(--ink)"
              style={{ background: accent.value }}
            />
            <span className="sr-only">{t(accent.id)}</span>
          </label>
        ))}
        <label className="ml-1 flex min-h-11 cursor-pointer items-center gap-2 font-medium">
          <input
            type="color"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="size-11 cursor-pointer rounded-sm border-2 border-(--edge) bg-white p-1"
          />
          {isCustom ? value : t("another")}
        </label>
      </div>
      {error && <p className="mt-1.5 font-medium text-(--tomato)">{error}</p>}
    </fieldset>
  );
};

export default SwatchPicker;
