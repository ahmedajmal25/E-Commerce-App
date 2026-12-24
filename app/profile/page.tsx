import RequireUser from "@/components/account/RequireUser";
import Wishlist from "@/components/account/Wishlist";
import PurchasedOrder from "@/components/order/PurchasedOrder";
import React from "react";

export const metadata = { title: "My account" };

const ProfilePage = () => {
  return (
    <RequireUser>
      <PurchasedOrder />
      <Wishlist />
    </RequireUser>
  );
};

export default ProfilePage;
