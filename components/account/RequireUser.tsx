"use client";

import Button from "@/components/form/Button";
import { buttonStyles } from "@/components/form/buttonStyles";
import Message, { Loading } from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import Link from "next/link";
import { usePathname } from "next/navigation";

const RequireUser = ({ children }: { children: React.ReactNode }) => {
  const { user, loadError, reload } = useStore();
  const path = usePathname();

  if (user) return children;
  if (user === null) {
    return (
      <Message title="Sign in to see your account">
        <Link href={`/login?next=${encodeURIComponent(path)}`} className={buttonStyles()}>Sign in</Link>
        <p>Ordered without an account? <Link href="/orders" className="link">Find your order</Link></p>
      </Message>
    );
  }
  if (loadError) {
    return (
      <Message title="We couldn't load your account">
        <Button onClick={reload}>Try again</Button>
      </Message>
    );
  }
  return <Loading />;
};

export default RequireUser;
