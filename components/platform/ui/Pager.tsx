import { useTranslations } from "next-intl";
import Button from "./Button";

const PAGE_SIZE = 20; // Set in OwnerView.page in the API.

interface Props {
  page: number;
  count: number;
  onPage: (page: number) => void;
}

const Pager = ({ page, count, onPage }: Props) => {
  const t = useTranslations("platform.ui");
  const pages = Math.ceil(count / PAGE_SIZE);
  if (pages <= 1) return null;
  return (
    <nav aria-label={t("pages")} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-(--line) px-4 py-3">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {t("previous")}
      </Button>
      <span aria-live="polite">{t("pageOf", { page, pages })}</span>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        {t("next")}
      </Button>
    </nav>
  );
};

export default Pager;
