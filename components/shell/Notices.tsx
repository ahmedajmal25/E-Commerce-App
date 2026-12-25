import type { Shop } from "@/lib/types";
import { useTranslations } from "next-intl";

/** Above the header: what the shop announces, and anything unusual about it. */
const Notices = ({ shop }: { shop: Shop }) => {
  const t = useTranslations("shop.shell");
  return (
    <>
      {!shop.is_published ? (
        <p className="bg-ink px-4 py-2 text-center text-white">
          {t("preview")}
        </p>
      ) : (
        !shop.payment_methods.length && (
          <p className="bg-ink px-4 py-2 text-center text-white">
            {t("lookAround", { shop: shop.name })}
          </p>
        )
      )}
      {shop.announcement && (
        <p className="border-b border-line bg-wash px-4 py-2 text-center">{shop.announcement}</p>
      )}
    </>
  );
};

export default Notices;
