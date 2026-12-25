import DateText from "@/components/store/DateText";
import type { Order } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

const OrderTimeline = ({ order }: { order: Order }) => {
  const t = useTranslations("shop.order");
  const { status, pickup } = order;
  const onDelivery = order.payment_method === "delivery";
  const steps = [
    { name: t("stepPlaced"), done: true, date: order.created_at },
    ...(onDelivery ? [] : [{ name: t("stepPaid"), done: true, date: order.paid_at }]),
    { name: pickup ? t("stepReady") : t("stepShipped"), done: status === "shipped" || status === "delivered", date: order.shipped_at },
    {
      name: pickup
        ? onDelivery ? t("stepCollectedPaid") : t("stepCollected")
        : onDelivery ? t("stepDeliveredPaid") : t("stepDelivered"),
      done: status === "delivered",
      date: onDelivery ? order.paid_at : null,
    },
  ];
  return (
    <section>
      <h2 className="mb-4 text-xl font-semibold">{t("progress")}</h2>
      <ol>
        {steps.map(({ name, done, date }, index) => (
          <li key={name} className="relative flex gap-4 pb-6 last:pb-0">
            {index < steps.length - 1 && (
              <span
                aria-hidden
                className={cn("absolute top-7 bottom-0 left-[0.8125rem] w-0.5", steps[index + 1].done ? "bg-brand-edge" : "bg-line")}
              />
            )}
            <span
              aria-hidden
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full border-2",
                done ? "border-brand-edge bg-brand text-on-brand" : "border-edge"
              )}
            >
              {done && <Check className="size-4 stroke-3" />}
            </span>
            <div>
              <p className={done ? "font-medium" : "text-ink-soft"}>
                {name}
                {!done && <span className="sr-only">{t("notYet")}</span>}
              </p>
              {done && date && <p className="text-sm text-ink-soft"><DateText date={date} /></p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};

export default OrderTimeline;
