"use client";

import { api } from "@/lib/client";
import type { Cart, Product, Shop, User } from "@/lib/types";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

interface Store {
  shop: Shop;
  closed: boolean;
  /** undefined while we're still finding out. */
  user: User | null | undefined;
  cart: Cart | undefined;
  wishlist: Product[] | undefined;
  loadError: boolean;
  /** The drawer that slides in after adding something. */
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  setUser: (user: User) => void;
  setCart: (cart: Cart) => void;
  /** Slides the cart in afterwards, unless `quietly`. */
  addToCart: (productId: number, quantity?: number, quietly?: boolean) => Promise<void>;
  toggleWishlist: (product: Product) => Promise<void>;
  /** Load the account, cart and wishlist again, e.g. after signing in. */
  reload: () => Promise<void>;
  logout: () => Promise<void>;
}

const StoreContext = createContext<Store | null>(null);

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}

interface Props {
  shop: Shop;
  /** Suspended or unpublished: only past orders are shown. */
  closed?: boolean;
  children: React.ReactNode;
}

const StoreProvider = ({ shop, closed = false, children }: Props) => {
  const [user, setUser] = useState<User | null>();
  const [cart, setCart] = useState<Cart>();
  const [wishlist, setWishlist] = useState<Product[]>();
  const [loadError, setLoadError] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  const reload = useCallback(async () => {
    try {
      // First on its own: it hands us the cookie that every other request needs.
      const { user } = await api<{ user: User | null }>("auth/me");
      const [cart, wishlist] = await Promise.all([
        // A closed shop has neither.
        closed ? undefined : api<Cart>("cart"),
        user && !closed ? api<Product[]>("wishlist") : [],
      ]);
      setUser(user);
      setCart(cart);
      setWishlist(wishlist);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, [closed]);

  useEffect(() => {
    reload();
  }, [reload]);

  const store = useMemo<Store>(
    () => ({
      shop,
      closed,
      user,
      cart,
      wishlist,
      loadError,
      cartOpen,
      setCartOpen,
      setUser,
      setCart,
      reload,
      addToCart: async (productId, quantity = 1, quietly = false) => {
        setCart(await api<Cart>("cart/items", "POST", { product_id: productId, quantity }));
        if (!quietly) setCartOpen(true);
      },
      toggleWishlist: async (product) => {
        if (wishlist?.some((p) => p.id === product.id)) {
          await api(`wishlist/${product.id}`, "DELETE");
          setWishlist((list) => list?.filter((p) => p.id !== product.id));
        } else {
          await api("wishlist", "POST", { product_id: product.id });
          setWishlist((list) => [product, ...(list ?? [])]);
        }
      },
      logout: async () => {
        await api("auth/logout", "POST");
        await reload();
      },
    }),
    [shop, closed, user, cart, wishlist, loadError, cartOpen, reload]
  );

  return <StoreContext value={store}>{children}</StoreContext>;
};

export default StoreProvider;
