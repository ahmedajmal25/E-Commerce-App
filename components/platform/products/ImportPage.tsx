"use client";

import { useList } from "@/lib/platform/useList";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import ListReader from "../list/ListReader";
import ListSave from "../list/ListSave";
import { useShop } from "../ShopContext";
import PageHeader from "../ui/PageHeader";
import { useToaster } from "../ui/Toaster";

const ImportPage = () => {
  const t = useTranslations("platform.import");
  const router = useRouter();
  const { shop } = useShop();
  const { say } = useToaster();
  const list = useList();
  return (
    <div className="max-w-3xl">
      <PageHeader title={t("title")} back={{ href: "/dashboard/products", label: t("back") }} />
      <p className="mb-5 max-w-prose">{t("intro")}</p>
      <div className="panel flex flex-col gap-6 p-5 sm:p-7">
        <ListReader list={list} />
        <ListSave
          list={list}
          currency={shop.currency}
          onSaved={(saved) => {
            say(t("saved", { ...saved }));
            router.push("/dashboard/products");
          }}
        />
      </div>
    </div>
  );
};

export default ImportPage;
