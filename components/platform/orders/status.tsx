import type { ManagedOrder } from "@/lib/manage-types";
import { formatDate, money } from "@/lib/platform/format";
import Badge from "../ui/Badge";

export function isToShip(order: ManagedOrder) {
  return order.status === "paid" || order.status === "confirmed";
}

/** The owner's view of a status: what's left to do comes first. */
export const OrderBadge = ({ order }: { order: ManagedOrder }) => {
  if (isToShip(order)) return <Badge tone="todo">To ship</Badge>;
  const tone = { delivered: "good", cancelled: "bad" }[order.status as string] as "good" | "bad" | undefined;
  return <Badge tone={tone}>{order.status_label}</Badge>;
};

export function paymentSummary(order: ManagedOrder) {
  if (order.refunded_at) return `Refunded on ${formatDate(order.refunded_at)}`;
  if (order.payment_method === "card") return order.paid_at ? "Paid by card" : "Not paid";
  if (order.paid_at) return "Paid on delivery";
  if (order.status === "cancelled") return "Nothing was paid";
  return `Collect ${money(order.total, order.currency)} on delivery`;
}
