import AccountShell from "@/components/platform/account/AccountShell";
import ResetPasswordForm from "@/components/platform/account/ResetPasswordForm";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "New password" };

export default function Page() {
  return (
    <AccountShell title="Choose a new password">
      <ResetPasswordForm />
    </AccountShell>
  );
}
