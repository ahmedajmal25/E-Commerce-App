"use client";

import { errorMessage } from "@/lib/client";
import { CircleAlert, CircleCheck } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

interface Toast {
  text: string;
  isError: boolean;
}

interface Toaster {
  say: (text: string) => void;
  /** For actions with no form of their own to show the problem in. Takes a caught error or a sentence. */
  sayError: (error: unknown) => void;
}

const ToasterContext = createContext<Toaster | null>(null);

export function useToaster() {
  const toaster = useContext(ToasterContext);
  if (!toaster) throw new Error("useToaster needs a ToasterProvider above it.");
  return toaster;
}

export const ToasterProvider = ({ children }: { children: ReactNode }) => {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback((text: string, isError: boolean) => {
    clearTimeout(timer.current);
    setToast({ text, isError });
    timer.current = setTimeout(() => setToast(null), isError ? 9000 : 4000);
  }, []);
  const [toaster] = useState<Toaster>(() => ({
    say: (text) => show(text, false),
    sayError: (error) => show(typeof error === "string" ? error : errorMessage(error), true),
  }));

  return (
    <ToasterContext.Provider value={toaster}>
      {children}
      <div
        aria-live="polite"
        className="no-print pointer-events-none fixed inset-x-4 bottom-24 z-60 flex justify-center lg:bottom-6"
      >
        {toast && (
          <p className="flex max-w-md items-center gap-3 rounded-md bg-(--ink) px-4 py-3 font-medium text-white">
            {toast.isError ? (
              <CircleAlert aria-hidden className="size-5 flex-none text-[#ff9d8f]" />
            ) : (
              <CircleCheck aria-hidden className="size-5 flex-none text-(--lemon)" />
            )}
            {toast.text}
          </p>
        )}
      </div>
    </ToasterContext.Provider>
  );
};
