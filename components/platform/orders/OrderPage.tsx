"use client";

import type { ManagedOrder } from "@/lib/manage-types";
import { useFormat } from "@/lib/platform/useFormat";
import { useNames } from "@/lib/platform/useNames";
import { useTranslations } from "next-intl";
import { request } from "@/lib/platform/request";
import { useLoad } from "@/lib/platform/useLoad";
import { Printer } from "lucide-react";
import { useState } from "react";
import OrderHistory from "../business/OrderHistory";
import ReceivePayment from "../business/ReceivePayment";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { ConfirmDialog } from "../ui/Dialog";
import PageHeader from "../ui/PageHeader";
import { LoadFailed, LoadingRows } from "../ui/States";
import Thumb from "../ui/Thumb";
import { useToaster } from "../ui/Toaster";
import AfterSalesPanel from "./AfterSalesPanel";
import PackingSlip from "./PackingSlip";
import ShipDialog from "./ShipDialog";
import { isToShip, OrderBadge, usePaymentSummary } from "./status";

const OrderPage = ({ number }: { number: string }) => {
  const t = useTranslations("platform.orders");
  const { money, dateTime } = useFormat();
  const { country } = useNames();
  const paymentSummary = usePaymentSummary();
  const BACK = { href: "/dashboard/orders", label: t("title") };
  const path = `manage/orders/${encodeURIComponent(number)}`;
  const { data: order, setData, error, reload } = useLoad<ManagedOrder>(path);
  const { say } = useToaster();
  const { may } = useShop();
  const [dialog, setDialog] = useState<"ship" | "deliver" | "cancel" | null>(null);
  const close = () => setDialog(null);
  // Returns and refunds add to the history without always changing the order.
  const [changes, setChanges] = useState(0);

  if (!order) {
    return (
      <>
        <PageHeader title={t("order")} back={BACK} />
        {error ? <LoadFailed error={error} onRetry={reload} /> : <div className="panel"><LoadingRows /></div>}
      </>
    );
  }

  const act = async (action: string, message: string) => {
    setData(await request<ManagedOrder>(`${path}/${action}`, "POST"));
    say(message);
  };
  const amount = (value: string) => money(value, order.currency);

  return (
    <>
      <div className="no-print">
        <PageHeader title={order.number} back={BACK}>
          {isToShip(order) && <Button onClick={() => setDialog("ship")}>{order.pickup ? t("readyToCollect") : t("markShipped")}</Button>}
          {order.status === "shipped" && <Button onClick={() => setDialog("deliver")}>{order.pickup ? t("collected") : t("markDelivered")}</Button>}
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer aria-hidden className="size-5" /> {t("printSlip")}
          </Button>
          {isToShip(order) && (may("manager") || !order.paid_at) && <Button variant="quiet" className="text-(--tomato)" onClick={() => setDialog("cancel")}>{t("cancel")}</Button>}
        </PageHeader>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <section className="panel p-5">
            <h2 className="sr-only">{t("ordered")}</h2>
            <ul className="divide-y divide-(--line)">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-3 first:pt-0">
                  <Thumb src={item.image} className="size-14" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold [overflow-wrap:anywhere]">{item.name}</p>
                    <p className="text-(--muted-ink)">{t("quantityAt", { quantity: item.quantity, price: amount(item.price) })}</p>
                  </div>
                  <p className="tabular-nums">{amount(item.subtotal)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-2 border-t border-(--line) pt-4">
              <Line label={t("products")}>{amount(order.subtotal)}</Line>
              {Number(order.discount) > 0 && (
                <Line label={`${t("discount")} ${order.discount_code ?? ""}`}>
                  −{amount(order.discount)}
                </Line>
              )}
              <Line label={t("shipping")}>{Number(order.shipping) > 0 ? amount(order.shipping) : t("free")}</Line>
              <Line label={order.tax_included ? t("taxIncluded") : t("tax")}>{amount(order.tax)}</Line>
              <Line label={t("total")} strong>{amount(order.total)}</Line>
            </dl>
          </section>

          <div className="flex flex-col gap-5">
            <section className="panel p-5">
              <h2 className="sr-only">{t("status")}</h2>
              <OrderBadge order={order} />
              <p className="mt-2 font-semibold">{paymentSummary(order)}</p>
              {order.payment_method === "later" && !order.paid_at && order.status !== "cancelled" && (
                <ReceivePayment path={path} onPaid={setData} />
              )}
              <p className="mt-2 text-(--muted-ink)">{t("orderedOn", { date: dateTime(order.created_at) })}</p>
              {order.shipped_at && <p className="text-(--muted-ink)">{t(order.pickup ? "readyOn" : "shippedOn", { date: dateTime(order.shipped_at) })}</p>}
              {(order.tracking_number || order.tracking_url) && (
                <p className="mt-2 [overflow-wrap:anywhere]">
                  {order.carrier_name} {t("tracking")}{" "}
                  {/^https?:/.test(order.tracking_url) ? (
                    <a href={order.tracking_url} target="_blank" rel="noreferrer" className="link">
                      {order.tracking_number || t("follow")}
                    </a>
                  ) : (
                    order.tracking_number
                  )}
                </p>
              )}
            </section>
            {/* Someone who paid and left in the shop may have told us nothing. */}
            {(order.full_name || order.email || order.phone) && (
              <section className="panel p-5">
                <h2 className="text-lg font-bold">{order.pickup ? t("collects") : t("sendTo")}</h2>
                <address className="mt-1 whitespace-pre-line not-italic [overflow-wrap:anywhere]">
                  {order.full_name}<br />
                  {order.pickup ? (
                    order.pickup_address
                  ) : (
                    <>
                      {order.address}<br />
                      {order.postal_code} {order.city}<br />
                      {country(order.country)}
                    </>
                  )}
                </address>
                {order.email && (
                  <p className="mt-3">
                    <a href={`mailto:${order.email}`} className="link [overflow-wrap:anywhere]">{order.email}</a>
                  </p>
                )}
                {order.phone && <p><a href={`tel:${order.phone.replace(/[^+\d]/g, "")}`} className="link">{order.phone}</a></p>}
              </section>
            )}
            {order.note && (
              <section className="panel bg-(--lemon-soft)! p-5">
                <h2 className="text-lg font-bold">{t("note")}</h2>
                <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{order.note}</p>
              </section>
            )}
          </div>
        </div>
        <AfterSalesPanel key={`${order.status} ${order.paid_at}`} number={order.number} currency={order.currency} onChange={async () => {
            setChanges((count) => count + 1);
            await reload();
          }}
        />
        <OrderHistory key={`${order.status} ${order.paid_at} ${order.refunded_at} ${changes}`} number={order.number} />
      </div>

      <PackingSlip order={order} />

      <ConfirmDialog
        open={dialog === "ship" && order.pickup}
        onClose={close}
        title={t("readyTitle")}
        description={t("readyText", { customer: order.full_name })}
        confirmLabel={t("readyToCollect")}
        cancelLabel={t("notYet")}
        onConfirm={() => act("ship", t("markedReady"))}
      />
      <ShipDialog
        open={dialog === "ship" && !order.pickup}
        onClose={close}
        path={`${path}/ship`}
        customer={order.full_name}
        onShipped={(shipped) => {
          setData(shipped);
          say(t("markedShipped"));
          close();
        }}
      />
      <ConfirmDialog
        open={dialog === "deliver"}
        onClose={close}
        title={order.pickup ? t("collectedTitle") : t("deliveredTitle")}
        description={
          order.payment_method === "delivery"
            ? t("alsoPaid", { customer: order.full_name, amount: amount(order.total) })
            : t(order.pickup ? "afterCollect" : "afterDeliver", { customer: order.full_name })
        }
        confirmLabel={order.pickup ? t("collected") : t("markDelivered")}
        cancelLabel={t("notYet")}
        onConfirm={() => act("deliver", order.pickup ? t("markedCollected") : t("markedDelivered"))}
      />
      <ConfirmDialog
        open={dialog === "cancel"}
        onClose={close}
        danger
        title={t("cancelTitle")}
        description={`${
          isRefundable(order) ? t("refundText", { customer: order.full_name, amount: amount(order.total) }) : t("noRefund")
        } ${t("cancelText", { customer: order.full_name })}`}
        confirmLabel={isRefundable(order) ? t("cancelRefund", { amount: amount(order.total) }) : t("cancel")}
        cancelLabel={t("keep")}
        onConfirm={() => act("cancel", t("cancelled"))}
      />
    </>
  );
};

function isRefundable(order: ManagedOrder) {
  return Boolean(order.paid_at) && !order.refunded_at && Number(order.total) > 0;
}

const Line = ({ label, strong, children }: { label: string; strong?: boolean; children: React.ReactNode }) => (
  <div className={`flex justify-between gap-4 py-1 ${strong ? "mt-1 text-xl font-bold" : ""}`}>
    <dt>{label}</dt>
    <dd className="tabular-nums">{children}</dd>
  </div>
);

export default OrderPage;
