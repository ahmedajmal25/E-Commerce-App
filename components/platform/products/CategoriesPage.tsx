"use client";

import { useTranslations } from "next-intl";
import type { ManagedCategory } from "@/lib/manage-types";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useLoad } from "@/lib/platform/useLoad";
import { useState } from "react";
import Button from "../ui/Button";
import Dialog, { ConfirmDialog } from "../ui/Dialog";
import { CheckField, SelectField, TextField } from "../ui/Field";
import Notice from "../ui/Notice";
import PageHeader from "../ui/PageHeader";
import { Empty, LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";

const ICONS: ManagedCategory["icon"][] = [
  "other",
  "beauty",
  "books",
  "clothing",
  "electronics",
  "home",
  "sports",
];

const CategoriesPage = () => {
  const t = useTranslations("platform.products");
  const { say } = useToaster();
  const { data, error, reload } = useLoad<ManagedCategory[]>("manage/categories");
  const [editing, setEditing] = useState<ManagedCategory | "new" | null>(null);
  const [deleting, setDeleting] = useState<ManagedCategory | null>(null);

  return (
    <div className="max-w-3xl">
      <PageHeader title={t("categories")} back={{ href: "/dashboard/products", label: t("title") }}>
        <Button onClick={() => setEditing("new")}>{t("addCategory")}</Button>
      </PageHeader>
      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : (
        <div className="panel">
          {!data ? (
            <LoadingRows />
          ) : !data.length ? (
            <Empty title={t("noCategories")}>{t("noCategoriesText")}</Empty>
          ) : (
            <ul className="divide-y divide-(--line)">
              {data.map((category) => (
                <li key={category.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold [overflow-wrap:anywhere]">{category.name}</p>
                    <p className="text-[0.9375rem] text-(--muted-ink)">{t("count", { count: category.product_count })}</p>
                  </div>
                  <div className="-mr-2 flex">
                    <Button variant="quiet" aria-label={t("editName", { name: category.name })} onClick={() => setEditing(category)}>{t("edit")}</Button>
                    <Button variant="quiet" aria-label={t("deleteName", { name: category.name })} onClick={() => setDeleting(category)}>{t("delete")}</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? t("addCategory") : t("editCategory")}
      >
        {editing && (
          <CategoryForm
            category={editing === "new" ? undefined : editing}
            onSaved={(message) => {
              say(message);
              setEditing(null);
              void reload();
            }}
          />
        )}
      </Dialog>
      {deleting && deleting.product_count > 0 ? (
        <Dialog
          open
          onClose={() => setDeleting(null)}
          title={t("notEmpty")}
          description={t("notEmptyText", { name: deleting.name, count: deleting.product_count })}
        />
      ) : (
        <ConfirmDialog
          open={deleting !== null}
          onClose={() => setDeleting(null)}
          danger
          title={t("deleteCategoryTitle")}
          description={t("deleteCategoryText", { name: deleting?.name ?? "" })}
          confirmLabel={t("deleteCategory")}
          onConfirm={async () => {
            await request(`manage/categories/${deleting?.id}`, "DELETE");
            say(t("categoryDeleted"));
            void reload();
          }}
        />
      )}
    </div>
  );
};

const CategoryForm = ({ category, onSaved }: { category?: ManagedCategory; onSaved: (message: string) => void }) => {
  const t = useTranslations("platform.products");
  const form = useForm({ name: category?.name ?? "", icon: category?.icon ?? "other", reduced_vat: category?.reduced_vat ?? false });
  const vat = useTranslations("aftersales.owner");
  const save = form.submit(async () => {
    await request(
      category ? `manage/categories/${category.id}` : "manage/categories",
      category ? "PATCH" : "POST",
      form.values
    );
    onSaved(category ? t("categorySaved") : t("categoryAdded"));
  });
  return (
    <form method="post" onSubmit={save} noValidate className="flex flex-col gap-5">
      <TextField
        label={t("name")}
        maxLength={100}
        value={form.values.name}
        onChange={(name) => form.set({ name })}
        error={form.fields.name}
      />
      <SelectField
        label={t("icon")}
        value={form.values.icon}
        onChange={(icon) => form.set({ icon: icon as ManagedCategory["icon"] })}
        error={form.fields.icon}
      >
        {ICONS.map((value) => <option key={value} value={value}>{t(`icons.${value}`)}</option>)}
      </SelectField>
      <CheckField label={vat("categoryReduced")} checked={form.values.reduced_vat} onChange={(reduced_vat) => form.set({ reduced_vat })} />
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div><Button type="submit" busy={form.busy}>{category ? t("saveCategory") : t("addCategory")}</Button></div>
    </form>
  );
};

export default CategoriesPage;
