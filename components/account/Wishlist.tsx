"use client";

import MiniProductCard from "@/components/order/MiniProductCard";
import { useStore } from "@/components/store/StoreProvider";

const Wishlist = () => {
  const { wishlist = [] } = useStore();
  return (
    <section className="main-max-width padding-x mx-auto my-10">
      <h2 className="text-center text-2xl font-bold text-gray-800 mt-2 mb-4">
        Products added to Wishlist
      </h2>
      {wishlist.length ? (
        <div className="flex items-stretch gap-4 px-6 py-6 custom-overflow border border-gray-200 bg-white rounded-lg shadow-sm">
          {wishlist.map((product) => (
            <MiniProductCard
              key={product.id}
              name={product.name}
              price={product.price}
              image={product.image}
              icon={product.category.icon}
              slug={product.slug}
            />
          ))}
        </div>
      ) : (
        <p className="text-center text-gray-600">Nothing saved yet.</p>
      )}
    </section>
  );
};

export default Wishlist;
