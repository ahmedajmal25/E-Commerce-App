import { ApiError, errorMessage } from "@/lib/client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Runs one request at a time, and keeps track of what to show meanwhile. */
export function useSubmit() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});

  useEffect(() => {
    if (Object.keys(fields).length) {
      document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    }
  }, [fields]);

  /** Resolves to whether it worked. */
  const submit = useCallback(async (action: () => Promise<unknown>) => {
    if (running.current) return false; // A double click, before `busy` shows.
    running.current = true;
    setBusy(true);
    setError("");
    setFields({});
    try {
      await action();
      return true;
    } catch (error) {
      setError(errorMessage(error));
      if (error instanceof ApiError) setFields(error.fields);
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  return { busy, error, fields, submit };
}
