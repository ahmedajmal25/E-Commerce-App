import ShopTheme from "@/components/store/ShopTheme";
import StoreProvider from "@/components/store/StoreProvider";
import type { ClosedShop, Shop } from "@/lib/types";
import { useTranslations } from "next-intl";
import Link from "next/link";
import LanguagePicker from "./LanguagePicker";
import LegalLinks from "./LegalLinks";

interface Props {
  closed: ClosedShop;
  shop: Shop;
  children: React.ReactNode;
}

/** Around the pages a customer keeps when a shop is closed: orders and legal texts. */
const ClosedShopFrame = ({ closed, shop, children }: Props) => {
  const t = useTranslations("shop.shell");
  return (
    <div className="shop flex min-h-dvh flex-col">
      <ShopTheme accent={shop.accent} theme={shop.theme} />
      <StoreProvider shop={shop} closed>
        <header className="border-b-8 border-brand bg-wash">
          <div className="container-shop flex flex-wrap items-center justify-between gap-3 py-4">
            <p className="sign text-2xl break-words">{shop.name}</p>
            <Link href="/orders" className="link">{t("findOrder")}</Link>
          </div>
          <p className="container-shop pb-3">{t(closed.is_suspended ? "closed" : "openingSoon")}</p>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="mt-16 bg-wash pt-6 pb-8">
          <LegalLinks guarantee={shop.eu_guarantee} />
          <div className="container-shop"><LanguagePicker /></div>
        </footer>
      </StoreProvider>
    </div>
  );
};

export default ClosedShopFrame;
