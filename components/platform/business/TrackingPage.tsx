"use client";

import type { TrackingResult } from "@/lib/business";
import { errorMessage } from "@/lib/client";
import { request } from "@/lib/platform/request";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRef, useState } from "react";
import Button from "../ui/Button";
import Notice from "../ui/Notice";
import PageHeader from "../ui/PageHeader";
import CarrierSelect from "./CarrierSelect";

const TrackingPage = () => {
  const t = useTranslations("business.tracking");
  const tn = useTranslations("business.orders");
  const [file, setFile] = useState<File>();
  const [carrier, setCarrier] = useState("");
  const [columns, setColumns] = useState<Record<string, string>>({});
  const [result, setResult] = useState<TrackingResult>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const send = async (confirm: boolean, chosen = columns) => {
    if (!file || running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    const body = new FormData();
    body.set("file", file);
    body.set("carrier", carrier);
    for (const [name, column] of Object.entries(chosen)) body.set(`column_${name}`, column);
    if (confirm) body.set("confirm", "true");
    try {
      setResult(await request<TrackingResult>("manage/orders/tracking", "POST", body));
    } catch (error) {
      setError(errorMessage(error));
    }
    running.current = false;
    setBusy(false);
  };

  const done = result?.shipped;

  return (
    <div className="max-w-2xl">
      <PageHeader title={t("title")} back={{ href: "/dashboard/orders", label: tn("title") }} />
      <section className="panel flex flex-col gap-4 p-5">
        <p>{t("text")}</p>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">{t("file")}</span>
          <input
            type="file"
            accept=".csv,.txt,.xlsx"
            className="control"
            onChange={(event) => {
              setFile(event.target.files?.[0]);
              setResult(undefined);
              setColumns({});
            }}
          />
        </label>
        <CarrierSelect label={tn("carrier")} value={carrier} onChange={setCarrier} />
        {error && <Notice tone="error">{error}</Notice>}
        <div><Button variant="secondary" disabled={!file} busy={busy} onClick={() => send(false)}>{t("check")}</Button></div>
      </section>

      {result && (
        <section className="panel mt-5 flex flex-col gap-4 p-5">
          {done ? (
            <Notice tone="success">{tn("shipped", { count: done.length })}</Notice>
          ) : (
            result.fields.map((field) => (
              <label key={field.name} className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-semibold">{t("column", { field: field.label })}</span>
                <select
                  className="control w-auto!"
                  value={field.column ?? ""}
                  onChange={(event) => {
                    const next = { ...columns, [field.name]: event.target.value };
                    setColumns(next);
                    void send(false, next);
                  }}
                >
                  <option value="">{t("choose")}</option>
                  {result.columns.map((column) => <option key={column.index} value={column.index}>{column.header}</option>)}
                </select>
              </label>
            ))
          )}
          {!done && (
            <>
              <h2 className="display text-3xl">{t("ready", { count: result.ready.length })}</h2>
              <ul className="divide-y divide-(--line)">
                {result.ready.map((parcel) => (
                  <li key={parcel.number} className="py-2 [overflow-wrap:anywhere]">
                    <Link href={`/dashboard/orders/${parcel.number}`} className="link">{parcel.number}</Link> · {parcel.full_name} · {parcel.tracking_number}
                  </li>
                ))}
              </ul>
            </>
          )}
          {(result.problems.length > 0 || Boolean(result.failed?.length)) && (
            <Notice tone="warning" title={t("problems")}>
              <ul>
                {result.failed?.map((failure) => <li key={failure.number}>{failure.number}: {failure.problem}</li>)}
                {result.problems.map((problem) => <li key={problem.line}>{t("line", { line: problem.line })} {problem.number}: {problem.problem}</li>)}
              </ul>
            </Notice>
          )}
          {!done && result.ready.length > 0 && <div><Button busy={busy} onClick={() => send(true)}>{t("confirm")}</Button></div>}
        </section>
      )}
    </div>
  );
};

export default TrackingPage;
