"use client";

import type { Theme } from "@/lib/types";
import { useTranslations } from "next-intl";
import { useId, type ComponentProps } from "react";
import ShopMock from "./list/ShopMock";

const THEMES: Theme[] = ["catalogue", "shelf", "showcase"];

type Props = Omit<ComponentProps<typeof ShopMock>, "theme" | "small"> & {
  value: Theme;
  onChange: (theme: Theme) => void;
  /** Why one is preselected. */
  note?: string;
  /** Opens the real shop in a theme, once there is one. */
  onTry?: (theme: Theme) => void;
};

const ThemePicker = ({ value, onChange, note, onTry, ...mock }: Props) => {
  const t = useTranslations("platform.theme");
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold leading-tight">{t("label")}</legend>
      {note && <p className="mb-2 text-[0.9375rem] text-(--muted-ink)">{note}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {THEMES.map((theme) => (
          <div key={theme} className="flex flex-col">
            <label className="relative block flex-1 cursor-pointer rounded-md border-2 border-(--line) p-2 has-checked:border-(--ink) has-checked:bg-(--lemon-soft) has-focus-visible:outline-3 has-focus-visible:outline-(--aubergine)">
              <input
                type="radio"
                name={name}
                checked={value === theme}
                onChange={() => onChange(theme)}
                className="absolute inset-0 z-10 m-0! size-full! cursor-pointer opacity-0"
              />
              <span aria-hidden className="block max-h-56 overflow-hidden">
                <ShopMock {...mock} theme={theme} small />
              </span>
              <span className="mt-2 block font-bold">{t(`${theme}.name`)}</span>
              <span className="block text-[0.9375rem] leading-snug text-(--muted-ink)">{t(`${theme}.text`)}</span>
            </label>
            {onTry && (
              <button type="button" className="link self-start py-1" onClick={() => onTry(theme)}>
                {t("try", { name: t(`${theme}.name`) })}
              </button>
            )}
          </div>
        ))}
      </div>
    </fieldset>
  );
};

export default ThemePicker;
