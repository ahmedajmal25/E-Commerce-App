"use client";

import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useFormat } from "@/lib/platform/useFormat";
import { useUnsavedWarning } from "@/lib/platform/useUnsavedWarning";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "../../platform/ui/Button";
import { TextArea, TextField } from "../../platform/ui/Field";
import Notice from "../../platform/ui/Notice";
import PageHeader from "../../platform/ui/PageHeader";
import Paged from "../Paged";
import QuestionStatus from "../QuestionStatus";
import type { Question, QuestionThread } from "../types";

const HelpPage = () => {
  const t = useTranslations("operations.ownerHelp");
  const router = useRouter();
  const { dateTime } = useFormat();
  const form = useForm({ subject: "", body: "" });
  useUnsavedWarning(form.dirty);

  const ask = form.submit(async () => {
    const question = await request<QuestionThread>("manage/help", "POST", form.values);
    form.reset({ subject: "", body: "" });
    router.push(`/dashboard/help/${question.id}`);
  });

  return (
    <>
      <PageHeader title={t("title")} />
      <form onSubmit={ask} noValidate className="panel mb-5 flex flex-col items-start gap-4 p-4 sm:p-5">
        <p className="text-(--muted-ink)">{t("intro")}</p>
        {form.error && <Notice tone="error" className="w-full">{form.error}</Notice>}
        <TextField label={t("subject")} className="w-full" maxLength={120} value={form.values.subject} onChange={(subject) => form.set({ subject })} error={form.fields.subject} />
        <TextArea label={t("question")} className="w-full" maxLength={5000} value={form.values.body} onChange={(body) => form.set({ body })} error={form.fields.body} />
        <Button type="submit" busy={form.busy}>{t("send")}</Button>
      </form>
      <Paged<Question> path="manage/help" empty={t("none")}>
        {(questions) => (
          <ul className="divide-y divide-(--line)">
            {questions.map((question) => (
              <li key={question.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3">
                <div className="min-w-0">
                  <Link href={`/dashboard/help/${question.id}`} className="link [overflow-wrap:anywhere]">{question.subject}</Link>
                  <p className="text-[0.9375rem] text-(--muted-ink)">{dateTime(question.updated_at)}</p>
                </div>
                <QuestionStatus status={question.status} />
              </li>
            ))}
          </ul>
        )}
      </Paged>
    </>
  );
};

export default HelpPage;
