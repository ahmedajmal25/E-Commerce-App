"use client";

import { useTranslations } from "next-intl";
import { errorMessage } from "@/lib/client";
import { cn } from "@/lib/utils";
import * as Radix from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import Button from "./Button";
import Notice from "./Notice";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  /** A sheet comes up from the bottom edge: the phone's menu. */
  sheet?: boolean;
}

const Dialog = ({ open, onClose, title, description, children, sheet }: DialogProps) => {
  const t = useTranslations("platform.ui");
  return (
  <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
    {/* Inside #platform, because that is where the colors and fonts are set. */}
    <Radix.Portal container={typeof document === "undefined" ? null : document.getElementById("platform")}>
      {/* Same level as the content, so that a second dialog also dims the first. */}
      <Radix.Overlay className="no-print fixed inset-0 z-50 bg-[#2e1538]/55" />
      <Radix.Content
        // Start in the first field; without one, Radix picks the close button.
        onOpenAutoFocus={(event) => {
          const field = (event.currentTarget as HTMLElement).querySelector<HTMLElement>("input, select, textarea");
          if (!field) return;
          event.preventDefault();
          field.focus();
        }}
        {...(!description && { "aria-describedby": undefined })}
        className={cn(
          "fixed z-50 overflow-y-auto bg-white p-5 sm:p-6",
          sheet
            ? "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-xl pb-8"
            : "left-1/2 top-1/2 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg"
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <Radix.Title className="display text-3xl">{title}</Radix.Title>
          <Radix.Close className="btn btn-quiet -mr-2 -mt-1 size-11 p-0!" aria-label={t("close")}>
            <X aria-hidden className="size-5" />
          </Radix.Close>
        </div>
        {description && (
          <Radix.Description asChild>
            <div className="mt-2">{description}</div>
          </Radix.Description>
        )}
        {children && <div className="mt-5">{children}</div>}
      </Radix.Content>
    </Radix.Portal>
  </Radix.Root>
  );
};

export default Dialog;

interface ConfirmProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
}

/** Closes itself when `onConfirm` succeeds, and shows why when it doesn't. */
export const ConfirmDialog = ({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  cancelLabel,
  danger,
  onConfirm,
}: ConfirmProps) => {
  const t = useTranslations("platform.ui");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);

  const close = () => {
    if (running.current) return;
    setError("");
    onClose();
  };

  const confirm = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      running.current = false;
      close();
    } catch (error) {
      setError(errorMessage(error));
    }
    running.current = false;
    setBusy(false);
  };

  return (
    <Dialog open={open} onClose={close} title={title} description={description}>
      {error && <Notice tone="error" className="mb-4">{error}</Notice>}
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={close}>{cancelLabel ?? t("keepIt")}</Button>
        <Button variant={danger ? "danger" : "primary"} busy={busy} onClick={confirm}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
};
