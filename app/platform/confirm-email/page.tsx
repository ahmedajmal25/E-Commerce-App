import AccountShell from "@/components/platform/account/AccountShell";
import ConfirmEmail from "@/components/platform/account/ConfirmEmail";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("business.confirmEmail"))("pageTitle") };
}

export default async function Page() {
  return (
    <AccountShell title={(await getTranslations("business.confirmEmail"))("pageTitle")}>
      <ConfirmEmail />
    </AccountShell>
  );
}
