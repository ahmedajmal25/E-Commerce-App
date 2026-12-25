import { buttonStyles } from "@/components/form/buttonStyles";
import type { Order } from "@/lib/types";
import { useTranslations } from "next-intl";

const isWebAddress = (url: string) => /^https?:\/\//i.test(url);

const Tracking = ({ order }: { order: Order }) => {
  const t = useTranslations("shop");
  const { pickup, carrier_name, tracking_number, tracking_url } = order;
  const link = isWebAddress(tracking_url) ? tracking_url : "";
  if (pickup || (!tracking_number && !link)) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{t("order.tracking")}</h2>
      {tracking_number && (
        <p>{t.rich("order.trackingNumber", { number: tracking_number, b: (chunks) => <strong className="break-all">{chunks}</strong> })}</p>
      )}
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer" className={buttonStyles({ look: "plain" })}>
          {carrier_name ? t("order.trackWith", { carrier: carrier_name }) : t("order.track")}
          <span className="sr-only"> {t("common.newTab")}</span>
        </a>
      )}
    </section>
  );
};

export default Tracking;
