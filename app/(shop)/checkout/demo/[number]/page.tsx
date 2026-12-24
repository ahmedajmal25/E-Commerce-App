import RequireUser from "@/components/account/RequireUser";
import DemoPayment from "@/components/checkout/DemoPayment";

export const metadata = { title: "Demo payment" };

const DemoPaymentPage = async ({ params }: { params: Promise<{ number: string }> }) => (
  <RequireUser>
    <DemoPayment number={(await params).number} />
  </RequireUser>
);

export default DemoPaymentPage;
