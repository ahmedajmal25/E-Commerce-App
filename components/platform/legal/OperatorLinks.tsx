import { useTranslations } from "next-intl";
import Link from "next/link";

const PAGES = ["imprint", "terms", "privacy"] as const;

const OperatorLinks = ({ className }: { className?: string }) => {
  const t = useTranslations("aftersales.operator.common");
  return (
    <nav aria-label={t("imprint")} className={`flex flex-wrap gap-x-5 text-sm ${className ?? ""}`}>
      {PAGES.map((page) => <Link key={page} href={`/${page}`} className="py-2 underline underline-offset-4">{t(page)}</Link>)}
    </nav>
  );
};

export default OperatorLinks;
