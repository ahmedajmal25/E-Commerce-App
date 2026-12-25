import { getTranslations } from "next-intl/server";
import SignInFirst from "@/components/platform/account/SignInFirst";
import SetupFlow from "@/components/platform/setup/SetupFlow";
import { getPlatform } from "@/lib/api";
import { getOwnOverview, getOwnShop, getVisitor } from "@/lib/platform/server";
import { isStep, stepToResume } from "@/lib/platform/steps";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("titles.setup") };
}

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function StartPage({ searchParams }: Props) {
  const visitor = await getVisitor();
  if (!visitor) return <SignInFirst />;

  const [shop, platform, { step }, incoming] = await Promise.all([
    getOwnShop(),
    getPlatform(),
    searchParams,
    headers(),
  ]);
  if (shop?.is_published) redirect("/dashboard");
  const overview = shop && (await getOwnOverview());

  return (
    <SetupFlow
      user={visitor}
      platform={platform}
      host={incoming.get("host") ?? ""}
      shop={shop}
      step={isStep(step) ? step : undefined}
      resumeAt={stepToResume(overview)}
    />
  );
}
