import { useLocale, useTranslations } from "next-intl";

/** The address printed on the notice itself, per language. */
const YOUR_EUROPE = { en: "guarantees", de: "garantien", fr: "garanties", es: "garant%C3%ADas" } as const;

/**
 * The EU's harmonised notice on the legal guarantee, Annex I of Implementing
 * Regulation (EU) 2025/1960. Nothing in it may be changed, so it is the
 * artwork published in the Official Journal, in colour.
 */
const GuaranteeNotice = () => {
  const t = useTranslations("aftersales.guarantee");
  const locale = useLocale();
  const image = `/legal-guarantee/${locale}.jpg`;
  return (
    <div className="max-w-xl space-y-2">
      {/* Opens full size, where a phone can zoom into the small print. */}
      <a href={image} target="_blank" rel="noreferrer" className="block border border-line bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- shown exactly as published */}
        <img src={image} alt={t("alt")} className="h-auto w-full" />
      </a>
      <p className="flex flex-wrap gap-x-5 text-sm">
        <a className="link py-1.5" href={image} target="_blank" rel="noreferrer">{t("fullSize")}</a>
        <a className="link py-1.5" href={`https://europa.eu/youreurope/${YOUR_EUROPE[locale]}`} target="_blank" rel="noreferrer">
          {t("yourEurope")}
        </a>
      </p>
    </div>
  );
};

export default GuaranteeNotice;
