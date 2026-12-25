"use client";

import { useFilters } from "@/lib/platform/useFilters";
import { useFormat } from "@/lib/platform/useFormat";
import { useTranslations } from "next-intl";
import Link from "next/link";
import PageHeader from "../../platform/ui/PageHeader";
import Paged from "../Paged";
import QuestionStatus from "../QuestionStatus";
import type { Question } from "../types";

const STATUSES = ["waiting", "answered", "closed"] as const;

const QuestionsPage = () => {
  const t = useTranslations("operations.help");
  const names = useTranslations("operations.status");
  const { status, setFilters } = useFilters();
  const { dateTime } = useFormat();
  return (
    <>
      <PageHeader title={t("title")} />
      <select aria-label={t("filter")} className="control mb-4 w-auto!" value={status} onChange={(event) => setFilters({ status: event.target.value })}>
        <option value="">{t("all")}</option>
        {STATUSES.map((id) => <option key={id} value={id}>{names(id)}</option>)}
      </select>
      <Paged<Question> path={`admin/help?status=${encodeURIComponent(status)}`} empty={t("none")}>
        {(questions) => (
          <ul className="divide-y divide-(--line)">
            {questions.map((question) => (
              <li key={question.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3">
                <div className="min-w-0">
                  <Link href={`/admin/help/${question.id}`} className="link [overflow-wrap:anywhere]">{question.subject}</Link>
                  <p className="text-[0.9375rem] text-(--muted-ink)">{question.shop.name}, {dateTime(question.updated_at)}</p>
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

export default QuestionsPage;
