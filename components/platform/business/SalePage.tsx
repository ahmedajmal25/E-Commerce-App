"use client";

import { newId, type OrderTotal } from "@/lib/business";
import type { ManagedOrder } from "@/lib/manage-types";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useFormat } from "@/lib/platform/useFormat";
import { useNames } from "@/lib/platform/useNames";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { CheckField, SelectField, TextField } from "../ui/Field";
import Notice from "../ui/Notice";
import PageHeader from "../ui/PageHeader";
import { useToaster } from "../ui/Toaster";
import ProductPicker, { type Line } from "./ProductPicker";

const PAYMENTS = ["cash", "terminal", "transfer", "later"] as const;

const SalePage = () => {
  const t = useTranslations("business.sale");
  const tn = useTranslations("business.orders");
  const { shop } = useShop();
  const { money } = useFormat();
  const { country } = useNames();
  const { say } = useToaster();
  const router = useRouter();
  const [lines, setLines] = useState<Line[]>([]);
  const id = useRef(newId());
  const form = useForm({
    place: "shop", payment_method: "cash", handed_over: true, delivery: "pickup", full_name: "", email: "", phone: "",
    address: "", postal_code: "", city: "", country: shop.country, discount_code: "", note: "",
  });
  const { values, set, fields } = form;
  const send = !values.handed_over && values.delivery === "send";
  const items = lines.filter(({ value }) => Number(value) > 0).map(({ product, value }) => ({ product: product.id, quantity: Number(value) }));
  const body = () => {
    // The extra "delivery" choice only decides "pickup"; the API ignores it.
    return { ...values, pickup: !send, items };
  };

  // What it comes to, from the same sums the order will be made with.
  const [total, setTotal] = useState<OrderTotal>();
  const [problem, setProblem] = useState("");
  const priced = JSON.stringify([items, send, values.country, values.discount_code, values.handed_over]);
  useEffect(() => {
    if (!items.length) {
      setTotal(undefined);
      setProblem("");
      return;
    }
    let current = true;
    const timer = setTimeout(() => {
      // A name and address don't change the price much, so stand-ins do until they're typed.
      const stand = { full_name: "-", address: "-", city: "-", postal_code: "-" };
      request<OrderTotal>("manage/orders/by-hand/total", "POST", { ...body(), email: "", payment_method: "cash", ...(send && stand) })
        .then((next) => current && (setTotal(next), setProblem("")))
        .catch((error) => current && (setTotal(undefined), setProblem(Object.values(error.fields ?? {}).join(" ") || error.message)));
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // `priced` stands for everything that changes the price.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priced]);

  const save = form.submit(async () => {
    const order = await request<ManagedOrder>("manage/orders/by-hand", "POST", { ...body(), request_id: id.current, expected_total: total?.total });
    say(t("saved"));
    router.push(`/dashboard/orders/${order.number}`);
  });

  const field = (name: "full_name" | "email" | "phone" | "address" | "postal_code" | "city" | "discount_code" | "note", label: string, optional?: boolean) => (
    <TextField label={label} optional={optional} autoComplete="off" value={values[name]} onChange={(value) => set({ [name]: value })} error={fields[name]} />
  );

  return (
    <div className="max-w-2xl">
      <PageHeader title={t("title")} back={{ href: "/dashboard/orders", label: tn("title") }} />
      <form method="post" onSubmit={save} noValidate className="flex flex-col gap-5">
        <section className="panel flex flex-col gap-3 p-5">
          <h2 className="display text-3xl">{t("products")}</h2>
          <ProductPicker lines={lines} onChange={setLines} initial="1" showPrice />
        </section>
        <section className="panel flex flex-col gap-4 p-5">
          <SelectField label={t("place")} value={values.place} onChange={(place) => set({ place, handed_over: place === "shop" })}>
            <option value="shop">{t("place_shop")}</option>
            <option value="phone">{t("place_phone")}</option>
          </SelectField>
          <SelectField label={t("payment")} value={values.payment_method} onChange={(payment_method) => set({ payment_method })}>
            {PAYMENTS.map((value) => <option key={value} value={value}>{t(`pay_${value}`)}</option>)}
          </SelectField>
          <CheckField label={t("handedOver")} checked={values.handed_over} onChange={(handed_over) => set({ handed_over })} />
          {!values.handed_over && (
            <SelectField label={t("how")} value={values.delivery} onChange={(delivery) => set({ delivery })}>
              <option value="pickup">{t("collect")}</option>
              <option value="send">{t("send")}</option>
            </SelectField>
          )}
          {field("full_name", t("name"), !send && values.payment_method !== "later")}
          {field("email", t("email"), true)}
          {field("phone", t("phone"), true)}
          {send && (
            <>
              {field("address", t("address"))}
              {field("postal_code", t("postal"))}
              {field("city", t("city"))}
              <SelectField label={t("country")} value={values.country} onChange={(next) => set({ country: next })} error={fields.country}>
                {[shop.country, ...shop.ships_abroad_to].map((code) => <option key={code} value={code}>{country(code)}</option>)}
              </SelectField>
            </>
          )}
          {field("discount_code", t("discount"), true)}
          {field("note", t("note"), true)}
        </section>
        <section className="panel flex flex-col gap-3 p-5">
          {problem && <Notice tone="error">{problem}</Notice>}
          <p className="flex items-baseline justify-between gap-4">
            <span className="text-xl font-bold">{t("total")}</span>
            <span className="display text-5xl tabular-nums">{total ? money(total.total, total.currency) : "–"}</span>
          </p>
          {total && Number(total.tax) > 0 && <p className="text-right text-(--muted-ink)">{t("includesTax", { amount: money(total.tax, total.currency) })}</p>}
          {!items.length && <p className="text-(--muted-ink)">{t("addFirst")}</p>}
          {form.error && <Notice tone="error">{form.error}{fields.items && ` ${fields.items}`}</Notice>}
          <Button type="submit" busy={form.busy} disabled={!total}>{t("save")}</Button>
        </section>
      </form>
    </div>
  );
};

export default SalePage;
