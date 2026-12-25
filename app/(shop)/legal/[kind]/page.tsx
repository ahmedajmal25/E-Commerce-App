import LegalText from "@/components/store/LegalText";
import { getLegalPage } from "@/lib/api";
import type { Metadata } from "next";

interface Props {
  params: Promise<{ kind: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getLegalPage((await params).kind)).title };
}

export default async function Page({ params }: Props) {
  const { title, text } = await getLegalPage((await params).kind);
  return (
    <article className="container-shop pt-8 lg:pt-12">
      <h1 className="sign mb-8 text-2xl hyphens-auto min-[26rem]:text-3xl sm:text-4xl">{title}</h1>
      <LegalText text={text} />
    </article>
  );
}
