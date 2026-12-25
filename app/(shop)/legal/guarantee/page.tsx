import GuaranteeNotice from "@/components/store/GuaranteeNotice";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("aftersales.legal.pages"))("guarantee") };
}

export default async function Page() {
  const t = await getTranslations("aftersales.legal.pages");
  return (
    <div className="container-shop pt-8 lg:pt-12">
      <h1 className="sign mb-8 text-3xl sm:text-4xl">{t("guarantee")}</h1>
      <GuaranteeNotice />
    </div>
  );
}
