"use client";

import type { ManagedProduct, ShopSettings } from "@/lib/manage-types";
import type { List } from "@/lib/platform/useList";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { useTranslations } from "next-intl";
import ListReader from "../list/ListReader";
import ListSave from "../list/ListSave";
import Button from "../ui/Button";
import { useToaster } from "../ui/Toaster";

interface Props {
  list: List;
  shop: ShopSettings | null;
  onDone: () => void;
}

const ListStep = ({ list, shop, onDone }: Props) =>
  shop ? <IntoShop list={list} shop={shop} onDone={onDone} /> : <BeforeShop list={list} onDone={onDone} />;

const BeforeShop = ({ list, onDone }: Omit<Props, "shop">) => {
  const t = useTranslations("platform.setup");
  const ready = Boolean(list.draft && !list.draft.missing_fields.length && list.draft.to_add);
  return (
    <div className="flex flex-col gap-6">
      <ListReader list={list} />
      {ready && (
        <>
          <p className="text-xl">{t("listFirst")}</p>
          <div><Button className="min-h-13 px-6 text-lg" onClick={onDone}>{t("continue")}</Button></div>
        </>
      )}
      {!list.draft && (
        <div className="border-t border-(--line) pt-4">
          <Button variant="quiet" className="-ml-2 text-left" onClick={onDone}>{t("noList")}</Button>
        </div>
      )}
    </div>
  );
};

const IntoShop = ({ list, shop, onDone }: Props & { shop: ShopSettings }) => {
  const t = useTranslations("platform.setup");
  const { say } = useToaster();
  const products = useLoad<Page<ManagedProduct>>("manage/products");
  const count = products.data?.count ?? 0;
  return (
    <div className="flex flex-col gap-6">
      {count > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-(--leaf-soft) p-5">
          <p className="text-xl font-bold">{t("haveProducts", { count })}</p>
          <Button onClick={onDone}>{t("continue")}</Button>
        </div>
      )}
      <ListReader list={list} />
      <ListSave
        list={list}
        currency={shop.currency}
        onSaved={({ added, updated }) => {
          say(t("added", { added, updated }));
          void products.reload();
        }}
      />
      {!count && !list.draft && (
        <Button variant="quiet" className="-ml-2 self-start text-left" onClick={onDone}>{t("noList")}</Button>
      )}
    </div>
  );
};

export default ListStep;
