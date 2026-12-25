import ShopTheme from "@/components/store/ShopTheme";
import type { ClosedShop } from "@/lib/types";
import ShopName from "./ShopName";

const OpeningSoon = ({ shop }: { shop: ClosedShop }) => (
  <main className="shop flex min-h-dvh flex-col bg-brand text-on-brand">
    <ShopTheme accent={shop.accent} />
    <div className="container-shop my-auto space-y-8 py-16">
      {shop.logo && (
        <span className="inline-block rounded-[4px] bg-white p-4 text-ink">
          <ShopName name={shop.name} logo={shop.logo} />
        </span>
      )}
      <h1 className="sign text-[clamp(2.25rem,7vw,5rem)]">{shop.name} is opening soon</h1>
      <p className="max-w-lg text-lg">
        The shelves are still being filled. Come back in a little while to have a look around.
      </p>
    </div>
  </main>
);

export default OpeningSoon;
