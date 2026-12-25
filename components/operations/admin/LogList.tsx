import { useFormat } from "@/lib/platform/useFormat";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { LogEntry } from "../types";

const LogList = ({ entries, showShop = false }: { entries: LogEntry[]; showShop?: boolean }) => {
  const t = useTranslations("operations.log");
  const { dateTime, date } = useFormat();
  return (
    <ul className="divide-y divide-(--line)">
      {entries.map((entry) => (
        <li key={entry.id} className="px-4 py-3 [overflow-wrap:anywhere]">
          <p className="font-semibold">
            {t(`actions.${entry.action}`)}
            {showShop && (
              <>
                {": "}
                <Link href={`/admin/shops/${entry.shop_id}`} className="link">{entry.shop_name}</Link>
              </>
            )}
          </p>
          {entry.details.last_day && <p>{t("until", { date: date(entry.details.last_day) })}</p>}
          {(entry.details.reason ?? entry.details.decision) && (
            <p className="whitespace-pre-line">{entry.details.reason ?? entry.details.decision}</p>
          )}
          <p className="text-[0.9375rem] text-(--muted-ink)">{dateTime(entry.created_at)}, {entry.staff_email}</p>
        </li>
      ))}
    </ul>
  );
};

export default LogList;
