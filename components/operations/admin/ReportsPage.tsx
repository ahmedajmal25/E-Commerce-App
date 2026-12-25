"use client";

import { request } from "@/lib/platform/request";
import { useFilters } from "@/lib/platform/useFilters";
import { useForm } from "@/lib/platform/useForm";
import { useFormat } from "@/lib/platform/useFormat";
import { useTranslations } from "next-intl";
import Link from "next/link";
import Button from "../../platform/ui/Button";
import { TextArea } from "../../platform/ui/Field";
import Notice from "../../platform/ui/Notice";
import PageHeader from "../../platform/ui/PageHeader";
import Paged from "../Paged";
import type { Report } from "../types";

const ReportsPage = () => {
  const t = useTranslations("operations.reports");
  const { status, setFilters } = useFilters();
  return (
    <>
      <PageHeader title={t("title")} />
      <select aria-label={t("filter")} className="control mb-4 w-auto!" value={status} onChange={(event) => setFilters({ status: event.target.value })}>
        <option value="">{t("open")}</option>
        <option value="decided">{t("decided")}</option>
      </select>
      <Paged<Report> path={`admin/reports?status=${encodeURIComponent(status)}`} empty={t("none")}>
        {(reports, reload) => (
          <ul className="divide-y divide-(--line)">
            {reports.map((report) => <Item key={report.id} report={report} onDecided={reload} />)}
          </ul>
        )}
      </Paged>
    </>
  );
};

const Item = ({ report, onDecided }: { report: Report; onDecided: () => Promise<void> }) => {
  const t = useTranslations("operations.reports");
  const kinds = useTranslations("operations.kinds");
  const { dateTime } = useFormat();
  const form = useForm({ decision: "" });
  const decide = form.submit(async () => {
    await request(`admin/reports/${report.id}/decide`, "POST", form.values);
    await onDecided();
  });
  return (
    <li className="flex flex-col gap-2 px-4 py-4 [overflow-wrap:anywhere]">
      <p className="font-semibold">
        <Link href={`/admin/shops/${report.shop.id}`} className="link">{report.shop.name}</Link>: {kinds(report.kind)}
      </p>
      <p className="whitespace-pre-line">{report.explanation}</p>
      {report.page && <p className="text-(--muted-ink)">{t("page", { page: report.page })}</p>}
      <p className="text-[0.9375rem] text-(--muted-ink)">
        {dateTime(report.created_at)}, {report.email ? `${report.name} <${report.email}>` : t("anonymous")}
      </p>
      {report.decided_at ? (
        <Notice tone="success" title={t("decidedOn", { date: dateTime(report.decided_at) })}>
          <p className="whitespace-pre-line">{report.decision}</p>
        </Notice>
      ) : (
        <form onSubmit={decide} noValidate className="flex flex-col items-start gap-2">
          {form.error && <Notice tone="error">{form.error}</Notice>}
          <TextArea label={t("decision")} hint={t("decisionHint")} className="w-full" maxLength={2000} value={form.values.decision} onChange={(decision) => form.set({ decision })} error={form.fields.decision} />
          <Button type="submit" busy={form.busy}>{t("send")}</Button>
        </form>
      )}
    </li>
  );
};

export default ReportsPage;
