"use client";

import { mayAs, type ManagedShopRef, type Role } from "@/lib/business";
import type { ShopSettings } from "@/lib/manage-types";
import type { Platform, User } from "@/lib/types";
import { createContext, useContext, type ReactNode } from "react";

interface OwnerShop {
  user: User;
  platform: Platform;
  shop: ShopSettings;
  /** Call with the shop the API answers after a change. */
  setShop: (shop: ShopSettings) => void;
  /** Every shop this person runs or works for. */
  shops: ManagedShopRef[];
  /** What they are in the one being managed. */
  role: Role;
}

const ShopContext = createContext<OwnerShop | null>(null);

export function useShop() {
  const value = useContext(ShopContext);
  if (!value) throw new Error("useShop needs a ShopProvider above it.");
  return { ...value, may: (needed: Role) => mayAs(value.role, needed) };
}

type Props = Omit<OwnerShop, "shops" | "role"> & Partial<Pick<OwnerShop, "shops" | "role">> & { children: ReactNode };

/** Only the owner sets up a shop, so that is who it is unless told otherwise. */
export const ShopProvider = ({ children, shops = [], role = "owner", ...value }: Props) => (
  <ShopContext.Provider value={{ ...value, shops, role }}>{children}</ShopContext.Provider>
);
