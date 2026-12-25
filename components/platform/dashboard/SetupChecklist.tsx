import { useTranslations } from "next-intl";
import type { Overview } from "@/lib/manage-types";
import { Check } from "lucide-react";
import Link from "next/link";

const TASKS = [
  { key: "products", href: "/dashboard/products/import" },
  { key: "payments", href: "/dashboard/payments" },
  { key: "delivery", href: "/dashboard/settings#delivery" },
  { key: "logo", href: "/dashboard/settings#look" },
  { key: "published", href: "" },
] as const;

/** Gone once everything is done. */
const SetupChecklist = ({ setup }: { setup: Overview["setup"] }) => {
  const t = useTranslations("platform.checklist");
  // Shipping has a sensible default, so it's offered until the rest is done.
  const tasks = TASKS.filter(({ key }) => key !== "delivery" || !setup.published);
  const isDone = (key: (typeof TASKS)[number]["key"]) => key !== "delivery" && setup[key];
  const done = tasks.filter(({ key }) => isDone(key)).length;
  if (tasks.every(({ key }) => isDone(key))) return null;
  return (
    <section className="panel px-5 py-5">
      <h2 className="display text-3xl">{t("title")}</h2>
      <p className="mt-1 text-(--muted-ink)">{t("progress", { done, total: tasks.length })}</p>
      <ul className="mt-3 divide-y divide-(--line)">
        {tasks.map(({ key, href }) => (
          <li key={key} className="flex min-h-12 items-center gap-3 py-1.5">
            <span
              aria-hidden
              className={`grid size-6 flex-none place-items-center rounded-full ${isDone(key) ? "bg-(--leaf) text-white" : "border-2 border-(--edge)"}`}
            >
              {isDone(key) && <Check className="size-4" />}
            </span>
            <span className={isDone(key) ? "flex-1 text-(--muted-ink)" : "flex-1 font-semibold"}>
              {t(`${key}.label`)}
              <span className="sr-only">{isDone(key) ? t("isDone") : t("notDone")}</span>
            </span>
            {!isDone(key) && key !== "published" && <Link href={href} className="link py-2">{t(`${key}.action`)}</Link>}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default SetupChecklist;
