"use client";

import { newId, type OrderTotal } from "@/lib/business";
import type { ManagedOrder } from "@/lib/manage-types";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useFormat } from "@/lib/platform/useFormat";
import { useNames } from "@/lib/platform/useNames";
import { Banknote, Clock, CreditCard, HandCoins, Landmark, Phone, ShoppingBag, Store, Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import Choices from "../ui/Choices";
import { SelectField, TextField } from "../ui/Field";
import Notice from "../ui/Notice";
import PageHeader from "../ui/PageHeader";
import { useToaster } from "../ui/Toaster";
import type { Line } from "./ProductPicker";
import SaleProducts, { SaleLines } from "./SaleProducts";

const PLACES = { shop: Store, phone: Phone };
const PAYMENTS = { cash: Banknote, terminal: CreditCard, transfer: Landmark, later: Clock };
const DELIVERIES = { handedOver: HandCoins, collect: ShoppingBag, send: Truck };

type Place = keyof typeof PLACES;
type Payment = keyof typeof PAYMENTS;
type Delivery = keyof typeof DELIVERIES;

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
  const [open, setOpen] = useState(false);
  const form = useForm({
    place: "shop" as Place, payment_method: "cash" as Payment, delivery: "handedOver" as Delivery, full_name: "", email: "", phone: "",
    address: "", postal_code: "", city: "", country: shop.country, discount_code: "", note: "",
  });
  const { values, set, fields } = form;
  const send = values.delivery === "send";
  // Someone who takes it along and pays now can stay unknown.
  const nameNeeded = send || values.payment_method === "later";
  const typed = [values.full_name, values.email, values.phone, values.discount_code, values.note].some(Boolean);
  const showDetails = open || typed || nameNeeded || values.place === "phone" || values.delivery === "collect";
  const items = lines.filter(({ value }) => Number(value) > 0).map(({ product, value }) => ({ product: product.id, quantity: Number(value) }));
  const body = () => {
    const { delivery, ...rest } = values;
    return { ...rest, handed_over: delivery === "handedOver", pickup: !send, items };
  };

  // What it comes to, from the same sums the order will be made with.
  const [total, setTotal] = useState<OrderTotal>();
  const [problem, setProblem] = useState("");
  const priced = JSON.stringify([items, send, values.country, values.discount_code, values.delivery]);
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
    <>
      <PageHeader title={t("title")} back={{ href: "/dashboard/orders", label: tn("title") }} />
      <form method="post" onSubmit={save} noValidate className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className="panel flex flex-col gap-4 p-5">
            <h2 className="display text-3xl">{t("products")}</h2>
            <SaleProducts lines={lines} onChange={setLines} />
          </section>
          <section className="panel flex flex-col gap-5 p-5">
            <Choices
              label={t("place")}
              className="grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]"
              options={(Object.keys(PLACES) as Place[]).map((value) => ({ value, label: t(`place_${value}`), icon: PLACES[value] }))}
              value={values.place}
              onChange={(place) => set({ place, delivery: place === "shop" ? "handedOver" : values.delivery === "handedOver" ? "collect" : values.delivery })}
            />
            <Choices
              label={t("how")}
              className="sm:grid-cols-3"
              options={(Object.keys(DELIVERIES) as Delivery[]).map((value) => ({ value, label: t(value), icon: DELIVERIES[value] }))}
              value={values.delivery}
              onChange={(delivery) => set({ delivery })}
            />
          </section>
          <section className="panel p-5">
            {showDetails ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <h2 className="display text-3xl sm:col-span-2">{t("customer")}</h2>
                {field("full_name", t("name"), !nameNeeded)}
                {field("phone", t("phone"), true)}
                {field("email", t("email"), true)}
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
              </div>
            ) : (
              <button type="button" className="link min-h-11 text-left" onClick={() => setOpen(true)}>{t("addDetails")}</button>
            )}
          </section>
        </div>

        <section className="panel flex min-w-0 flex-col gap-4 p-5 lg:sticky lg:top-6">
          <h2 className="sr-only">{t("title")}</h2>
          {lines.length ? <SaleLines lines={lines} onChange={setLines} /> : <p className="text-(--muted-ink)">{t("addFirst")}</p>}
          <Choices
            label={t("payment")}
            className="grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]"
            options={(Object.keys(PAYMENTS) as Payment[]).map((value) => ({ value, label: t(`pay_${value}`), icon: PAYMENTS[value] }))}
            value={values.payment_method}
            // With the name, whose error may only have been about paying later.
            onChange={(payment_method) => set({ payment_method, full_name: values.full_name })}
          />
          <div aria-live="polite" className="flex flex-col gap-1 border-t border-(--line) pt-4">
            {problem && <Notice tone="error">{problem}</Notice>}
            {total && (Number(total.discount) > 0 || Number(total.shipping) > 0) && (
              <>
                <Sum label={t("subtotal")}>{money(total.subtotal, total.currency)}</Sum>
                {Number(total.discount) > 0 && <Sum label={t("discountAmount")}>−{money(total.discount, total.currency)}</Sum>}
                {Number(total.shipping) > 0 && <Sum label={t("shipping")}>{money(total.shipping, total.currency)}</Sum>}
              </>
            )}
            <p className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="text-xl font-bold">{t("total")}</span>
              <span className="display text-5xl tabular-nums">{total ? money(total.total, total.currency) : "–"}</span>
            </p>
            {total && Number(total.tax) > 0 && <p className="text-right text-[0.9375rem] text-(--muted-ink)">{t("includesTax", { amount: money(total.tax, total.currency) })}</p>}
          </div>
          {form.error && <Notice tone="error">{form.error}{fields.items && ` ${fields.items}`}</Notice>}
          <Button type="submit" className="min-h-13 w-full text-lg" busy={form.busy} disabled={!total}>{t("save")}</Button>
        </section>
      </form>
    </>
  );
};

const Sum = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <p className="flex justify-between gap-4"><span>{label}</span><span className="tabular-nums">{children}</span></p>
);

export default SalePage;
