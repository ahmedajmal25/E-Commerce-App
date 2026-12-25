import OrderList from "@/components/order/OrderList";
import { pageTitle } from "@/components/store/pageTitle";

export const generateMetadata = pageTitle("orders");

const OrdersPage = () => <OrderList />;

export default OrdersPage;
