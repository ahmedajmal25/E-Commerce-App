"use client";

import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const LINKS = [
  { href: "/profile", name: "Orders" },
  { href: "/profile/wishlist", name: "Wishlist" },
  { href: "/profile/details", name: "Your details" },
];

const AccountNav = () => {
  const { user, logout } = useStore();
  const { busy, error, submit } = useSubmit();
  const path = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    if (await submit(logout)) router.push("/");
  };

  return (
    <>
      <h1 className="sign text-3xl break-words sm:text-4xl">Hello, {user?.display_name}</h1>
      <nav aria-label="Account" className="mt-6 mb-8 border-b border-line">
        <ul className="flex flex-wrap items-center gap-x-7">
          {LINKS.map(({ href, name }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={path === href ? "page" : undefined}
                className="-mb-px block border-b-3 border-transparent py-2.5 hover:border-line aria-[current]:border-brand-edge aria-[current]:font-semibold"
              >
                {name}
              </Link>
            </li>
          ))}
          <li className="sm:ml-auto">
            <button onClick={handleSignOut} disabled={busy} className="py-2.5 hover:underline">Sign out</button>
          </li>
        </ul>
      </nav>
      <FormError>{error}</FormError>
    </>
  );
};

export default AccountNav;
