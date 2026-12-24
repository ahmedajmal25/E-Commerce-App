import Price from "@/components/store/Price";
import React from "react";

interface Props {
  cart: { subtotal: string; tax: string; total: string };
  currency?: string;
  children?: React.ReactNode;
}

const CartSummary = ({ cart, currency, children }: Props) => {
  return (
    <div className="w-[400px] max-lg:w-full border border-gray-200 rounded-lg shadow-md bg-white px-8 py-6">
      <h2 className="font-semibold text-2xl text-gray-800 mb-6">Order Summary</h2>

      <div className="w-full flex items-center justify-between py-2">
        <p className="text-gray-600 font-medium">Subtotal</p>
        <p className="text-gray-800 font-semibold"><Price amount={cart.subtotal} currency={currency} /></p>
      </div>

      <div className="w-full flex items-center justify-between py-2">
        <p className="text-gray-600 font-medium">Tax</p>
        <p className="text-gray-800 font-semibold"><Price amount={cart.tax} currency={currency} /></p>
      </div>

      <hr className="my-4 border-gray-300" />

      <div className="w-full flex items-center justify-between py-2">
        <p className="text-lg font-semibold text-gray-800">Total</p>
        <p className="text-lg font-bold text-black"><Price amount={cart.total} currency={currency} /></p>
      </div>

      {children}
    </div>
  );
};

export default CartSummary;
