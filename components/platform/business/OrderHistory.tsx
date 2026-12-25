"use client";

import { newId, type OrderEvent } from "@/lib/business";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useFormat } from "@/lib/platform/useFormat";
import { useLoad } from "@/lib/platform/useLoad";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { TextArea } from "../ui/Field";
import Notice from "../ui/Notice";
import { LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";

/** What happened to an order, by whom, and the team's notes. */
const OrderHistory = ({ number }: { number: string }) => {
  const t = useTranslations("business.orders");
  const { may } = useShop();
  const { dateTime } = useFormat();
  const { sayError } = useToaster();
  const path = `manage/orders/${encodeURIComponent(number)}`;
  const { data, error, reload } = useLoad<OrderEvent[]>(`${path}/timeline`);
  const form = useForm({ text: "" });
  const id = useRef(newId());

  const add = form.submit(async () => {
    await request(`${path}/notes`, "POST", { text: form.values.text.trim(), request_id: id.current });
    id.current = newId();
    form.reset({ text: "" });
    await reload();
  });

  const remove = (note: number) => request(`${path}/notes/${note}`, "DELETE").then(reload).catch(sayError);

  return (
    <section className="panel mt-5 p-5">
      <h2 className="text-lg font-bold">{t("timeline")}</h2>
      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : !data ? (
        <LoadingRows rows={2} />
      ) : (
        <ul className="mt-2 divide-y divide-(--line)">
          {data.map((event) => (
            <li key={event.id} className="flex items-start gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{event.label}</p>
                <p className="text-[0.9375rem] text-(--muted-ink)">{dateTime(event.created_at)} · {event.by || t("byCustomer")}</p>
                {event.text && <p className="whitespace-pre-line [overflow-wrap:anywhere]">{event.text}</p>}
              </div>
              {event.kind === "note" && (event.is_mine || may("manager")) && (
                <button type="button" className="btn btn-quiet size-11 p-0!" aria-label={t("deleteNote")} onClick={() => remove(event.id)}>
                  <X aria-hidden className="size-5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form method="post" onSubmit={add} noValidate className="mt-3 flex flex-col gap-3">
        <TextArea label={t("addNote")} maxLength={2000} value={form.values.text} onChange={(text) => form.set({ text })} error={form.fields.text} />
        {form.error && <Notice tone="error">{form.error}</Notice>}
        <div><Button type="submit" variant="secondary" busy={form.busy} disabled={!form.values.text.trim()}>{t("saveNote")}</Button></div>
      </form>
    </section>
  );
};

export default OrderHistory;
