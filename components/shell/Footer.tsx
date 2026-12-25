import type { Category, Shop } from "@/lib/types";
import { ChevronDown, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { buttonStyles } from "../form/buttonStyles";
import CategoryLinks from "./CategoryLinks";
import LanguagePicker from "./LanguagePicker";
import LegalLinks from "./LegalLinks";
import ShopName from "./ShopName";

const HEADING = "mb-2 font-semibold";
const LINK = "py-2.5 text-ink-soft underline-offset-4 hover:text-ink hover:underline sm:py-1.5";

/** Three columns that every shop can fill, whatever its owner wrote. */
const Footer = ({ shop, categories, reportUrl }: { shop: Shop; categories: Category[]; reportUrl: string }) => {
  const t = useTranslations("shop");
  const legal = useTranslations("aftersales.legal");
  const about = shop.description || shop.tagline;
  return (
    <footer className="mt-20 bg-tile lg:mt-28">
      <div className="container-shop grid gap-x-12 gap-y-9 py-12 *:min-w-0 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.3fr_1fr] lg:py-16">
        <div className="space-y-4 sm:max-lg:col-span-2 lg:max-w-sm">
          <Link href="/" className="flex min-h-11 w-fit max-w-full items-center">
            <ShopName name={shop.name} logo={shop.logo} />
          </Link>
          {about && <p className="line-clamp-4 whitespace-pre-line break-words text-ink-soft">{about}</p>}
          {shop.contact_email && (
            <a href={`mailto:${shop.contact_email}`} className="flex min-h-11 w-fit max-w-full items-center gap-2.5 font-medium hover:underline">
              <Mail className="size-5 shrink-0 text-brand-text" aria-hidden />
              <span className="min-w-0 break-all">{shop.contact_email}</span>
            </a>
          )}
          {/* The way to withdraw from a contract, which the law wants easy to find. */}
          <Link href="/withdraw" className={buttonStyles({ look: "plain" })}>{legal("withdraw")}</Link>
        </div>

        <nav aria-label={t("shell.footer")}>
          <h2 className={HEADING}>{t("shell.shop")}</h2>
          <CategoryLinks
            categories={categories}
            limit={9}
            className={categories.length > 4 ? "columns-2 gap-x-8 break-words *:break-inside-avoid" : undefined}
            linkClassName={LINK}
          />
        </nav>

        <div>
          <h2 className={HEADING}>{t("shell.helpAndAccount")}</h2>
          <ul>
            <FooterLink href="/orders">{t("shell.findOrder")}</FooterLink>
            <FooterLink href="/profile">{t("shell.yourAccount")}</FooterLink>
            <FooterLink href="/legal/delivery">{legal("pages.delivery")}</FooterLink>
          </ul>
          {shop.returns_policy && (
            <details className="group">
              <summary className={`flex w-fit list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden ${LINK}`}>
                {t("shell.returns")}
                <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="pb-2 whitespace-pre-line break-words text-ink-soft">{shop.returns_policy}</p>
            </details>
          )}
        </div>
      </div>
      <SmallPrint shop={shop} reportUrl={reportUrl} withdraw={false} />
    </footer>
  );
};

/** The last row: legal pages, copyright and language. */
export const SmallPrint = ({ shop, reportUrl, withdraw }: { shop: Shop; reportUrl?: string; withdraw?: boolean }) => {
  const t = useTranslations("shop.shell");
  return (
    <div className="container-shop text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-3 border-t border-ink/12 py-5">
        <div className="min-w-0">
          <LegalLinks guarantee={shop.eu_guarantee} withdraw={withdraw} />
          <div className="flex flex-wrap items-center gap-x-6 text-ink-soft">
            <p className="py-1 break-words">© {new Date().getFullYear()} {shop.name}</p>
            {reportUrl && <a href={reportUrl} className="link py-3 sm:py-1">{t("report")}</a>}
          </div>
        </div>
        <LanguagePicker />
      </div>
    </div>
  );
};

const FooterLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <li><Link href={href} className={`block w-fit ${LINK}`}>{children}</Link></li>
);

export default Footer;
