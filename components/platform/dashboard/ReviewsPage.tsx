"use client";

import { useFormat } from "@/lib/platform/useFormat";
import { useTranslations } from "next-intl";
import type { ManagedReview } from "@/lib/manage-types";
import { request } from "@/lib/platform/request";
import { useFilters } from "@/lib/platform/useFilters";
import { useForm } from "@/lib/platform/useForm";
import { useLoad } from "@/lib/platform/useLoad";
import { useUnsavedWarning } from "@/lib/platform/useUnsavedWarning";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { useState } from "react";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { TextArea } from "../ui/Field";
import Notice from "../ui/Notice";
import PageHeader from "../ui/PageHeader";
import Pager from "../ui/Pager";
import { Empty, LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";

const ReviewsPage = () => {
  const t = useTranslations("platform.reviews");
  const { page, setFilters } = useFilters();
  const { data, setData, error, loading, reload } = useLoad<Page<ManagedReview>>(`manage/reviews?page=${page}`);

  const replace = (saved: ManagedReview) =>
    setData((now) => now && { ...now, results: now.results.map((r) => (r.id === saved.id ? saved : r)) });

  return (
    <>
      <PageHeader title={t("title")} />
      {error ? (
        <LoadFailed error={error} onRetry={() => (page > 1 ? setFilters({ page: "" }) : reload())} />
      ) : (
        <div className={cn("panel transition-opacity", loading && data && "opacity-50")} aria-busy={loading}>
          {!data ? (
            <LoadingRows />
          ) : !data.count ? (
            <Empty title={t("none")}>{t("noneText")}</Empty>
          ) : (
            <>
              <ul className="divide-y divide-(--line)">
                {data.results.map((review) => <ReviewItem key={review.id} review={review} onSaved={replace} />)}
              </ul>
              <Pager page={page} count={data.count} onPage={(next) => setFilters({ page: String(next) })} />
            </>
          )}
        </div>
      )}
    </>
  );
};

const ReviewItem = ({ review, onSaved }: { review: ManagedReview; onSaved: (review: ManagedReview) => void }) => {
  const t = useTranslations("platform.reviews");
  const { date } = useFormat();
  const { say, sayError } = useToaster();
  const [replying, setReplying] = useState(false);
  const form = useForm({ reply: review.reply });
  useUnsavedWarning(replying && form.dirty);

  const change = (changes: Partial<ManagedReview>) =>
    request<ManagedReview>(`manage/reviews/${review.id}`, "PATCH", changes);

  const save = form.submit(async () => {
    const saved = await change({ reply: form.values.reply.trim() });
    onSaved(saved);
    form.reset({ reply: saved.reply });
    setReplying(false);
    say(saved.reply ? t("replySaved") : t("replyRemoved"));
  });

  const toggle = async () => {
    try {
      const saved = await change({ is_hidden: !review.is_hidden });
      onSaved(saved);
      say(saved.is_hidden ? t("hiddenNow") : t("shownNow"));
    } catch (error) {
      sayError(error);
    }
  };

  return (
    <li className="px-5 py-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span role="img" aria-label={t("stars", { rating: review.rating })} className="flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} aria-hidden className={cn("size-5", n <= review.rating ? "fill-(--lemon) text-(--ink)" : "text-(--edge)")} strokeWidth={1.5} />
          ))}
        </span>
        <span className="font-bold [overflow-wrap:anywhere]">{review.product_name}</span>
        {review.is_hidden && <Badge>{t("hidden")}</Badge>}
      </div>
      <p className="text-[0.9375rem] text-(--muted-ink)">{t("by", { author: review.author, date: date(review.created_at) })}</p>
      <p className="mt-2 max-w-prose whitespace-pre-line [overflow-wrap:anywhere]">{review.content}</p>

      {replying ? (
        <form method="post" onSubmit={save} className="mt-4 flex max-w-prose flex-col gap-3">
          <TextArea
            label={t("yourReply")}
            autoFocus
            maxLength={2000}
            hint={t("replyHint")}
            value={form.values.reply}
            onChange={(reply) => form.set({ reply })}
            error={form.fields.reply}
          />
          {form.error && <Notice tone="error">{form.error}</Notice>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" busy={form.busy}>{t("save")}</Button>
            <Button
              variant="quiet"
              onClick={() => {
                form.reset({ reply: review.reply });
                setReplying(false);
              }}
            >{t("discard")}</Button>
          </div>
        </form>
      ) : (
        <>
          {review.reply && (
            <div className="mt-3 max-w-prose border-l-4 border-(--lemon) pl-4">
              <p className="font-semibold">{t("yourReply")}</p>
              <p className="whitespace-pre-line [overflow-wrap:anywhere]">{review.reply}</p>
            </div>
          )}
          <div className="-ml-2 mt-2 flex">
            <Button variant="quiet" onClick={() => setReplying(true)}>{review.reply ? t("editReply") : t("reply")}</Button>
            <Button variant="quiet" onClick={toggle}>{review.is_hidden ? t("show") : t("hide")}</Button>
          </div>
        </>
      )}
    </li>
  );
};

export default ReviewsPage;
