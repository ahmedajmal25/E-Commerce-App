"use client";

import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useFormat } from "@/lib/platform/useFormat";
import { useUnsavedWarning } from "@/lib/platform/useUnsavedWarning";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Button from "../platform/ui/Button";
import { TextArea } from "../platform/ui/Field";
import Notice from "../platform/ui/Notice";
import type { QuestionThread } from "./types";

interface Props {
  thread: QuestionThread;
  /** Where a reply is sent. */
  path: string;
  isStaff?: boolean;
  onSent: (thread: QuestionThread) => void;
}

/** A question with everything said about it, and a box to write back. */
const Thread = ({ thread, path, isStaff = false, onSent }: Props) => {
  const t = useTranslations("operations.thread");
  const { dateTime } = useFormat();
  const form = useForm({ body: "" });
  useUnsavedWarning(form.dirty);

  const send = form.submit(async () => {
    onSent(await request<QuestionThread>(path, "POST", form.values));
    form.reset({ body: "" });
  });

  const author = (fromStaff: boolean) => {
    if (fromStaff === isStaff) return t("you");
    return fromStaff ? t("support") : thread.shop.name;
  };

  return (
    <div className="panel divide-y divide-(--line)">
      <ol className="divide-y divide-(--line)">
        {thread.messages.map((message) => (
          <li key={message.id} className={cn("px-4 py-4 sm:px-5", message.from_staff !== isStaff && "bg-(--tint)")}>
            <p className="font-semibold">
              {author(message.from_staff)}{" "}
              <span className="font-normal text-(--muted-ink)">{dateTime(message.created_at)}</span>
            </p>
            <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{message.body}</p>
          </li>
        ))}
      </ol>
      <form onSubmit={send} className="flex flex-col items-start gap-3 px-4 py-4 sm:px-5" noValidate>
        {form.error && <Notice tone="error" className="w-full">{form.error}</Notice>}
        <TextArea
          label={t("reply")}
          className="w-full"
          maxLength={5000}
          value={form.values.body}
          onChange={(body) => form.set({ body })}
          error={form.fields.body}
        />
        <Button type="submit" busy={form.busy}>{t("send")}</Button>
      </form>
    </div>
  );
};

export default Thread;
