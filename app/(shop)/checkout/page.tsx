import RequireUser from "@/components/account/RequireUser";
import CheckoutForm from "@/components/checkout/CheckoutForm";

export const metadata = { title: "Checkout" };

const CheckoutPage = () => (
  <RequireUser>
    <CheckoutForm />
  </RequireUser>
);

export default CheckoutPage;
