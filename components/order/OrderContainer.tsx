"use client";

import { api, errorMessage } from "@/lib/client";
import type { Order } from "@/lib/types";
import React, { useEffect, useState } from "react";
import IndividualOrder from "./IndividualOrder";

const OrderContainer = () => {
  const [orders, setOrders] = useState<Order[]>();
  const [error, setError] = useState("");

  useEffect(() => {
    api<Order[]>("orders").then(setOrders, (error) => setError(errorMessage(error)));
  }, []);

  if (error) return <p role="alert" className="text-center text-red-600">{error}</p>;
  if (!orders) return <p className="text-center text-gray-600">Loading…</p>;
  if (!orders.length) return <p className="text-center text-gray-600">No orders yet.</p>;
  return (
    <div className="w-full max-h-[600px] overflow-y-auto sm:px-6 space-y-6 rounded-md">
      {orders.map((order) => (
        <IndividualOrder key={order.number} order={order} />
      ))}
    </div>
  );
};

export default OrderContainer;
