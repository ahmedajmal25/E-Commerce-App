"use client";

import type { ManagedOrder } from "@/lib/manage-types";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import Button from "../ui/Button";
import Dialog from "../ui/Dialog";
import { TextField } from "../ui/Field";
import Notice from "../ui/Notice";

interface Props {
  open: boolean;
  onClose: () => void;
  path: string;
  customer: string;
  onShipped: (order: ManagedOrder) => void;
}

const ShipDialog = ({ open, onClose, path, customer, onShipped }: Props) => {
  const form = useForm({ tracking_number: "", tracking_url: "" });
  const { values, set, fields } = form;

  const ship = form.submit(async () => {
    onShipped(await request<ManagedOrder>(path, "POST", values));
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Mark as shipped"
      description={`${customer} gets an email with whatever you fill in here.`}
    >
      <form method="post" onSubmit={ship} noValidate className="flex flex-col gap-5">
        <TextField
          label="Tracking number"
          optional
          maxLength={100}
          autoComplete="off"
          value={values.tracking_number}
          onChange={(tracking_number) => set({ tracking_number })}
          error={fields.tracking_number}
        />
        <TextField
          label="Tracking link"
          optional
          type="url"
          maxLength={500}
          autoComplete="off"
          placeholder="https://"
          hint="The carrier's page for this parcel."
          value={values.tracking_url}
          onChange={(tracking_url) => set({ tracking_url })}
          error={fields.tracking_url}
        />
        {form.error && <Notice tone="error">{form.error}</Notice>}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>Not yet</Button>
          <Button type="submit" busy={form.busy}>Mark as shipped</Button>
        </div>
      </form>
    </Dialog>
  );
};

export default ShipDialog;
