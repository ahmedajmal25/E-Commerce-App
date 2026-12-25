import LegalEditor from "@/components/platform/settings/LegalEditor";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("aftersales.owner"))("legalPages") };
}

export default function Page() {
  return <LegalEditor />;
}
