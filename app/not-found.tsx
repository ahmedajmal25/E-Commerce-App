import ShopTheme from "@/components/store/ShopTheme";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { Fragment } from "react";

/** For addresses without a shop. Shops that exist use app/(shop)/not-found.tsx. */
export default async function NotFound() {
  const incoming = await headers();
  const isShopAddress = Boolean(incoming.get("x-shop"));
  // The platform has its own messages, so this page only has the shop’s ones on shop addresses.
  const t = isShopAddress ? await getTranslations("shop.states") : null;
  return (
    <main className="shop grid min-h-dvh place-items-center bg-tile px-5 py-16 text-ink">
      <ShopTheme />
      <title>{t ? t("noShopTitle") : "Not found"}</title>
      <div className="flex w-full max-w-3xl flex-col items-center text-center">
        {t && <AddressPlate address={incoming.get("host") ?? ""} />}
        <h1 className="sign mt-12 text-4xl sm:text-6xl">
          {t ? t("noShopTitle") : "We couldn’t find that page"}
        </h1>
        {t ? (
          <p className="mt-5 max-w-[34rem] text-lg text-balance">
            {t("noShopText")}
          </p>
        ) : (
          // A plain link, because the platform and the shops are separate apps to the router.
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a href="/" className="link mt-5 text-lg">Go to the home page</a>
        )}
      </div>
    </main>
  );
}

/** An enamel sign screwed to the wall, like a house number. */
const AddressPlate = ({ address }: { address: string }) => (
  <p className="relative max-w-full rounded-[10px] bg-ink p-2">
    <span className="sign block rounded-[5px] border-2 border-white px-10 py-7 text-2xl wrap-anywhere text-white sm:px-16 sm:py-10 sm:text-5xl">
      {address.split(/(?=[.:])/).map((part) => <Fragment key={part}><wbr />{part}</Fragment>)}
    </span>
    <span aria-hidden className="absolute top-1/2 left-5 size-3 -translate-y-1/2 rounded-full bg-white/60" />
    <span aria-hidden className="absolute top-1/2 right-5 size-3 -translate-y-1/2 rounded-full bg-white/60" />
  </p>
);
