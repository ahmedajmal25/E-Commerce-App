import OrderPage from "@/components/order/OrderPage";

export const metadata = { title: "Your order", robots: { index: false } };

const Page = async ({ params }: { params: Promise<{ number: string }> }) => (
  <OrderPage number={(await params).number} />
);

export default Page;
