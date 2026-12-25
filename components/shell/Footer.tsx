import type { Category, Shop } from "@/lib/types";
import { Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import CategoryLinks from "./CategoryLinks";
import FooterFacts from "./FooterFacts";
import LanguagePicker from "./LanguagePicker";
import LegalLinks from "./LegalLinks";
import ShopName from "./ShopName";
import DeliveryCost from "../store/DeliveryCost";

/** The dark band at the foot of every shop page, in a deep shade of the shop's colour. */
export const FOOTER = "bg-deep text-white [&_:focus-visible]:outline-pop";

const HEADING = "mb-3 text-lg font-semibold text-pop";
const LINK = "py-2.5 underline-offset-4 decoration-2 decoration-pop hover:underline sm:py-1.5";

const Footer = ({ shop, categories, reportUrl }: { shop: Shop; categories: Category[]; reportUrl: string }) => {
  const t = useTranslations("shop");
  const about = shop.description || shop.tagline;
  const policy = shop.returns_policy;
  // A long policy is folded away, so that it doesn't stretch the whole footer.
  const long = policy.length > 200 || policy.split("\n").length > 4;
  const returns = <p className="mt-2 whitespace-pre-line break-words text-white/80">{policy}</p>;

  return (
    <footer className={`mt-24 ${FOOTER}`}>
      <FooterFacts shop={shop} />
      <div className="container-shop grid gap-10 py-12 *:min-w-0 sm:grid-cols-2 xl:grid-cols-[1.3fr_1.4fr_1.2fr_1fr] xl:py-14">
        <div className="space-y-5 sm:max-w-md">
          <Link href="/" className="flex min-h-11 w-fit max-w-full items-center">
            <ShopName name={shop.name} logo={shop.logo} plate />
          </Link>
          {about && <p className="line-clamp-4 whitespace-pre-line break-words text-white/80">{about}</p>}
          {shop.contact_email && (
            <a
              href={`mailto:${shop.contact_email}`}
              className="flex min-h-11 w-fit max-w-full items-center gap-3 rounded-shop bg-pop px-4 py-2 font-semibold text-ink hover:underline"
            >
              <Mail className="size-5 shrink-0" aria-hidden />
              <span className="min-w-0 break-all">{shop.contact_email}</span>
            </a>
          )}
        </div>

        <nav aria-label={t("shell.footer")}>
          <h2 className={HEADING}>{t("shell.shop")}</h2>
          <CategoryLinks
            categories={categories}
            limit={9}
            className="columns-2 gap-x-5 break-words *:break-inside-avoid"
            linkClassName={LINK}
          />
        </nav>

        <div>
          <h2 className={HEADING}>{t("shell.ordersAndDelivery")}</h2>
          <p className="space-y-1.5 break-words text-white/80"><DeliveryCost shop={shop} /></p>
          {policy && (
            <div id="returns" className="mt-4 border-t border-white/20 pt-4">
              <h3 className="font-semibold">{t("shell.returns")}</h3>
              {long ? (
                <details>
                  <summary className="py-2.5 underline underline-offset-4">{t("shell.readReturns")}</summary>
                  {returns}
                </details>
              ) : returns}
            </div>
          )}
        </div>

        <div>
          <h2 className={HEADING}>{t("shell.helpAndAccount")}</h2>
          <ul>
            <FooterLink href="/orders">{t("shell.findOrder")}</FooterLink>
            <FooterLink href="/profile">{t("shell.yourAccount")}</FooterLink>
            <FooterLink href="/cart">{t("shell.cart")}</FooterLink>
          </ul>
          <Withdraw />
        </div>
      </div>
      <SmallPrint shop={shop} reportUrl={reportUrl} withdraw={false} />
    </footer>
  );
};

/** The way to withdraw from a contract, which the law wants easy to find. */
const Withdraw = () => {
  const t = useTranslations("aftersales.legal");
  return (
    <Link
      href="/withdraw"
      className="mt-4 inline-flex min-h-11 items-center rounded-shop border-2 border-pop px-4 py-2 font-semibold hover:bg-pop hover:text-ink"
    >
      {t("withdraw")}
    </Link>
  );
};

/** The last row: legal pages, copyright and language. */
export const SmallPrint = ({ shop, reportUrl, withdraw }: { shop: Shop; reportUrl?: string; withdraw?: boolean }) => {
  const t = useTranslations("shop.shell");
  return (
    <div className="border-t border-white/15 bg-black/20 text-sm">
      <div className="container-shop space-y-2 py-5">
        <LegalLinks guarantee={shop.eu_guarantee} withdraw={withdraw} />
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-x-6 text-white/75">
            <p className="break-words">© {new Date().getFullYear()} {shop.name}</p>
            {reportUrl && <a href={reportUrl} className="link py-3 sm:py-1">{t("report")}</a>}
          </div>
          <LanguagePicker />
        </div>
      </div>
    </div>
  );
};

const FooterLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <li><Link href={href} className={`block w-fit ${LINK}`}>{children}</Link></li>
);

export default Footer;
