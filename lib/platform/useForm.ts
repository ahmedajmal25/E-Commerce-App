"use client";

import { useTranslations } from "next-intl";
import { ApiError, errorMessage } from "@/lib/client";
import { useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";

/** Django's stock answers for an empty box, as you'd say them. */
const EMPTY = ["This field may not be blank.", "This field may not be null.", "This field is required."];

function inPlainWords(fields: Record<string, string>, fill: string) {
  return Object.fromEntries(
    Object.entries(fields).map(([name, message]) => [name, EMPTY.includes(message) ? fill : message])
  );
}

/** Values, the server's complaints about them, and one submission at a time. */
export function useForm<T extends object>(initial: T) {
  const t = useTranslations("platform.common");
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState(initial);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const running = useRef(false); // State updates too late to stop a double click.

  const set = (changes: Partial<T>) => {
    setValues((current) => ({ ...current, ...changes }));
    setFields((current) =>
      Object.fromEntries(Object.entries(current).filter(([name]) => !(name in changes)))
    );
  };

  /** Call with what was stored, so the form counts as saved. */
  const reset = (next: T) => {
    setSaved(next);
    setValues(next);
  };

  const submit = (action: () => Promise<void>) => async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (running.current) return;
    const form = event?.currentTarget;
    running.current = true;
    setBusy(true);
    setError("");
    setFields({});
    try {
      await action();
    } catch (error) {
      // Straight to the page, so that the field to correct can be focused.
      flushSync(() => {
        setError(errorMessage(error));
        if (error instanceof ApiError) setFields(inPlainWords(error.fields, t("fillIn")));
      });
      form?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    }
    running.current = false;
    setBusy(false);
  };

  const dirty = Object.keys(values).some(
    (key) => values[key as keyof T] !== saved[key as keyof T]
  );
  return { values, set, reset, submit, dirty, busy, error, fields };
}
