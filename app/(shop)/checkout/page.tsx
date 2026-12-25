import RequireUser from "@/components/account/RequireUser";
import CheckoutForm from "@/components/checkout/CheckoutForm";
import { getShop } from "@/lib/api";
import { getLocale } from "next-intl/server";

export const metadata = { title: "Checkout" };

const CheckoutPage = async () => {
  const shop = await getShop();
  if (!shop.is_open) return null; // The layout says "opening soon".
  const names = new Intl.DisplayNames(await getLocale(), { type: "region" });
  return (
    <RequireUser>
      <CheckoutForm country={shop.country} countryName={names.of(shop.country) ?? shop.country} />
    </RequireUser>
  );
};

export default CheckoutPage;
