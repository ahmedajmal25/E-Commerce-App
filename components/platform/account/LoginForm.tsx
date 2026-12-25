"use client";

import { useTranslations } from "next-intl";
import { leaveFor, withNext } from "@/lib/platform/paths";
import Link from "next/link";
import SignInFields from "./SignInFields";

const LoginForm = ({ next }: { next: string }) => {
  const t = useTranslations("platform.account");
  return (
  <div className="mt-7">
    <SignInFields
      // A full load, so that nothing from the signed-out visit lingers.
      onSignedIn={(user) =>
        leaveFor(next || (user.has_shop ? "/dashboard" : "/start"))
      }
    />
    <div className="mt-7 flex flex-col gap-3 border-t border-(--line) pt-6">
      <p>
        <Link href="/forgot-password" className="link">{t("forgot")}</Link>
      </p>
      <p>
        {t("noAccount")} <Link href={withNext("/register", next)} className="link">{t("createOne")}</Link>
      </p>
      <p className="text-(--muted-ink)">
        {t("sameAccount")}
      </p>
    </div>
  </div>
  );
};

export default LoginForm;
