import { useTranslations } from "next-intl";
import Link from "next/link";

const PAGES = ["imprint", "terms", "privacy", "withdrawal", "delivery"] as const;

/** The shop's legal pages and the way to withdraw, which must always be at hand. */
const LegalLinks = ({ guarantee, withdraw = true }: { guarantee: boolean; withdraw?: boolean }) => {
  const t = useTranslations("aftersales.legal");
  const links = [
    ...PAGES.map((kind) => [`/legal/${kind}`, t(`pages.${kind}`)]),
    ...(guarantee ? [["/legal/guarantee", t("pages.guarantee")]] : []),
    ...(withdraw ? [["/withdraw", t("withdraw")]] : []),
  ];
  return (
    <nav aria-label={t("title")}>
      <ul className="flex flex-wrap gap-x-6 text-sm">
        {links.map(([href, label]) => (
          <li key={href}><Link href={href} className="inline-block py-3 underline-offset-4 hover:underline sm:py-1">{label}</Link></li>
        ))}
      </ul>
    </nav>
  );
};

export default LegalLinks;
