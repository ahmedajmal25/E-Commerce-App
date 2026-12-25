import CartContents from "@/components/cart/CartContents";
import { pageTitle } from "@/components/store/pageTitle";

export const generateMetadata = pageTitle("cart");

const CartPage = () => <CartContents />;

export default CartPage;
