"use client";

import type { ManagedCategory } from "@/lib/manage-types";
import { plural } from "@/lib/platform/format";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useLoad } from "@/lib/platform/useLoad";
import { useState } from "react";
import Button from "../ui/Button";
import Dialog, { ConfirmDialog } from "../ui/Dialog";
import { SelectField, TextField } from "../ui/Field";
import Notice from "../ui/Notice";
import PageHeader from "../ui/PageHeader";
import { Empty, LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";

const ICONS: { value: ManagedCategory["icon"]; label: string }[] = [
  { value: "other", label: "General" },
  { value: "beauty", label: "Beauty" },
  { value: "books", label: "Books" },
  { value: "clothing", label: "Clothing" },
  { value: "electronics", label: "Electronics" },
  { value: "home", label: "Home" },
  { value: "sports", label: "Sports" },
];

const CategoriesPage = () => {
  const { say } = useToaster();
  const { data, error, reload } = useLoad<ManagedCategory[]>("manage/categories");
  const [editing, setEditing] = useState<ManagedCategory | "new" | null>(null);
  const [deleting, setDeleting] = useState<ManagedCategory | null>(null);

  return (
    <div className="max-w-3xl">
      <PageHeader title="Categories" back={{ href: "/dashboard/products", label: "Products" }}>
        <Button onClick={() => setEditing("new")}>Add category</Button>
      </PageHeader>
      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : (
        <div className="panel">
          {!data ? (
            <LoadingRows />
          ) : !data.length ? (
            <Empty title="No categories yet">
              Categories help customers find their way round. They&apos;re also made for you when you
              add or upload products.
            </Empty>
          ) : (
            <ul className="divide-y divide-(--line)">
              {data.map((category) => (
                <li key={category.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold [overflow-wrap:anywhere]">{category.name}</p>
                    <p className="text-[0.9375rem] text-(--muted-ink)">{plural(category.product_count, "product")}</p>
                  </div>
                  <div className="-mr-2 flex">
                    <Button variant="quiet" aria-label={`Edit ${category.name}`} onClick={() => setEditing(category)}>Edit</Button>
                    <Button variant="quiet" aria-label={`Delete ${category.name}`} onClick={() => setDeleting(category)}>Delete</Button>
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
        title={editing === "new" ? "Add a category" : "Edit category"}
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
          title="This category isn't empty"
          description={`${deleting.name} has ${plural(deleting.product_count, "product")}. Move ${deleting.product_count === 1 ? "it" : "them"} to another category or delete ${deleting.product_count === 1 ? "it" : "them"} first.`}
        />
      ) : (
        <ConfirmDialog
          open={deleting !== null}
          onClose={() => setDeleting(null)}
          danger
          title="Delete this category?"
          description={`${deleting?.name} has no products, so nothing else changes.`}
          confirmLabel="Delete category"
          onConfirm={async () => {
            await request(`manage/categories/${deleting?.id}`, "DELETE");
            say("Category deleted");
            void reload();
          }}
        />
      )}
    </div>
  );
};

const CategoryForm = ({ category, onSaved }: { category?: ManagedCategory; onSaved: (message: string) => void }) => {
  const form = useForm({ name: category?.name ?? "", icon: category?.icon ?? "other" });
  const save = form.submit(async () => {
    await request(
      category ? `manage/categories/${category.id}` : "manage/categories",
      category ? "PATCH" : "POST",
      form.values
    );
    onSaved(category ? "Category saved" : "Category added");
  });
  return (
    <form method="post" onSubmit={save} noValidate className="flex flex-col gap-5">
      <TextField
        label="Name"
        maxLength={100}
        value={form.values.name}
        onChange={(name) => form.set({ name })}
        error={form.fields.name}
      />
      <SelectField
        label="Icon"
        value={form.values.icon}
        onChange={(icon) => form.set({ icon: icon as ManagedCategory["icon"] })}
        error={form.fields.icon}
      >
        {ICONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
      </SelectField>
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div><Button type="submit" busy={form.busy}>{category ? "Save category" : "Add category"}</Button></div>
    </form>
  );
};

export default CategoriesPage;
