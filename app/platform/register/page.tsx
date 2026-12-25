import AccountShell from "@/components/platform/account/AccountShell";
import RegisterForm from "@/components/platform/account/RegisterForm";
import { nextPath } from "@/lib/platform/paths";
import { getVisitor } from "@/lib/platform/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Create an account" };

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Page({ searchParams }: Props) {
  const next = nextPath((await searchParams).next);
  const visitor = await getVisitor();
  if (visitor) redirect(next || (visitor.has_shop ? "/dashboard" : "/start"));
  return (
    <AccountShell title="Create your account">
      <RegisterForm next={next} />
    </AccountShell>
  );
}
