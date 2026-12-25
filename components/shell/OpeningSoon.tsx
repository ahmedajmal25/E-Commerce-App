import ShopTheme from "@/components/store/ShopTheme";
import type { ClosedShop } from "@/lib/types";
import { useTranslations } from "next-intl";
import ShopName from "./ShopName";

/** The shopfront before its first day: the name is up, and the shutter is still down. */
const OpeningSoon = ({ shop }: { shop: ClosedShop }) => {
  const t = useTranslations("shop.shell");
  return (
    <main className="shop flex min-h-dvh flex-col text-ink">
      <ShopTheme accent={shop.accent} theme={shop.theme} />
      <div className="grid min-h-[24vh] place-items-center border-b-[10px] border-ink bg-white px-5 py-8 text-center">
        {shop.logo ? (
          <ShopName name={shop.name} logo={shop.logo} large />
        ) : (
          <p className="sign text-[clamp(2.25rem,8vw,6rem)]">{shop.name}</p>
        )}
      </div>
      <div className="shutter flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-lg -rotate-2 border-2 border-ink bg-white px-6 py-10 text-center sm:px-10 sm:py-14">
          <h1 className="sign text-4xl sm:text-6xl">{t(shop.is_suspended ? "closed" : "openingSoon")}</h1>
          <p className="mx-auto mt-5 max-w-sm text-lg text-balance">
            {t(shop.is_suspended ? "closedText" : "openingSoonText")}
          </p>
        </div>
      </div>
      <div className="h-6 bg-ink" />
    </main>
  );
};

export default OpeningSoon;
