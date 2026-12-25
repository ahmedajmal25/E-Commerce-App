import ConfirmEmail from "@/components/account/ConfirmEmail";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("business.confirmEmail"))("pageTitle"), robots: { index: false } };
}

const Page = () => <ConfirmEmail />;

export default Page;
