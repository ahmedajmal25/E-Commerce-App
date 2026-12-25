import { getPlatform } from "@/lib/api";
import { getTranslations } from "next-intl/server";
import LanguagePicker from "../LanguagePicker";
import Link from "next/link";
import type { ReactNode } from "react";
import Logo from "../Logo";
import OperatorLinks from "../legal/OperatorLinks";

/** The frame around signing in, signing up and resetting a password. */
const AccountShell = async ({ title, children }: { title: string; children: ReactNode }) => {
  const { name } = await getPlatform();
  const t = await getTranslations("platform.account");
  return (
    <div className="flex min-h-dvh flex-col bg-(--lemon)">
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Link href="/" aria-label={t("frontPage", { name })} className="inline-block">
          <Logo name={name} />
        </Link>
        <LanguagePicker />
      </header>
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-16 pt-6 sm:pt-14">
        <div className="rounded-lg bg-white px-5 py-8 sm:px-9 sm:py-10">
          <h1 className="display text-5xl">{title}</h1>
          {children}
        </div>
      </main>
      <OperatorLinks className="justify-center px-5 pb-4" />
    </div>
  );
};

export default AccountShell;
