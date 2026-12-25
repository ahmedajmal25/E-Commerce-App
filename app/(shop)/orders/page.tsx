import FindOrder from "@/components/order/FindOrder";
import { pageTitle } from "@/components/store/pageTitle";
import { getTranslations } from "next-intl/server";

export const generateMetadata = pageTitle("findOrder");

const FindOrderPage = async () => {
  const t = await getTranslations("shop");
  return <FindOrder title={t("titles.findOrder")} text={t("order.findText")} />;
};

export default FindOrderPage;
