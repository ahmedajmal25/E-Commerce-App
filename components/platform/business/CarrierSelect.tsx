import { useTranslations } from "next-intl";
import { useShop } from "../ShopContext";
import { SelectField } from "../ui/Field";

const CarrierSelect = ({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) => {
  const t = useTranslations("business.orders");
  const { platform } = useShop();
  return (
    <SelectField label={label} value={value} onChange={onChange}>
      <option value="">{t("noCarrier")}</option>
      {platform.carriers.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
      <option value="other">{t("otherCarrier")}</option>
    </SelectField>
  );
};

export default CarrierSelect;
