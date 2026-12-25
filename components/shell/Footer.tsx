import type { Category, Shop } from "@/lib/types";
import { useTranslations } from "next-intl";
import Link from "next/link";
import LanguagePicker from "./LanguagePicker";
import DeliveryCost from "../store/DeliveryCost";

const PAGES = ["imprint", "terms", "privacy", "withdrawal", "delivery"] as const;

const Footer = ({ shop, categories, reportUrl }: { shop: Shop; categories: Category[]; reportUrl: string }) => {
  const t = useTranslations("shop");
  const legal = useTranslations("aftersales.legal");
  return (
  <footer className="mt-24 border-t-8 border-brand bg-wash">
    <div className="container-shop grid gap-x-12 gap-y-10 py-12 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1.5fr]">
      <div className="max-w-md space-y-4 sm:max-lg:col-span-2">
        <p className="sign text-2xl">{shop.name}</p>
        {shop.description && <p className="whitespace-pre-line">{shop.description}</p>}
        {shop.contact_email && (
          <p>
            {t.rich("shell.questions", {
              email: shop.contact_email,
              mail: (chunks) => <a href={`mailto:${shop.contact_email}`} className="link break-all">{chunks}</a>,
            })}
          </p>
        )}
      </div>

      <nav aria-label={t("shell.footer")}>
        <h2 className="mb-2 font-semibold">{t("shell.shop")}</h2>
        <ul>
          <FooterLink href="/products">{t("common.allProducts")}</FooterLink>
          {categories.length > 1 && categories.slice(0, 8).map(({ slug, name }) => (
            <FooterLink key={slug} href={`/categories/${slug}`}>{name}</FooterLink>
          ))}
        </ul>
      </nav>

      <div className="space-y-6">
        <div>
          <h2 className="mb-2 font-semibold">{t("shell.ordersAndDelivery")}</h2>
          <p><DeliveryCost shop={shop} /></p>
          <ul>
            <FooterLink href="/orders">{t("shell.findOrder")}</FooterLink>
          </ul>
        </div>
        {shop.returns_policy && (
          <div id="returns">
            <h2 className="mb-2 font-semibold">{t("shell.returns")}</h2>
            <p className="max-w-prose whitespace-pre-line">{shop.returns_policy}</p>
          </div>
        )}
      </div>
    </div>
    <nav aria-label={legal("title")} className="container-shop pb-4">
      <ul className="flex flex-wrap gap-x-6 text-sm">
        {PAGES.map((kind) => <FooterLink key={kind} href={`/legal/${kind}`}>{legal(`pages.${kind}`)}</FooterLink>)}
        <FooterLink href="/withdraw">{legal("withdraw")}</FooterLink>
      </ul>
    </nav>
    <div className="container-shop flex flex-wrap items-center justify-between gap-4 pb-8">
      <p className="text-sm text-ink-soft">© {new Date().getFullYear()} {shop.name}</p>
      <LanguagePicker />
    </div>
    <p className="container-shop pb-6 text-sm">
      <a href={reportUrl} className="link">{t("shell.report")}</a>
    </p>
  </footer>
  );
};

const FooterLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <li><Link href={href} className="inline-block py-1 hover:underline">{children}</Link></li>
);

export default Footer;
