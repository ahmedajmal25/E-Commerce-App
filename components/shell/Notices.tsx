import type { Shop } from "@/lib/types";
import { useTranslations } from "next-intl";

/** Above the header: what the shop announces, and anything unusual about it. */
const Notices = ({ shop }: { shop: Shop }) => {
  const t = useTranslations("shop.shell");
  return (
    <>
      {!shop.is_published ? (
        <p className="bg-ink px-4 py-2 text-center text-[0.9375rem] text-white">
          {t("preview")}
        </p>
      ) : (
        !shop.payment_methods.length && (
          <p className="bg-ink px-4 py-2 text-center text-[0.9375rem] text-white">
            {t("lookAround", { shop: shop.name })}
          </p>
        )
      )}
      {shop.announcement && (
        <p className="bg-brand-soft px-4 py-2 text-center text-[0.9375rem] font-medium wrap-anywhere">{shop.announcement}</p>
      )}
    </>
  );
};

export default Notices;
