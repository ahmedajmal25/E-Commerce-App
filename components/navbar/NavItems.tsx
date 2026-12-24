"use client";

import { useStore } from "@/components/store/StoreProvider";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React from "react";
import { FaCartShopping } from "react-icons/fa6";

interface Props {
  mobile?: boolean;
  onNavigate?: () => void;
}

const NavItems = ({ mobile, onNavigate }: Props) => {
  const { user, cart, logout } = useStore();
  const router = useRouter();
  const count = cart?.count ?? 0;

  const handleLogout = async () => {
    onNavigate?.();
    await logout();
    router.push("/");
  };

  return (
    <div className={cn("flex items-center justify-center gap-6", mobile ? "flex-col" : "flex-row")}>
      <Link href="/products" onClick={onNavigate} className="nav-link">Shop</Link>

      {user && (
        <>
          <Link href="/profile" onClick={onNavigate} className="nav-link flex items-center gap-3">
            <span className="size-10 rounded-full bg-black text-white flex-center uppercase" aria-hidden>
              {user.display_name[0]}
            </span>
            {user.display_name}
          </Link>
          <button className="nav-btn" onClick={handleLogout}>Logout</button>
        </>
      )}
      {user === null && (
        <Link href="/login" onClick={onNavigate} className="nav-btn">Login</Link>
      )}

      <Link
        href="/cart"
        onClick={onNavigate}
        aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
        className="relative flex items-center h-[60px] w-[60px] justify-center"
      >
        <FaCartShopping className="text-4xl" />
        {count > 0 && (
          <span className="absolute top-0 right-0 min-w-6 px-1.5 text-center bg-black rounded-full text-white text-sm leading-6">
            {count}
          </span>
        )}
      </Link>
    </div>
  );
};

export default NavItems;
