"use client";

import Button from "@/components/form/Button";
import { buttonStyles } from "@/components/form/buttonStyles";
import Message, { Loading } from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";

const RequireUser = ({ children }: { children: React.ReactNode }) => {
  const t = useTranslations("shop");
  const { user, loadError, reload } = useStore();
  const path = usePathname();

  if (user) return children;
  if (user === null) {
    return (
      <Message title={t("account.signInFirst")}>
        <Link href={`/login?next=${encodeURIComponent(path)}`} className={buttonStyles()}>{t("common.signIn")}</Link>
        <p>{t.rich("account.withoutAccount", { link: (chunks) => <Link href="/orders" className="link">{chunks}</Link> })}</p>
      </Message>
    );
  }
  if (loadError) {
    return (
      <Message title={t("account.failed")}>
        <Button onClick={reload}>{t("common.tryAgain")}</Button>
      </Message>
    );
  }
  return <Loading />;
};

export default RequireUser;
