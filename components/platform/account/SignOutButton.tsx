"use client";

import { useTranslations } from "next-intl";
import { api } from "@/lib/client";
import { leaveFor } from "@/lib/platform/paths";
import { useState } from "react";
import { useToaster } from "../ui/Toaster";

const SignOutButton = ({ className }: { className?: string }) => {
  const t = useTranslations("platform.account");
  const { sayError } = useToaster();
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api("auth/logout", "POST");
      await leaveFor("/");
    } catch (error) {
      sayError(error);
    }
    setBusy(false);
  };

  return (
    <button type="button" onClick={signOut} className={className}>
      {t("signOut")}
    </button>
  );
};

export default SignOutButton;
