"use client";

import { errorMessage } from "@/lib/client";
import { leaveFor } from "@/lib/platform/paths";
import { currentUser, request } from "@/lib/platform/request";
import type { User } from "@/lib/types";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import SignInFields from "../account/SignInFields";
import Button from "../ui/Button";
import Notice from "../ui/Notice";

// Kept while the person creates an account, which leaves this page.
const KEPT = "invitation";

interface Invitation {
  shop: string;
  email: string;
  role_label: string;
}

const InvitationPage = () => {
  const t = useTranslations("business.invite");
  const [token, setToken] = useState<string>();
  const [invitation, setInvitation] = useState<Invitation>();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (token: string) => {
    try {
      setUser(await currentUser());
      setInvitation(await request<Invitation>("invitation", "POST", { token }));
    } catch (error) {
      setError(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    // After a "#", so it never reaches server logs.
    const found = window.location.hash.slice(1) || sessionStorage.getItem(KEPT) || "";
    if (found) sessionStorage.setItem(KEPT, found);
    setToken(found);
    if (found) void load(found);
  }, [load]);

  const accept = async () => {
    setBusy(true);
    setError("");
    try {
      await request("invitation/accept", "POST", { token });
      sessionStorage.removeItem(KEPT);
      leaveFor("/dashboard");
    } catch (error) {
      setError(errorMessage(error));
      setBusy(false);
    }
  };

  const signOut = async () => {
    await request("auth/logout", "POST").catch(() => {});
    setUser(null);
  };

  if (token === "") return <Notice className="mt-6">{t("none")}</Notice>;
  return (
    <div className="mt-6 flex flex-col gap-5">
      {error && <Notice tone="error">{error}</Notice>}
      {invitation && (
        <>
          <p>{t("text", { shop: invitation.shop, role: invitation.role_label })}</p>
          {!user ? (
            <>
              <p className="font-semibold">{t("signIn", { email: invitation.email })}</p>
              <SignInFields email={invitation.email} onSignedIn={(next) => setUser(next)} />
              <Link href="/register?next=/invitation" className="link">{t("newHere")}</Link>
            </>
          ) : user.email === invitation.email ? (
            <div><Button busy={busy} onClick={accept}>{t("accept")}</Button></div>
          ) : (
            <>
              <Notice tone="warning">{t("wrong", { email: user.email })}</Notice>
              <div><Button variant="secondary" onClick={signOut}>{t("signOut")}</Button></div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default InvitationPage;
