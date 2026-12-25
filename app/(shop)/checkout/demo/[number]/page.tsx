import DemoPayment from "@/components/checkout/DemoPayment";

export const metadata = { title: "Demo payment" };

const DemoPaymentPage = async ({ params }: { params: Promise<{ number: string }> }) => (
  <DemoPayment number={(await params).number} />
);

export default DemoPaymentPage;
