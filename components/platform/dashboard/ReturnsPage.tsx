"use client";

import type { ManagedReturn } from "@/lib/manage-types";
import { useFormat } from "@/lib/platform/useFormat";
import { download } from "@/lib/platform/request";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { TextField } from "../ui/Field";
import PageHeader from "../ui/PageHeader";
import { Empty, LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";

/** Returns waiting for the owner, and the month's invoices for the bookkeeper. */
const ReturnsPage = () => {
  const t = useTranslations("aftersales.owner");
  const nav = useTranslations("platform.nav.items");
  const { dateTime } = useFormat();
  const { sayError } = useToaster();
  const { may } = useShop();
  const { data, error, reload } = useLoad<Page<ManagedReturn>>("manage/returns?status=requested,accepted,received");
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));

  return (
    <div className="max-w-3xl">
      <PageHeader title={nav("returns")} />
      <div className="flex flex-col gap-5">
        {error ? (
          <LoadFailed error={error} onRetry={reload} />
        ) : (
          <div className="panel">
            {!data ? (
              <LoadingRows />
            ) : !data.results.length ? (
              <Empty title={t("noReturns")}>{t("noReturnsText")}</Empty>
            ) : (
              <ul className="divide-y divide-(--line)">
                {data.results.map((found) => (
                  <li key={found.id} className="px-5 py-3">
                    <Link className="link font-semibold" href={`/dashboard/orders/${found.order_number}`}>{found.order_number}</Link>
                    <p>{t(found.is_withdrawal ? "withdrawal" : "return")}: {found.status_label}</p>
                    <p className="text-[0.9375rem] text-(--muted-ink)">{found.name} · {dateTime(found.created_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {may("manager") && <section className="panel flex flex-col gap-4 p-5">
          <h2 className="display text-3xl">{t("export")}</h2>
          <p>{t("exportText")}</p>
          <div className="flex flex-wrap items-end gap-3">
            <TextField label={t("month")} type="month" value={month} onChange={setMonth} />
            <Button disabled={!month} onClick={() => void download(`manage/documents/export?month=${month}`).catch(sayError)}>{t("download")}</Button>
          </div>
        </section>}
      </div>
    </div>
  );
};

export default ReturnsPage;
