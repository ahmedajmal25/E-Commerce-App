import type { Shop } from "@/lib/types";

/** Above the header: what the shop announces, and anything unusual about it. */
const Notices = ({ shop }: { shop: Shop }) => (
  <>
    {!shop.is_published ? (
      <p className="bg-ink px-4 py-2 text-center text-white">
        This is a preview. Only you can see it, and checkout opens once you publish.
      </p>
    ) : (
      !shop.payment_methods.length && (
        <p className="bg-ink px-4 py-2 text-center text-white">
          {shop.name} isn&apos;t taking orders right now. You can still look around.
        </p>
      )
    )}
    {shop.announcement && (
      <p className="border-b border-line bg-wash px-4 py-2 text-center">{shop.announcement}</p>
    )}
  </>
);

export default Notices;
