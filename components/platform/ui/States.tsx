import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import Button from "./Button";
import Notice from "./Notice";

/** What a list or page shows when it has nothing, is loading or failed. */

export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="flex flex-col items-start gap-3 px-5 py-10 sm:px-8">
    <h2 className="display text-3xl">{title}</h2>
    {children && <p className="max-w-prose text-(--muted-ink)">{children}</p>}
    {action}
  </div>
);

export const LoadingRows = ({ rows = 6 }: { rows?: number }) => {
  const t = useTranslations("platform.ui");
  return (
  <div role="status" className="flex flex-col gap-4 p-5">
    <span className="sr-only">{t("loading")}</span>
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="skeleton h-9" style={{ width: `${100 - ((i * 17) % 35)}%` }} />
    ))}
  </div>
  );
};

export const LoadFailed = ({ error, onRetry }: { error: string; onRetry: () => void }) => {
  const t = useTranslations("platform.ui");
  return (
  <Notice
    tone="error"
    title={t("failed")}
    action={<Button variant="secondary" onClick={onRetry}>{t("retry")}</Button>}
  >
    {error}
  </Notice>
  );
};
