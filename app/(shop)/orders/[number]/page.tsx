import OrderPage from "@/components/order/OrderPage";
import { pageTitle } from "@/components/store/pageTitle";

export const generateMetadata = pageTitle("order", { robots: { index: false } });

const Page = async ({ params }: { params: Promise<{ number: string }> }) => (
  <OrderPage number={(await params).number} />
);

export default Page;
