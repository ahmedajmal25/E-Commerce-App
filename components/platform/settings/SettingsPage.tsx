import PageHeader from "../ui/PageHeader";
import {
  DetailsSection,
  LookSection,
  MessagesSection,
  PayOnDeliverySection,
  ShippingSection,
  TaxSection,
} from "./sections";

const SettingsPage = () => (
  <div className="max-w-3xl">
    <PageHeader title="Settings" />
    <div className="flex flex-col gap-5">
      <DetailsSection />
      <LookSection />
      <MessagesSection />
      <TaxSection />
      <ShippingSection />
      <PayOnDeliverySection />
    </div>
  </div>
);

export default SettingsPage;
