import AccountShell from "@/components/platform/account/AccountShell";
import InvitationPage from "@/components/platform/business/InvitationPage";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("business");
  return { title: t("invite.title"), robots: { index: false } };
}

export default async function Page() {
  const t = await getTranslations("business");
  return (
    <AccountShell title={t("invite.title")}>
      <InvitationPage />
    </AccountShell>
  );
}
