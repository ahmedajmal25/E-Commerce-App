import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { Messages } from "next-intl";

/** For pages whose metadata is only a title. */
export const pageTitle = (key: keyof Messages["shop"]["titles"], extra?: Metadata) =>
  async (): Promise<Metadata> => ({ title: (await getTranslations("shop.titles"))(key), ...extra });
