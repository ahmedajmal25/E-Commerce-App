"use client";

import { useTranslations } from "next-intl";
import type { ManagedProduct } from "@/lib/manage-types";
import { fullName } from "@/lib/platform/format";
import { request } from "@/lib/platform/request";
import { ConfirmDialog } from "../ui/Dialog";
import { useToaster } from "../ui/Toaster";

interface Props {
  product: ManagedProduct | null;
  onClose: () => void;
  onDeleted: () => void;
}

const DeleteProductDialog = ({ product, onClose, onDeleted }: Props) => {
  const t = useTranslations("platform.products");
  const { say } = useToaster();
  const name = product && fullName(product);
  return (
    <ConfirmDialog
      open={product !== null}
      onClose={onClose}
      danger
      title={t("deleteTitle")}
      description={t("deleteText", { name: name ?? "" })}
      confirmLabel={t("deleteConfirm")}
      onConfirm={async () => {
        await request(`manage/products/${product?.id}`, "DELETE");
        say(t("deleted", { name: name ?? "" }));
        onDeleted();
      }}
    />
  );
};

export default DeleteProductDialog;
