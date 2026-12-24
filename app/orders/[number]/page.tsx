import RequireUser from "@/components/account/RequireUser";
import OrderDetails from "@/components/order/OrderDetails";

export const metadata = { title: "Your order" };

const OrderPage = async ({ params }: { params: Promise<{ number: string }> }) => (
  <RequireUser>
    <OrderDetails number={(await params).number} />
  </RequireUser>
);

export default OrderPage;
