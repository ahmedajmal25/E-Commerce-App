import OperatorPage from "@/components/platform/legal/OperatorPage";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("aftersales.operator.common"))("imprint") };
}

export default function Page() {
  return <OperatorPage kind="imprint" />;
}
