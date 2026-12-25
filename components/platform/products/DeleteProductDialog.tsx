"use client";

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
  const { say } = useToaster();
  const name = product && fullName(product);
  return (
    <ConfirmDialog
      open={product !== null}
      onClose={onClose}
      danger
      title="Delete this product?"
      description={`${name} and its reviews are gone for good. Past orders keep their details. To take it off sale for a while, hide it instead.`}
      confirmLabel="Delete product"
      onConfirm={async () => {
        await request(`manage/products/${product?.id}`, "DELETE");
        say(`${name} deleted`);
        onDeleted();
      }}
    />
  );
};

export default DeleteProductDialog;
