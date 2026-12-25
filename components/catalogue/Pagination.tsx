import { buttonStyles } from "@/components/form/buttonStyles";
import LinkProgress from "@/components/store/LinkProgress";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { listingHref, type Listing } from "./listing";

const Pagination = ({ listing, count, pageSize }: { listing: Listing; count: number; pageSize: number }) => {
  const t = useTranslations("shop.list");
  const { page } = listing;
  const pages = Math.ceil(count / pageSize);
  if (pages <= 1) return null;

  const link = (page: number, label: string, rel: string) => (
    <Link className={buttonStyles({ look: "plain" })} rel={rel} href={listingHref({ ...listing, page })}>
      {label}
      <LinkProgress />
    </Link>
  );
  return (
    <nav aria-label={t("pages")} className="mt-14 flex flex-wrap items-center justify-center gap-5">
      {page > 1 && link(page - 1, t("previous"), "prev")}
      <span className="tabular-nums">{t("page", { page, pages })}</span>
      {page < pages && link(page + 1, t("next"), "next")}
    </nav>
  );
};

export default Pagination;
