"use client";

import type { ManagedOrder } from "@/lib/manage-types";
import { formatDateTime, money } from "@/lib/platform/format";
import { request } from "@/lib/platform/request";
import { useLoad } from "@/lib/platform/useLoad";
import { Printer } from "lucide-react";
import { useState } from "react";
import Button from "../ui/Button";
import { ConfirmDialog } from "../ui/Dialog";
import PageHeader from "../ui/PageHeader";
import { LoadFailed, LoadingRows } from "../ui/States";
import Thumb from "../ui/Thumb";
import { useToaster } from "../ui/Toaster";
import PackingSlip from "./PackingSlip";
import ShipDialog from "./ShipDialog";
import { isToShip, OrderBadge, paymentSummary } from "./status";

const BACK = { href: "/dashboard/orders", label: "Orders" };

const OrderPage = ({ number }: { number: string }) => {
  const path = `manage/orders/${encodeURIComponent(number)}`;
  const { data: order, setData, error, reload } = useLoad<ManagedOrder>(path);
  const { say } = useToaster();
  const [dialog, setDialog] = useState<"ship" | "deliver" | "cancel" | null>(null);
  const close = () => setDialog(null);

  if (!order) {
    return (
      <>
        <PageHeader title="Order" back={BACK} />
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
          {isToShip(order) && <Button onClick={() => setDialog("ship")}>Mark as shipped</Button>}
          {order.status === "shipped" && <Button onClick={() => setDialog("deliver")}>Mark as delivered</Button>}
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer aria-hidden className="size-5" /> Print packing slip
          </Button>
          {isToShip(order) && <Button variant="quiet" className="text-(--tomato)" onClick={() => setDialog("cancel")}>Cancel order</Button>}
        </PageHeader>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <section className="panel p-5">
            <h2 className="sr-only">What was ordered</h2>
            <ul className="divide-y divide-(--line)">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-3 first:pt-0">
                  <Thumb src={item.image} className="size-14" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold [overflow-wrap:anywhere]">{item.name}</p>
                    <p className="text-(--muted-ink)">{item.quantity} at {amount(item.price)}</p>
                  </div>
                  <p className="tabular-nums">{amount(item.subtotal)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-2 border-t border-(--line) pt-4">
              <Line label="Products">{amount(order.subtotal)}</Line>
              {Number(order.discount) > 0 && (
                <Line label={order.discount_code ? `Discount ${order.discount_code}` : "Discount"}>
                  −{amount(order.discount)}
                </Line>
              )}
              <Line label="Shipping">{Number(order.shipping) > 0 ? amount(order.shipping) : "Free"}</Line>
              <Line label={order.tax_included ? "Tax, already in the total" : "Tax"}>{amount(order.tax)}</Line>
              <Line label="Total" strong>{amount(order.total)}</Line>
            </dl>
          </section>

          <div className="flex flex-col gap-5">
            <section className="panel p-5">
              <h2 className="sr-only">Status</h2>
              <OrderBadge order={order} />
              <p className="mt-2 font-semibold">{paymentSummary(order)}</p>
              <p className="mt-2 text-(--muted-ink)">Ordered {formatDateTime(order.created_at)}</p>
              {order.shipped_at && <p className="text-(--muted-ink)">Shipped {formatDateTime(order.shipped_at)}</p>}
              {(order.tracking_number || order.tracking_url) && (
                <p className="mt-2 [overflow-wrap:anywhere]">
                  Tracking:{" "}
                  {/^https?:/.test(order.tracking_url) ? (
                    <a href={order.tracking_url} target="_blank" rel="noreferrer" className="link">
                      {order.tracking_number || "follow the parcel"}
                    </a>
                  ) : (
                    order.tracking_number
                  )}
                </p>
              )}
            </section>
            <section className="panel p-5">
              <h2 className="text-lg font-bold">Send to</h2>
              <address className="mt-1 not-italic [overflow-wrap:anywhere]">
                {order.full_name}<br />
                {order.address}<br />
                {order.postal_code} {order.city}<br />
                {order.country}
              </address>
              <p className="mt-3">
                <a href={`mailto:${order.email}`} className="link [overflow-wrap:anywhere]">{order.email}</a>
              </p>
            </section>
            {order.note && (
              <section className="panel bg-(--lemon-soft)! p-5">
                <h2 className="text-lg font-bold">Note from the customer</h2>
                <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{order.note}</p>
              </section>
            )}
          </div>
        </div>
      </div>

      <PackingSlip order={order} />

      <ShipDialog
        open={dialog === "ship"}
        onClose={close}
        path={`${path}/ship`}
        customer={order.full_name}
        onShipped={(shipped) => {
          setData(shipped);
          say("Marked as shipped");
          close();
        }}
      />
      <ConfirmDialog
        open={dialog === "deliver"}
        onClose={close}
        title="Mark as delivered?"
        description={
          order.payment_method === "delivery"
            ? `This also records that ${order.full_name} paid ${amount(order.total)} at the door.`
            : `Do this once ${order.full_name} has the parcel.`
        }
        confirmLabel="Mark as delivered"
        cancelLabel="Not yet"
        onConfirm={() => act("deliver", "Marked as delivered")}
      />
      <ConfirmDialog
        open={dialog === "cancel"}
        onClose={close}
        danger
        title="Cancel this order?"
        description={cancelText(order)}
        confirmLabel={isRefundable(order) ? `Cancel and refund ${amount(order.total)}` : "Cancel order"}
        cancelLabel="Keep the order"
        onConfirm={() => act("cancel", "Order cancelled")}
      />
    </>
  );
};

function isRefundable(order: ManagedOrder) {
  return Boolean(order.paid_at) && !order.refunded_at && Number(order.total) > 0;
}

function cancelText(order: ManagedOrder) {
  const refund = isRefundable(order)
    ? `${money(order.total, order.currency)} goes back to ${order.full_name}'s card.`
    : "Nothing needs refunding.";
  return `${refund} The items go back into stock and ${order.full_name} gets an email. This can't be undone.`;
}

const Line = ({ label, strong, children }: { label: string; strong?: boolean; children: React.ReactNode }) => (
  <div className={`flex justify-between gap-4 py-1 ${strong ? "mt-1 text-xl font-bold" : ""}`}>
    <dt>{label}</dt>
    <dd className="tabular-nums">{children}</dd>
  </div>
);

export default OrderPage;
