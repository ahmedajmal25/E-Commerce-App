"use client";

import Message from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import Link from "next/link";
import { usePathname } from "next/navigation";

const RequireUser = ({ children }: { children: React.ReactNode }) => {
  const { user, loadError, reload } = useStore();
  const path = usePathname();

  if (user) return children;
  if (user === null) {
    return (
      <Message title="Please sign in to continue.">
        <Link href={`/login?next=${encodeURIComponent(path)}`} className="default-btn">
          Sign in
        </Link>
      </Message>
    );
  }
  if (loadError) {
    return (
      <Message title="We couldn't load your account.">
        <button className="default-btn" onClick={reload}>Try again</button>
      </Message>
    );
  }
  return <Message title="Loading…" />;
};

export default RequireUser;
