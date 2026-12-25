import ShopTheme from "@/components/store/ShopTheme";
import type { ClosedShop } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { STAGE } from "../home/Hero";
import ShopName from "./ShopName";

/** Before a shop's first day, or while it is closed: only its name, in its colour. */
const OpeningSoon = ({ shop }: { shop: ClosedShop }) => {
  const t = useTranslations("shop.shell");
  const legal = useTranslations("aftersales.legal");
  // Plain links: a full load is what swaps this page for the one asked for.
  const kept = [
    ["/orders", t("findOrder")],
    ["/withdraw", legal("withdraw")],
    ...(["imprint", "terms", "privacy", "withdrawal"] as const).map((kind) => [`/legal/${kind}`, legal(`pages.${kind}`)]),
  ];
  return (
    <main className="shop flex min-h-dvh flex-col text-ink">
      <ShopTheme accent={shop.accent} theme={shop.theme} />
      <div className="grid flex-1 p-3 sm:p-4">
        <div className={cn("flex flex-col items-center justify-center gap-10 rounded-card px-5 py-16 text-center", STAGE)}>
          <span className="rounded-card bg-white px-6 py-5 text-ink sm:px-10 sm:py-8"><ShopName name={shop.name} logo={shop.logo} large /></span>
          <div>
            <h1 className="sign text-2xl hyphens-auto sm:text-4xl">{t(shop.is_suspended ? "closed" : "openingSoon")}</h1>
            <p className="mx-auto mt-4 max-w-md text-lg text-balance">{t(shop.is_suspended ? "closedText" : "openingSoonText")}</p>
          </div>
        </div>
      </div>
      {shop.service && (
        <nav aria-label={legal("title")} className="bg-white px-5 py-3">
          <ul className="flex flex-wrap justify-center gap-x-6">
            {kept.map(([href, label]) => (
              <li key={href}><a href={href} className="link inline-block py-1">{label}</a></li>
            ))}
          </ul>
        </nav>
      )}
    </main>
  );
};

export default OpeningSoon;
