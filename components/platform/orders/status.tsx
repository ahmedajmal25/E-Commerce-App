import type { ManagedOrder } from "@/lib/manage-types";
import { useFormat } from "@/lib/platform/useFormat";
import { useTranslations } from "next-intl";
import Badge from "../ui/Badge";

export function isToShip(order: ManagedOrder) {
  return order.status === "paid" || order.status === "confirmed";
}

/** The owner's view of a status: what's left to do comes first. */
export const OrderBadge = ({ order }: { order: ManagedOrder }) => {
  const t = useTranslations("platform.orders");
  if (isToShip(order)) return <Badge tone="todo">{order.pickup ? t("toPrepare") : t("toShip")}</Badge>;
  if (order.pickup && order.status === "shipped") return <Badge>{t("readyToCollect")}</Badge>;
  if (order.pickup && order.status === "delivered") return <Badge tone="good">{t("collected")}</Badge>;
  const tone = { delivered: "good", cancelled: "bad" }[order.status as string] as "good" | "bad" | undefined;
  return <Badge tone={tone}>{order.status_label}</Badge>;
};

export function usePaymentSummary() {
  const t = useTranslations("platform.orders");
  const { date, money } = useFormat();
  return (order: ManagedOrder) => {
    if (order.refunded_at) return t("refundedOn", { date: date(order.refunded_at) });
    // Sales entered by hand say how they were paid.
    if (order.payment_method !== "card" && order.payment_method !== "delivery") {
      return order.paid_at || order.status === "cancelled" ? order.payment_label : `${order.payment_label} · ${t("notPaid")}`;
    }
    if (order.payment_method === "card") return order.paid_at ? t("paidByCard") : t("notPaid");
    if (order.paid_at) return order.pickup ? t("paidOnCollection") : t("paidOnDelivery");
    if (order.status === "cancelled") return t("nothingPaid");
    const amount = money(order.total, order.currency);
    return order.pickup ? t("collectOnPickup", { amount }) : t("collectOnDelivery", { amount });
  };
}
