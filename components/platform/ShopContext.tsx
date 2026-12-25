"use client";

import type { ShopSettings } from "@/lib/manage-types";
import type { Platform, User } from "@/lib/types";
import { createContext, useContext, type ReactNode } from "react";

interface OwnerShop {
  user: User;
  platform: Platform;
  shop: ShopSettings;
  /** Call with the shop the API answers after a change. */
  setShop: (shop: ShopSettings) => void;
}

const ShopContext = createContext<OwnerShop | null>(null);

export function useShop() {
  const value = useContext(ShopContext);
  if (!value) throw new Error("useShop needs a ShopProvider above it.");
  return value;
}

export const ShopProvider = ({ children, ...value }: OwnerShop & { children: ReactNode }) => (
  <ShopContext.Provider value={value}>{children}</ShopContext.Provider>
);
