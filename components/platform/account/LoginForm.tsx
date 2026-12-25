"use client";

import { leaveFor, withNext } from "@/lib/platform/paths";
import Link from "next/link";
import SignInFields from "./SignInFields";

const LoginForm = ({ next }: { next: string }) => (
  <div className="mt-7">
    <SignInFields
      // A full load, so that nothing from the signed-out visit lingers.
      onSignedIn={(user) =>
        leaveFor(next || (user.has_shop ? "/dashboard" : "/start"))
      }
    />
    <div className="mt-7 flex flex-col gap-3 border-t border-(--line) pt-6">
      <p>
        <Link href="/forgot-password" className="link">Forgot your password?</Link>
      </p>
      <p>
        No account yet? <Link href={withNext("/register", next)} className="link">Create one</Link>
      </p>
      <p className="text-(--muted-ink)">
        If you&apos;ve ever made an account in a shop here, the same email and password work.
      </p>
    </div>
  </div>
);

export default LoginForm;
