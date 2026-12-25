"use client";

import { LANGUAGES, type Language } from "@/lib/languages";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useLoad } from "@/lib/platform/useLoad";
import { useUnsavedWarning } from "@/lib/platform/useUnsavedWarning";
import type { LegalPage } from "@/lib/types";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { ConfirmDialog } from "../ui/Dialog";
import { SelectField, TextArea } from "../ui/Field";
import Notice from "../ui/Notice";
import PageHeader from "../ui/PageHeader";
import { LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";

const LegalEditor = () => {
  const t = useTranslations("aftersales.owner");
  const nav = useTranslations("platform.nav.items");
  const { shop } = useShop();
  const [language, setLanguage] = useState<string>(shop.language);
  const { data, error, reload } = useLoad<LegalPage[]>(`manage/legal?language=${language}`);
  const [dirty, setDirty] = useState<string[]>([]);
  useUnsavedWarning(dirty.length > 0);

  return (
    <div className="max-w-3xl">
      <PageHeader title={t("legalPages")} back={{ href: "/dashboard/settings", label: nav("myShop") }} />
      <div className="flex flex-col gap-5">
        <Notice tone="warning" title={t("templateTitle")}>{t("templateText")}</Notice>
        <SelectField className="max-w-60" label={t("language")} value={language} onChange={setLanguage} disabled={dirty.length > 0}>
          {Object.entries(LANGUAGES).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </SelectField>
        {error ? (
          <LoadFailed error={error} onRetry={reload} />
        ) : !data ? (
          <div className="panel"><LoadingRows /></div>
        ) : (
          data.map((page) => (
            <PageForm
              key={`${language}-${page.kind}`}
              page={page}
              language={language as Language}
              onDirty={(is) => setDirty((all) => [...all.filter((kind) => kind !== page.kind), ...(is ? [page.kind] : [])])}
            />
          ))
        )}
      </div>
    </div>
  );
};

interface Props {
  page: LegalPage;
  language: Language;
  onDirty: (dirty: boolean) => void;
}

const PageForm = ({ page, language, onDirty }: Props) => {
  const t = useTranslations("aftersales.owner");
  const { say } = useToaster();
  const form = useForm({ text: page.text });
  const [edited, setEdited] = useState(page.edited);
  const [asking, setAsking] = useState(false);
  const path = `manage/legal/${page.kind}`;
  const save = form.submit(async () => {
    const saved = await request<LegalPage>(path, "PUT", { language, text: form.values.text });
    form.reset({ text: saved.text });
    setEdited(true);
    onDirty(false);
    say(t("textSaved"));
  });

  return (
    <details className="panel p-5">
      <summary className="cursor-pointer text-lg font-bold">
        {page.title} <span className="font-normal text-(--muted-ink)">· {t(edited ? "yourText" : "draft")}</span>
      </summary>
      <form method="post" onSubmit={save} noValidate className="mt-4 flex flex-col gap-4">
        <TextArea
          label={page.title}
          rows={16}
          hint={t("textHint")}
          value={form.values.text}
          onChange={(text) => {
            form.set({ text });
            onDirty(true);
          }}
          error={form.fields.text}
        />
        {form.error && <Notice tone="error">{form.error}</Notice>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={form.busy} disabled={!form.dirty}>{t("saveText")}</Button>
          {edited && <Button variant="quiet" onClick={() => setAsking(true)}>{t("useDraft")}</Button>}
        </div>
      </form>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title={t("useDraft")}
        description={t("useDraftText")}
        confirmLabel={t("useDraft")}
        onConfirm={async () => {
          const fresh = await request<LegalPage>(`${path}?language=${language}`, "DELETE");
          form.reset({ text: fresh.text });
          setEdited(false);
          onDirty(false);
        }}
      />
    </details>
  );
};

export default LegalEditor;
