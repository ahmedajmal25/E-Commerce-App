import { getTranslations } from "next-intl/server";
import AccountShell from "@/components/platform/account/AccountShell";
import RegisterForm from "@/components/platform/account/RegisterForm";
import { nextPath } from "@/lib/platform/paths";
import { getVisitor } from "@/lib/platform/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("titles.register") };
}

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Page({ searchParams }: Props) {
  const t = await getTranslations("platform.titles");
  const next = nextPath((await searchParams).next);
  const visitor = await getVisitor();
  if (visitor) redirect(next || (visitor.has_shop ? "/dashboard" : "/start"));
  return (
    <AccountShell title={t("register")}>
      <RegisterForm next={next} />
    </AccountShell>
  );
}
