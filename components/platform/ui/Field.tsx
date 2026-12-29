"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";

interface Shared {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  /** Added to the label, so that people don't fill in more than they need to. */
  optional?: boolean;
  className?: string;
}

/** The label, hint and error around a control, tied to it for screen readers. */
const Frame = ({
  label,
  hint,
  error,
  optional,
  className,
  id,
  children,
}: Shared & { id: string; children: ReactNode }) => {
  const t = useTranslations("platform.ui");
  return (
  <div className={cn("flex flex-col gap-1.5", className)}>
    <label htmlFor={id} className="font-semibold leading-tight">
      {label}
      {optional && <span className="font-normal text-(--muted-ink)"> ({t("optional")})</span>}
    </label>
    {children}
    {error && (
      <p id={`${id}-error`} className="text-[0.9375rem] font-medium text-(--tomato)">
        {error}
      </p>
    )}
    {hint && (
      <p id={`${id}-hint`} className="text-[0.9375rem] leading-snug text-(--muted-ink)">
        {hint}
      </p>
    )}
  </div>
  );
};

function describe(id: string, { hint, error }: Shared) {
  return {
    id,
    "aria-invalid": Boolean(error),
    "aria-describedby":
      [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined,
  };
}

/**
 * People and password managers can fill in a field before the page's scripts have
 * loaded. React doesn't hear about that and would empty it again, so pass it on.
 */
function useEarlyInput<T extends HTMLInputElement | HTMLTextAreaElement>(
  value: string,
  onChange: (value: string) => void
) {
  const field = useRef<T>(null);
  useEffect(() => {
    const typed = field.current?.value;
    if (typed && typed !== value) onChange(typed);
    // Once, on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return field;
}

interface TextProps
  extends Shared,
    Omit<ComponentProps<"input">, "onChange" | "value" | "prefix" | "className"> {
  value: string;
  onChange: (value: string) => void;
  /** Shown inside the control, e.g. a currency or "%". */
  prefix?: string;
  suffix?: string;
}

export const TextField = (props: TextProps) => {
  const { label, hint, error, optional, className, onChange, prefix, suffix, ...input } = props;
  const id = useId();
  const field = useEarlyInput<HTMLInputElement>(props.value, onChange);
  const control = (
    <input
      ref={field}
      type="text"
      {...input}
      {...describe(id, props)}
      onChange={(event) => onChange(event.target.value)}
      className={cn("control", prefix && "pl-8", suffix && "pr-10")}
    />
  );
  return (
    <Frame {...{ label, hint, error, optional, className, id }}>
      {prefix || suffix ? (
        <div className="relative">
          {prefix && <Affix className="left-3">{prefix}</Affix>}
          {control}
          {suffix && <Affix className="right-3">{suffix}</Affix>}
        </div>
      ) : (
        control
      )}
    </Frame>
  );
};

const Affix = ({ className, children }: { className: string; children: ReactNode }) => (
  <span
    aria-hidden
    className={cn("pointer-events-none absolute inset-y-0 grid place-items-center text-[0.9375rem] text-(--muted-ink)", className)}
  >
    {children}
  </span>
);

interface AreaProps
  extends Shared,
    Omit<ComponentProps<"textarea">, "onChange" | "value" | "className"> {
  value: string;
  onChange: (value: string) => void;
}

export const TextArea = (props: AreaProps) => {
  const { label, hint, error, optional, className, onChange, ...area } = props;
  const id = useId();
  const field = useEarlyInput<HTMLTextAreaElement>(props.value, onChange);
  return (
    <Frame {...{ label, hint, error, optional, className, id }}>
      <textarea
        ref={field}
        {...area}
        {...describe(id, props)}
        onChange={(event) => onChange(event.target.value)}
        className="control"
      />
    </Frame>
  );
};

interface SelectProps
  extends Shared,
    Omit<ComponentProps<"select">, "onChange" | "value" | "className"> {
  value: string;
  onChange: (value: string) => void;
}

export const SelectField = (props: SelectProps) => {
  const { label, hint, error, optional, className, onChange, children, ...select } = props;
  const id = useId();
  return (
    <Frame {...{ label, hint, error, optional, className, id }}>
      <select
        {...select}
        {...describe(id, props)}
        onChange={(event) => onChange(event.target.value)}
        className="control"
      >
        {children}
      </select>
    </Frame>
  );
};

interface CheckProps {
  label: ReactNode;
  hint?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  type?: "checkbox" | "radio";
  name?: string;
  disabled?: boolean;
}

export const CheckField = ({ label, hint, onChange, type = "checkbox", ...input }: CheckProps) => {
  const id = useId();
  return (
    <div className="flex gap-3">
      <input
        {...input}
        id={id}
        type={type}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => onChange(event.target.checked)}
      />
      <div>
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="text-[0.9375rem] leading-snug text-(--muted-ink)">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
};
