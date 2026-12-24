import Price from "@/components/store/Price";
import type { Order } from "@/lib/types";
import Link from "next/link";
import React from "react";
import MiniProductCard from "./MiniProductCard";

const IndividualOrder = ({ order }: { order: Order }) => {
  return (
    <div className="w-full border border-gray-200 bg-white px-4 py-4 rounded-lg shadow-sm">
      <div className="w-full bg-gray-50 px-4 py-3 rounded-md flex flex-wrap gap-x-6 gap-y-1 items-center justify-between shadow-sm border border-gray-200">
        <p className="text-sm sm:text-base font-medium text-gray-800">
          ORDER ID:{" "}
          <Link href={`/orders/${order.number}`} className="text-green-700 font-semibold hover:underline">
            {order.number}
          </Link>
        </p>
        <p className="text-sm text-gray-800">
          {order.status_label} · <Price amount={order.total} currency={order.currency} />
        </p>
        <small className="text-gray-500 text-xs sm:text-sm">
          {new Date(order.created_at).toLocaleDateString("en-US", { dateStyle: "medium" })}
        </small>
      </div>

      <div className="w-full py-4 flex items-stretch gap-4 custom-overflow">
        {order.items.map((item) => (
          <MiniProductCard key={item.id} {...item} currency={order.currency} />
        ))}
      </div>
    </div>
  );
};

export default IndividualOrder;
