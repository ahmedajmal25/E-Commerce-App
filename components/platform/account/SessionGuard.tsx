"use client";

import { useTranslations } from "next-intl";
import { setSignInPrompt } from "@/lib/platform/request";
import type { User } from "@/lib/types";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Dialog from "../ui/Dialog";
import SignInFields from "./SignInFields";

/**
 * When the session has run out, asks for the password on top of the page.
 * The page stays as it is, so nothing typed is lost, and the request that
 * failed is sent again.
 */
const SessionGuard = ({ user, children }: { user: User; children: ReactNode }) => {
  const t = useTranslations("platform.account");
  const signedOut = useTranslations("platform.common")("signedOut");
  const [open, setOpen] = useState(false);
  const answer = useRef<(signedIn: boolean) => void>(undefined);

  useEffect(() => {
    setSignInPrompt(
      () =>
        new Promise((resolve) => {
          answer.current = resolve;
          setOpen(true);
        }),
      signedOut
    );
    return () => setSignInPrompt(null);
  }, [signedOut]);

  const finish = (signedIn: boolean) => {
    setOpen(false);
    answer.current?.(signedIn);
  };

  return (
    <>
      {children}
      <Dialog
        open={open}
        onClose={() => finish(false)}
        title={t("signedOut")}
        description={t("signedOutText")}
      >
        <SignInFields
          email={user.email}
          onSignedIn={(next) => {
            // Someone else signed in: this page belongs to the previous person.
            if (next.id === user.id) finish(true);
            else window.location.assign("/dashboard");
          }}
        />
      </Dialog>
    </>
  );
};

export default SessionGuard;
