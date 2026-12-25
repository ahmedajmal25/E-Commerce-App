"use client";

import type { CustomerDetail } from "@/lib/business";
import { download, request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useFormat } from "@/lib/platform/useFormat";
import { useLoad } from "@/lib/platform/useLoad";
import { useUnsavedWarning } from "@/lib/platform/useUnsavedWarning";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { ConfirmDialog } from "../ui/Dialog";
import { TextArea } from "../ui/Field";
import Notice from "../ui/Notice";
import PageHeader from "../ui/PageHeader";
import { LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";

const CustomerPage = ({ id }: { id: string }) => {
  const t = useTranslations("business.customers");
  const { data, error, reload } = useLoad<CustomerDetail>(`manage/customers/${id}`);
  const back = { href: "/dashboard/customers", label: t("title") };
  if (!data) {
    return (
      <>
        <PageHeader title={t("customer")} back={back} />
        {error ? <LoadFailed error={error} onRetry={reload} /> : <div className="panel"><LoadingRows /></div>}
      </>
    );
  }
  return <Loaded customer={data} />;
};

const Loaded = ({ customer }: { customer: CustomerDetail }) => {
  const t = useTranslations("business.customers");
  const { shop, may } = useShop();
  const { money, date } = useFormat();
  const { say, sayError } = useToaster();
  const router = useRouter();
  const [erasing, setErasing] = useState(false);
  const form = useForm({ note: customer.note });
  useUnsavedWarning(form.dirty);
  const path = `manage/customers/${customer.id}`;

  const save = form.submit(async () => {
    const saved = await request<CustomerDetail>(path, "PATCH", { note: form.values.note });
    form.reset({ note: saved.note });
    say(t("noteSaved"));
  });

  return (
    <div className="max-w-3xl">
      <PageHeader title={customer.name || customer.email} back={{ href: "/dashboard/customers", label: t("title") }} />
      <section className="panel mb-5 p-5">
        <p><a href={`mailto:${customer.email}`} className="link [overflow-wrap:anywhere]">{customer.email}</a></p>
        <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-3">
          <div><dt className="text-(--muted-ink)">{t("orders")}</dt><dd className="text-2xl font-bold">{customer.orders}</dd></div>
          {customer.total_spent !== null && (
            <div><dt className="text-(--muted-ink)">{t("spent")}</dt><dd className="text-2xl font-bold">{money(customer.total_spent, shop.currency)}</dd></div>
          )}
          <div><dt className="text-(--muted-ink)">{t("lastOrder")}</dt><dd className="text-2xl font-bold">{date(customer.last_order)}</dd></div>
        </dl>
      </section>

      <form method="post" onSubmit={save} className="panel mb-5 flex flex-col gap-3 p-5">
        <TextArea label={t("note")} hint={t("noteHint")} maxLength={5000} value={form.values.note} onChange={(note) => form.set({ note })} error={form.fields.note} />
        {form.error && <Notice tone="error">{form.error}</Notice>}
        <div><Button type="submit" variant="secondary" busy={form.busy}>{t("saveNote")}</Button></div>
      </form>

      <section className="panel mb-5 p-5">
        <h2 className="display text-3xl">{t("orders")}</h2>
        <ul className="mt-2 divide-y divide-(--line)">
          {customer.order_list.map((order) => (
            <li key={order.number} className="flex flex-wrap items-center justify-between gap-x-4 py-2.5">
              <Link href={`/dashboard/orders/${order.number}`} className="link">{order.number}</Link>
              <span className="text-(--muted-ink)">{date(order.created_at)} · {order.status_label}</span>
              <span className="tabular-nums">{money(order.total, order.currency)}</span>
            </li>
          ))}
        </ul>
      </section>

      {may("manager") && (
        <section className="panel p-5">
          <h2 className="text-lg font-bold">{t("privacy")}</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => download(`${path}/export`).catch(sayError)}>{t("download")}</Button>
            <Button variant="quiet" className="text-(--tomato)" onClick={() => setErasing(true)}>{t("erase")}</Button>
          </div>
        </section>
      )}
      <ConfirmDialog
        open={erasing}
        onClose={() => setErasing(false)}
        danger
        title={t("eraseTitle")}
        description={t("eraseText")}
        confirmLabel={t("erase")}
        onConfirm={async () => {
          await request(`${path}/erase`, "POST");
          say(t("erased"));
          router.push("/dashboard/customers");
        }}
      />
    </div>
  );
};

export default CustomerPage;
