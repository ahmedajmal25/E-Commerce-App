import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useId } from "react";

interface Shared {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
}

const control =
  "w-full rounded-shop border border-edge bg-white px-3 py-2 text-base read-only:bg-wash aria-invalid:border-problem aria-invalid:ring-1 aria-invalid:ring-problem";

interface LabelledProps extends Shared {
  optional: boolean;
  children: (props: React.AriaAttributes & { id: string }) => React.ReactNode;
}

/** A label, its control, and the hint or error the control is described by. */
const Labelled = ({ label, error, hint, className, optional, children }: LabelledProps) => {
  const t = useTranslations("shop.common");
  const id = useId();
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ");
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="font-medium">
        {label}
        {optional && <span className="font-normal text-ink-soft"> {t("optional")}</span>}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedBy || undefined })}
      {hint && <p id={`${id}-hint`} className="text-sm text-ink-soft">{hint}</p>}
      {error && <p id={`${id}-error`} className="text-sm text-problem">{error}</p>}
    </div>
  );
};

const Field = ({
  label, error, hint, className, ...input
}: Shared & Omit<React.ComponentProps<"input">, "className">) => (
  <Labelled {...{ label, error, hint, className }} optional={!input.required && !input.readOnly}>
    {(shared) => <input {...shared} className={cn(control, "h-11")} {...input} />}
  </Labelled>
);

export const TextArea = ({
  label, error, hint, className, ...textarea
}: Shared & Omit<React.ComponentProps<"textarea">, "className">) => (
  <Labelled {...{ label, error, hint, className }} optional={!textarea.required}>
    {(shared) => <textarea rows={3} {...shared} className={control} {...textarea} />}
  </Labelled>
);

export const Select = ({
  label, error, hint, className, ...select
}: Shared & Omit<React.ComponentProps<"select">, "className">) => (
  <Labelled {...{ label, error, hint, className }} optional={!select.required}>
    {(shared) => <select {...shared} className={cn(control, "dropdown h-11")} {...select} />}
  </Labelled>
);

export default Field;
