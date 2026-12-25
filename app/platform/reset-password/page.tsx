import { getTranslations } from "next-intl/server";
import AccountShell from "@/components/platform/account/AccountShell";
import ResetPasswordForm from "@/components/platform/account/ResetPasswordForm";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("titles.reset") };
}

export default async function Page() {
  const t = await getTranslations("platform.titles");
  return (
    <AccountShell title={t("reset")}>
      <ResetPasswordForm />
    </AccountShell>
  );
}
