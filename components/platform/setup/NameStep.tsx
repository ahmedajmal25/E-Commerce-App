"use client";

import type { ShopSettings } from "@/lib/manage-types";
import { suggestAddress } from "@/lib/platform/paths";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useState } from "react";
import Button from "../ui/Button";
import { TextField } from "../ui/Field";
import Notice from "../ui/Notice";
import { useAddressCheck } from "./useAddressCheck";
import type { Sketch } from "./SetupFlow";

interface Props {
  shop: ShopSettings | null;
  host: string;
  sketch: Sketch;
  onSketch: (changes: Partial<Sketch>) => void;
  onDone: (shop: ShopSettings) => void;
}

const NameStep = ({ shop, host, sketch, onSketch, onDone }: Props) => {
  // null while the address still follows the name.
  const [typed, setTyped] = useState<string | null>(null);
  const slug = shop?.slug ?? typed ?? suggestAddress(sketch.name);
  const check = useAddressCheck(shop ? "" : slug);
  const form = useForm({});

  const save = form.submit(async () => {
    const name = sketch.name.trim();
    if (shop) {
      onDone(await request<ShopSettings>("manage/shop", "PATCH", { name }));
      return;
    }
    try {
      onDone(await request<ShopSettings>("manage/shop", "POST", { name, slug, accent: sketch.accent }));
    } catch (error) {
      // Made in another tab, or the first answer never arrived: carry on with that one.
      const existing = await request<ShopSettings>("manage/shop").catch(() => null);
      if (!existing) throw error;
      onDone(existing);
    }
  });

  const problem = form.fields.slug || check?.problem;

  return (
    <form method="post" onSubmit={save} noValidate className="flex flex-col gap-6">
      <TextField
        label="Shop name"
        maxLength={60}
        autoComplete="off"
        value={sketch.name}
        onChange={(name) => onSketch({ name })}
        error={form.fields.name}
        hint="It goes on the sign, in emails and on receipts. You can change it later."
      />
      {shop ? (
        <div>
          <p className="font-semibold">Web address</p>
          <p className="mt-1 [overflow-wrap:anywhere]">{shop.url.replace(/^https?:\/\//, "")}</p>
          <p className="mt-1 text-[0.9375rem] text-(--muted-ink)">
            This stays the same for as long as you have the shop.
          </p>
        </div>
      ) : (
        <div>
          <TextField
            label="Web address"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={40}
            value={slug}
            onChange={(value) => setTyped(value.toLowerCase().replace(/[\s_]/g, "-"))}
            error={problem}
          />
          <p aria-live="polite" className="mt-3 rounded-md bg-(--ground) px-4 py-3">
            <span className="font-semibold [overflow-wrap:anywhere]">{slug || "your-shop"}.{host}</span>
            <span className="block text-[0.9375rem] text-(--muted-ink)">
              {!slug
                ? "This is where customers will find you."
                : check
                  ? check.available
                    ? "This address is free."
                    : "Try something a little different."
                  : "Checking whether it's free…"}
            </span>
          </p>
          <p className="mt-3 font-medium">
            Choose with care: the address can&apos;t be changed once the shop is made.
          </p>
        </div>
      )}
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div>
        <Button type="submit" busy={form.busy} disabled={check?.available === false}>
          {shop ? "Save and continue" : "Make my shop"}
        </Button>
      </div>
    </form>
  );
};

export default NameStep;
