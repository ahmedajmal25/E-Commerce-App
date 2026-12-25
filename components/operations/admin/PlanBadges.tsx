import { useTranslations } from "next-intl";
import Badge from "../../platform/ui/Badge";
import type { ShopRow } from "../types";

/** What a shop pays and whether visitors can open it. */
const PlanBadges = ({ shop }: { shop: ShopRow }) => {
  const t = useTranslations("operations.shops");
  const plan = shop.plan === "trialing" && !shop.plan_is_current ? "trial_ended" : shop.plan;
  return (
    <span className="flex flex-wrap gap-1">
      {shop.is_suspended ? (
        <Badge tone="bad">{t("suspended")}</Badge>
      ) : (
        <Badge tone={shop.is_published ? "good" : "plain"}>{t(shop.is_published ? "published" : "unpublished")}</Badge>
      )}
      <Badge tone={shop.plan_is_current && shop.plan !== "past_due" ? "plain" : "bad"}>{t(`plans.${plan}`)}</Badge>
    </span>
  );
};

export default PlanBadges;
