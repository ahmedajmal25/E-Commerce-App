import type { Shop } from "@/lib/types";
import Price from "./Price";

const DeliveryCost = ({ shop }: { shop: Shop }) => {
  if (!Number(shop.shipping_fee)) return "Delivery is free.";
  return (
    <>
      Delivery costs <Price amount={shop.shipping_fee} />
      {shop.free_shipping_over !== null && (
        <>, or nothing on orders of <Price amount={shop.free_shipping_over} /> or more</>
      )}
      .
    </>
  );
};

export default DeliveryCost;
