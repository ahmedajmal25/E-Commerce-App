import { getPlatform } from "@/lib/api";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";
import LanguagePicker from "../LanguagePicker";
import Logo from "../Logo";
import OperatorLinks from "./OperatorLinks";

const SECTIONS = {
  imprint: ["who", "contact"],
  terms: ["service", "price", "duties", "rules", "liability"],
  privacy: ["who", "data", "customers", "cookies", "others", "rights"],
} as const;

/** ShopMind's own legal pages. Who runs it comes from the server's settings. */
const OperatorPage = async ({ kind }: { kind: keyof typeof SECTIONS }) => {
  const platform = await getPlatform();
  const t = await getTranslations("aftersales.operator");
  const locale = await getLocale();
  const operator = {
    name: process.env.OPERATOR_NAME?.trim(),
    address: process.env.OPERATOR_ADDRESS?.trim(),
    email: process.env.OPERATOR_EMAIL?.trim(),
  };
  const vatId = process.env.OPERATOR_VAT_ID?.trim();
  const blank = (value: string | undefined, label: string): ReactNode =>
    value || <mark className="bg-(--lemon) px-1 font-semibold">{label}</mark>;
  const values = {
    name: () => blank(operator.name, t("common.blankName")),
    address: () => blank(operator.address, t("common.blankAddress")),
    email: () => blank(operator.email, t("common.blankEmail")),
    product: platform.name,
    days: platform.trial_days,
    price: new Intl.NumberFormat(locale, { style: "currency", currency: platform.plan_currency }).format(
      Number(platform.plan_price)
    ),
  };

  return (
    <div className="mx-auto max-w-2xl px-5 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" aria-label={platform.name}><Logo name={platform.name} /></Link>
        <LanguagePicker />
      </header>
      <main className="space-y-6 py-10 [overflow-wrap:anywhere]">
        <h1 className="display text-5xl">{t(`common.${kind}`)}</h1>
        {!Object.values(operator).every(Boolean) && (
          <p role="note" className="rounded-md bg-(--lemon-soft) px-4 py-3 font-semibold">{t("common.draft")}</p>
        )}
        {SECTIONS[kind].map((section) => {
          // The list above and the messages are kept in step by hand.
          const key = `${kind}.${section}` as "imprint.who";
          return (
            <section key={section} className="space-y-2">
              <h2 className="text-xl font-bold">{t(`${key}.h`)}</h2>
              <p className="whitespace-pre-line">{t.rich(`${key}.p`, values)}</p>
            </section>
          );
        })}
        {kind === "imprint" && vatId && <p>{t("common.vatId")}: {vatId}</p>}
      </main>
      <OperatorLinks />
    </div>
  );
};

export default OperatorPage;
