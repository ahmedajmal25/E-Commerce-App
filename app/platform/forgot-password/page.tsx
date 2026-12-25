import AccountShell from "@/components/platform/account/AccountShell";
import ForgotPasswordForm from "@/components/platform/account/ForgotPasswordForm";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Forgot password" };

export default function Page() {
  return (
    <AccountShell title="Forgot your password?">
      <ForgotPasswordForm />
    </AccountShell>
  );
}
