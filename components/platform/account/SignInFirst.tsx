"use client";

import { withNext } from "@/lib/platform/paths";
import { useEffect } from "react";

/** Sends signed-out visitors to sign in, and back to this page afterwards. */
const SignInFirst = () => {
  useEffect(() => {
    window.location.replace(withNext("/login", window.location.pathname + window.location.search));
  }, []);
  return <p role="status" className="p-8">Taking you to sign in…</p>;
};

export default SignInFirst;
