"use client";

import { request } from "@/lib/platform/request";
import { useLoad } from "@/lib/platform/useLoad";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import Button from "../../platform/ui/Button";
import PageHeader from "../../platform/ui/PageHeader";
import { LoadFailed, LoadingRows } from "../../platform/ui/States";
import { useToaster } from "../../platform/ui/Toaster";
import QuestionStatus from "../QuestionStatus";
import Thread from "../Thread";
import type { QuestionThread } from "../types";

const QuestionPage = ({ id }: { id: string }) => {
  const t = useTranslations("operations.help");
  const { sayError } = useToaster();
  const [closing, setClosing] = useState(false);
  const { data, setData, error, reload } = useLoad<QuestionThread>(`admin/help/${id}`);

  if (error) return <LoadFailed error={error} onRetry={reload} />;
  if (!data) return <LoadingRows />;

  const close = async () => {
    setClosing(true);
    try {
      setData(await request<QuestionThread>(`admin/help/${id}/close`, "POST"));
    } catch (error) {
      sayError(error);
    }
    setClosing(false);
  };

  return (
    <>
      <PageHeader title={data.subject} back={{ href: "/admin/help", label: t("title") }}>
        {data.status !== "closed" && <Button variant="secondary" busy={closing} onClick={close}>{t("close")}</Button>}
      </PageHeader>
      <p className="mb-4 flex flex-wrap items-center gap-3">
        <Link href={`/admin/shops/${data.shop.id}`} className="link">{data.shop.name}</Link>
        <QuestionStatus status={data.status} />
      </p>
      <Thread thread={data} path={`admin/help/${id}`} isStaff onSent={setData} />
    </>
  );
};

export default QuestionPage;
