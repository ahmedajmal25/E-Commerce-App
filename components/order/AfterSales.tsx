"use client";

import Button from "@/components/form/Button";
import Field, { Select, TextArea } from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useDate, useMoney } from "@/components/store/formats";
import { api } from "@/lib/client";
import type { Aftersales, Order } from "@/lib/types";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

/** Invoices, refunds and returns of one order. */
const AfterSales = ({ order }: { order: Order }) => {
  const t = useTranslations("aftersales.order");
  const locale = useLocale(); // The API words some of it, so a new language loads again.
  const money = useMoney();
  const date = useDate();
  const [data, setData] = useState<Aftersales>();
  const [open, setOpen] = useState(false);
  const path = `orders/${order.number}`;

  useEffect(() => {
    // Without it the order still shows; only these extras are missing.
    api<Aftersales>(`${path}/aftersales`).then(setData, () => {});
    if (new URLSearchParams(window.location.search).has("return")) setOpen(true);
  }, [path, locale, order.status]);

  if (!data || (!data.documents.length && !data.returns.length && !data.refunds.length && !data.may_return)) {
    return null;
  }
  return (
    <section className="space-y-5">
      {data.documents.length > 0 && (
        <div>
          <h2 className="mb-2 text-xl font-semibold">{t("documents")}</h2>
          <ul>
            {data.documents.map((document) => (
              <li key={document.number}>
                <a className="link inline-block py-1" href={`/api/${path}/documents/${document.number}`}>
                  {t(document.kind, { number: document.number })}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.refunds.map((refund) => (
        <p key={refund.created_at}>
          {t("refunded", { amount: money(refund.amount, order.currency), date: date(refund.created_at) })}
        </p>
      ))}
      {data.returns.map((request) => (
        <div key={request.id} className="rounded-card bg-tile p-5">
          <p className="font-semibold">
            {t(request.is_withdrawal ? "withdrawalFrom" : "returnFrom", { date: date(request.created_at) })}: {request.status_label}
          </p>
          <p>{request.items.map((item) => `${item.quantity} × ${item.name}`).join(", ")}</p>
          {request.exemption_label && <p>{request.exemption_label}</p>}
          {request.message && <p className="whitespace-pre-line">{t("shopSays", { message: request.message })}</p>}
        </div>
      ))}
      {data.may_return &&
        (open ? (
          <ReturnForm order={order} data={data} onSent={(next) => { setData(next); setOpen(false); }} />
        ) : (
          <Button type="button" look="plain" onClick={() => setOpen(true)}>
            {t(data.withdrawal ? "withdraw" : "askReturn")}
          </Button>
        ))}
    </section>
  );
};

interface FormProps {
  order: Order;
  data: Aftersales;
  onSent: (data: Aftersales) => void;
}

const ReturnForm = ({ order, data, onSent }: FormProps) => {
  const t = useTranslations("aftersales.order");
  const date = useDate();
  const { busy, error, fields, submit } = useSubmit();

  const left = order.items.filter((item) => data.returnable[item.id] > 0);

  const send = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit(async () => {
      onSent(
        await api<Aftersales>(`orders/${order.number}/returns`, "POST", {
          items: left.map(({ id }) => ({ id, quantity: Number(form.get(`item-${id}`)) })),
          name: form.get("name"),
          email: form.get("email"),
          reason: form.get("reason"),
          comment: form.get("comment"),
        })
      );
    });
  };

  return (
    <form method="post" onSubmit={send} className="space-y-5 rounded-card border border-line p-5 sm:p-6">
      <h2 className="text-xl font-semibold">{t(data.withdrawal ? "withdraw" : "askReturn")}</h2>
      {data.withdrawal && (
        <p>{data.withdrawal_ends_on ? t("until", { date: date(data.withdrawal_ends_on) }) : t("noReasonNeeded")}</p>
      )}
      {left.map((item) => (
        <Select key={item.id} name={`item-${item.id}`} label={item.name} required defaultValue={data.returnable[item.id]}>
          {Array.from({ length: data.returnable[item.id] + 1 }, (_, i) => <option key={i} value={i}>{i}</option>)}
        </Select>
      ))}
      <Field label={t("name")} name="name" autoComplete="name" defaultValue={order.full_name} required maxLength={150} error={fields.name} />
      <Field label={t("email")} name="email" type="email" autoComplete="email" defaultValue={order.email} required error={fields.email} />
      <Select label={t("reason")} name="reason" required={!data.withdrawal} defaultValue="">
        <option value="">{t("choose")}</option>
        {data.reasons.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
      </Select>
      <TextArea label={t("comment")} name="comment" maxLength={1000} />
      <FormError>{error}</FormError>
      <Button disabled={busy}>{t(data.withdrawal ? "confirmWithdrawal" : "send")}</Button>
    </form>
  );
};

export default AfterSales;
