import DemoPayment from "@/components/checkout/DemoPayment";
import { pageTitle } from "@/components/store/pageTitle";

export const generateMetadata = pageTitle("demoPayment");

const DemoPaymentPage = async ({ params }: { params: Promise<{ number: string }> }) => (
  <DemoPayment number={(await params).number} />
);

export default DemoPaymentPage;
