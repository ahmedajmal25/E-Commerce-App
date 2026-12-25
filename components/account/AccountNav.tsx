"use client";

import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const LINKS = [
  { href: "/profile", key: "orders" },
  { href: "/profile/wishlist", key: "wishlist" },
  { href: "/profile/details", key: "details" },
] as const;

const AccountNav = () => {
  const t = useTranslations("shop");
  const { user, logout } = useStore();
  const { busy, error, submit } = useSubmit();
  const path = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    if (await submit(logout)) router.push("/");
  };

  return (
    <>
      <h1 className="sign text-3xl break-words sm:text-5xl">{t("account.hello", { name: user?.display_name ?? "" })}</h1>
      <nav aria-label={t("account.nav")} className="mt-6 mb-8 border-b border-line">
        <ul className="flex flex-wrap items-center gap-x-7">
          {LINKS.map(({ href, key }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={path === href ? "page" : undefined}
                className="-mb-px block border-b-3 border-transparent py-2.5 hover:border-line aria-[current]:border-brand-edge aria-[current]:font-semibold"
              >
                {t(`account.${key}`)}
              </Link>
            </li>
          ))}
          <li className="sm:ml-auto">
            <button onClick={handleSignOut} disabled={busy} className="py-2.5 hover:underline">{t("account.signOut")}</button>
          </li>
        </ul>
      </nav>
      <FormError>{error}</FormError>
    </>
  );
};

export default AccountNav;
