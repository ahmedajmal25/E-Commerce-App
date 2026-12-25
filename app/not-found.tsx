import Message from "@/components/store/Message";
import ShopTheme from "@/components/store/ShopTheme";
import { headers } from "next/headers";

/** For addresses without a shop. Shops that exist use app/(shop)/not-found.tsx. */
export default async function NotFound() {
  const isShopAddress = Boolean((await headers()).get("x-shop"));
  return (
    <main className="shop">
      <ShopTheme />
      <title>Not found</title>
      {isShopAddress ? (
        <Message title="There's no shop at this address">
          <p className="max-w-prose text-lg">
            Check the spelling of the address. If you followed a link, the shop may have moved or closed.
          </p>
        </Message>
      ) : (
        <Message title="We couldn't find that page">
          {/* A plain link, because the platform and the shops are separate apps to the router. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="link text-lg">Go to the home page</a>
        </Message>
      )}
    </main>
  );
}
