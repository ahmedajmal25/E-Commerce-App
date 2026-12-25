"use client";

import { useLoad } from "@/lib/platform/useLoad";
import { useTranslations } from "next-intl";
import PageHeader from "../../platform/ui/PageHeader";
import { LoadFailed, LoadingRows } from "../../platform/ui/States";
import Thread from "../Thread";
import type { QuestionThread } from "../types";

const HelpThreadPage = ({ id }: { id: string }) => {
  const t = useTranslations("operations.ownerHelp");
  const { data, setData, error, reload } = useLoad<QuestionThread>(`manage/help/${id}`);

  if (error) return <LoadFailed error={error} onRetry={reload} />;
  if (!data) return <LoadingRows />;
  return (
    <>
      <PageHeader title={data.subject} back={{ href: "/dashboard/help", label: t("title") }} />
      <Thread thread={data} path={`manage/help/${id}`} onSent={setData} />
    </>
  );
};

export default HelpThreadPage;
