"use client";

import type { ManagedReturn } from "@/lib/manage-types";
import { decimal } from "@/lib/platform/format";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { currencySymbol } from "@/lib/platform/shop";
import { useFormat } from "@/lib/platform/useFormat";
import { useTranslations } from "next-intl";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { CheckField, SelectField, TextArea, TextField } from "../ui/Field";
import Notice from "../ui/Notice";

const EXEMPTIONS = ["custom", "perishable", "hygiene", "media", "mixed", "press"] as const;

interface Props {
  request: ManagedReturn;
  refunded: string;
  refundMethod: "card" | "by_hand" | "not_paid" | null;
  onChange: () => Promise<void>;
}

/** One return, with the next thing to do about it. */
const ReturnCard = ({ request: found, refunded, refundMethod, onChange }: Props) => {
  const { may } = useShop();
  const t = useTranslations("aftersales.owner");
  const { dateTime } = useFormat();
  const open = found.status === "requested" || found.status === "accepted" || found.status === "received";
  return (
    <div className="rounded-md bg-(--ground) p-4">
      <p className="font-semibold">
        {t(found.is_withdrawal ? "withdrawal" : "return")}: {found.status_label}
      </p>
      <p className="text-[0.9375rem] text-(--muted-ink)">{dateTime(found.created_at)} · {found.name} · {found.email}</p>
      <ul className="my-2">
        {found.items.map((item) => <li key={item.id}>{item.quantity} × {item.name}</li>)}
      </ul>
      {found.reason_label && <p>{found.reason_label}</p>}
      {found.comment && <p className="whitespace-pre-line [overflow-wrap:anywhere]">{found.comment}</p>}
      {found.status === "requested" && <Answer found={found} onChange={onChange} />}
      {open && !found.received_at && <Receive found={found} onChange={onChange} />}
      {may("manager") && open && found.status !== "requested" && refundMethod && (
        <RefundForm
          path={`manage/returns/${found.id}/refund`}
          suggested={found.suggested_refund}
          currency={found.currency}
          refunded={refunded}
          method={refundMethod}
          onDone={onChange}
        />
      )}
    </div>
  );
};

const Answer = ({ found, onChange }: { found: ManagedReturn; onChange: () => Promise<void> }) => {
  const t = useTranslations("aftersales.owner");
  const form = useForm({ message: "", exemption: "" });
  const answer = (action: "accept" | "decline") =>
    form.submit(async () => {
      await request(`manage/returns/${found.id}/${action}`, "POST", form.values);
      await onChange();
    });
  return (
    <div className="mt-3 flex flex-col gap-3">
      <TextArea label={t("message")} optional rows={2} maxLength={1000} value={form.values.message} onChange={(message) => form.set({ message })} />
      {found.is_withdrawal && (
        <SelectField label={t("exemption")} optional hint={t("exemptionHint")} value={form.values.exemption} onChange={(exemption) => form.set({ exemption })} error={form.fields.exemption}>
          <option value="">–</option>
          {EXEMPTIONS.map((code) => <option key={code} value={code}>{t(`exemptions.${code}`)}</option>)}
        </SelectField>
      )}
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button busy={form.busy} onClick={() => void answer("accept")()}>{t("accept")}</Button>
        <Button variant="secondary" busy={form.busy} onClick={() => void answer("decline")()}>{t("decline")}</Button>
      </div>
    </div>
  );
};

const Receive = ({ found, onChange }: { found: ManagedReturn; onChange: () => Promise<void> }) => {
  const t = useTranslations("aftersales.owner");
  const form = useForm({ restock: true });
  const receive = form.submit(async () => {
    const restock = form.values.restock ? undefined : Object.fromEntries(found.items.map((item) => [item.id, 0]));
    await request(`manage/returns/${found.id}/receive`, "POST", { restock });
    await onChange();
  });
  return (
    <div className="mt-3 flex flex-col gap-3 border-t border-(--line) pt-3">
      <CheckField label={t("restock")} checked={form.values.restock} onChange={(restock) => form.set({ restock })} />
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div><Button variant="secondary" busy={form.busy} onClick={() => void receive()}>{t("received")}</Button></div>
    </div>
  );
};

interface RefundProps {
  path: string;
  suggested: string;
  currency: string;
  /** What the owner sees as refunded so far, so an old page can't refund twice. */
  refunded: string;
  method: "card" | "by_hand" | "not_paid";
  onDone: () => Promise<void>;
}

export const RefundForm = ({ path, suggested, currency, refunded, method, onDone }: RefundProps) => {
  const t = useTranslations("aftersales.owner");
  const form = useForm({ amount: suggested, paid_back: false });
  const send = form.submit(async () => {
    await request(path, "POST", {
      amount: decimal(form.values.amount),
      already_refunded: refunded,
      paid_back: form.values.paid_back,
    });
    await onDone();
  });
  return (
    <form method="post" onSubmit={send} noValidate className="mt-3 flex flex-col gap-3 border-t border-(--line) pt-3">
      <TextField className="max-w-48" label={t("refundAmount")} inputMode="decimal" prefix={currencySymbol(currency)} value={form.values.amount} onChange={(amount) => form.set({ amount })} error={form.fields.amount} />
      <p className="text-[0.9375rem] text-(--muted-ink)">{t(`method.${method}`)}</p>
      {method === "by_hand" && (
        <CheckField label={t("paidBack")} checked={form.values.paid_back} onChange={(paid_back) => form.set({ paid_back })} />
      )}
      {(form.error || form.fields.paid_back) && <Notice tone="error">{form.fields.paid_back || form.error}</Notice>}
      <div><Button type="submit" busy={form.busy}>{t("refund")}</Button></div>
    </form>
  );
};

export default ReturnCard;
