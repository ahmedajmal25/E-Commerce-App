import CheckoutForm from "@/components/checkout/CheckoutForm";
import { pageTitle } from "@/components/store/pageTitle";

export const generateMetadata = pageTitle("checkout");

const CheckoutPage = () => <CheckoutForm />;

export default CheckoutPage;
