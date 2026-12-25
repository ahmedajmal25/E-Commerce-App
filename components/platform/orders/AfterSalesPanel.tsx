"use client";

import type { ManagedAftersales } from "@/lib/manage-types";
import { useFormat } from "@/lib/platform/useFormat";
import { useLoad } from "@/lib/platform/useLoad";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { LoadFailed } from "../ui/States";
import ReturnCard, { RefundForm } from "./ReturnCard";

interface Props {
  number: string;
  currency: string;
  /** Reloads the order after something here changed it. */
  onChange: () => Promise<void>;
}

/** Invoices, returns and refunds of one order. */
const AfterSalesPanel = ({ number, currency, onChange }: Props) => {
  const t = useTranslations("aftersales.owner");
  const { money, dateTime } = useFormat();
  const { data, error, reload } = useLoad<ManagedAftersales>(`manage/orders/${encodeURIComponent(number)}/aftersales`);
  const [refunding, setRefunding] = useState(false);
  const { may } = useShop();
  if (!data) return error ? <LoadFailed error={error} onRetry={reload} /> : null;

  const changed = async () => {
    setRefunding(false);
    await Promise.all([reload(), onChange()]);
  };
  // A return that is waiting for its money has its own refund form.
  const inReturn = data.returns.some(({ status }) => status === "accepted" || status === "received");
  const canRefund = may("manager") && !inReturn && data.refund_method && Number(data.refundable) > 0;
  if (!data.documents.length && !data.returns.length && !data.refunds.length && !canRefund) return null;

  return (
    <section className="panel mt-5 flex flex-col gap-4 p-5">
      <h2 className="text-lg font-bold">{t("afterSale")}</h2>
      {data.documents.length > 0 && (
        <ul className="flex flex-wrap gap-x-5">
          {data.documents.map((document) => (
            <li key={document.id}>
              <a className="link" href={`/api/manage/documents/${document.id}`}>
                {t(document.kind, { number: document.number })}
              </a>
            </li>
          ))}
        </ul>
      )}
      {data.returns.map((found) => (
        <ReturnCard key={`${found.id}-${found.status}-${data.refunded}`} request={found} refunded={data.refunded} refundMethod={data.refund_method} onChange={changed} />
      ))}
      {data.refunds.map((refund) => (
        <p key={refund.created_at}>{t("refundedOn", { amount: money(refund.amount, currency), date: dateTime(refund.created_at) })}</p>
      ))}
      {canRefund && data.refund_method && (
        refunding ? (
          <RefundForm
            path={`manage/orders/${encodeURIComponent(number)}/refund`}
            suggested={data.refundable}
            currency={currency}
            refunded={data.refunded}
            method={data.refund_method}
            onDone={changed}
          />
        ) : (
          <div><Button variant="secondary" onClick={() => setRefunding(true)}>{t("refundSome")}</Button></div>
        )
      )}
    </section>
  );
};

export default AfterSalesPanel;
