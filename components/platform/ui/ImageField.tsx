"use client";

import { useTranslations } from "next-intl";
import { ImageUp } from "lucide-react";
import { useEffect, useId, useState } from "react";
import Button from "./Button";

const MAX_BYTES = 5 * 1024 * 1024; // MAX_IMAGE_BYTES in the API.

/** A chosen file, null to remove the picture, undefined for no change. */
export type ImageChange = File | null | undefined;

interface Props {
  label: string;
  hint?: string;
  /** The picture stored now. */
  current: string | null;
  change: ImageChange;
  onChange: (change: ImageChange) => void;
  error?: string;
  fit?: "cover" | "contain";
}

/** The address to show for a picture that may not have been uploaded yet. */
export function useImagePreview(current: string | null, change: ImageChange) {
  const [local, setLocal] = useState<string | null>(null);
  useEffect(() => {
    if (!(change instanceof File)) return setLocal(null);
    const url = URL.createObjectURL(change);
    setLocal(url);
    return () => URL.revokeObjectURL(url);
  }, [change]);
  return change instanceof File ? local : change === null ? null : current;
}

const ImageField = ({ label, hint, current, change, onChange, error, fit = "cover" }: Props) => {
  const t = useTranslations("platform.ui");
  const id = useId();
  const [problem, setProblem] = useState("");
  const preview = useImagePreview(current, change);
  const message = problem || error;

  const choose = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setProblem(t("notPicture"));
    if (file.size > MAX_BYTES) return setProblem(t("tooBig"));
    setProblem("");
    onChange(file);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold leading-tight">{label}</label>
      <div className="flex items-center gap-4">
        <div className="grid size-28 flex-none place-items-center overflow-hidden rounded-md border border-(--line) bg-(--ground)">
          {preview ? (
            // Uploads come from Django or a blob: address, which next/image can't resize.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className={`size-full ${fit === "cover" ? "object-cover" : "object-contain p-2"}`} />
          ) : (
            <ImageUp aria-hidden className="size-8 text-(--muted-ink)" />
          )}
        </div>
        <div className="flex min-w-0 flex-col items-start gap-2">
          <input
            id={id}
            type="file"
            accept="image/*"
            aria-invalid={Boolean(message)}
            aria-describedby={`${id}-notes`}
            className="w-32 text-[0.9375rem] text-transparent file:mr-3 file:text-(--ink) file:min-h-11 file:cursor-pointer file:rounded-md file:border-[1.5px] file:border-solid file:border-(--edge) file:bg-white file:px-4 file:font-semibold"
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = ""; // Lets the same file be chosen again.
            }}
          />
          {preview && (
            <Button
              variant="quiet"
              className="-ml-2"
              onClick={() => {
                setProblem("");
                // A new choice is undone first; only then is the stored picture removed.
                onChange(change instanceof File ? undefined : null);
              }}
            >
              {t("removePicture")}
            </Button>
          )}
        </div>
      </div>
      <div id={`${id}-notes`} className="text-[0.9375rem] leading-snug">
        {message && <p role="alert" className="font-medium text-(--tomato)">{message}</p>}
        <p className="text-(--muted-ink)">{hint ?? t("pictureHint")}</p>
      </div>
    </div>
  );
};

export default ImageField;
