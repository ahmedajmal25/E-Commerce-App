import { buttonStyles } from "@/components/form/buttonStyles";
import type { Order } from "@/lib/types";

const isWebAddress = (url: string) => /^https?:\/\//i.test(url);

const Tracking = ({ order }: { order: Order }) => {
  const { tracking_number, tracking_url } = order;
  const link = isWebAddress(tracking_url) ? tracking_url : "";
  if (!tracking_number && !link) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Tracking</h2>
      {tracking_number && <p>Tracking number <strong className="break-all">{tracking_number}</strong></p>}
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer" className={buttonStyles({ look: "plain" })}>
          Track your parcel
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
    </section>
  );
};

export default Tracking;
