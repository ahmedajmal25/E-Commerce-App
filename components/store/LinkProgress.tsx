"use client";

import { useLinkStatus } from "next/link";

/** Goes inside a <Link>, and shows a loading bar while its page is on the way. */
const LinkProgress = () => {
  const { pending } = useLinkStatus();
  return pending ? <span className="loading-bar" aria-hidden /> : null;
};

export default LinkProgress;
