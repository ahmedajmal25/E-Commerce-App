import { getTranslations } from "next-intl/server";
import AccountShell from "@/components/platform/account/AccountShell";
import ForgotPasswordForm from "@/components/platform/account/ForgotPasswordForm";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("titles.forgot") };
}

export default async function Page() {
  const t = await getTranslations("platform.titles");
  return (
    <AccountShell title={t("forgot")}>
      <ForgotPasswordForm />
    </AccountShell>
  );
}
