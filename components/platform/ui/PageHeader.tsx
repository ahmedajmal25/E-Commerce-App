import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

interface Props {
  title: string;
  back?: { href: string; label: string };
  children?: ReactNode;
}

/** A page's title with its actions beside it. */
const PageHeader = ({ title, back, children }: Props) => (
  <header className="mb-6">
    {back && (
      <Link href={back.href} className="link mb-2 inline-flex items-center gap-1 py-1">
        <ChevronLeft aria-hidden className="size-4" />
        {back.label}
      </Link>
    )}
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <h1 className="display min-w-0 text-[1.625rem] [overflow-wrap:anywhere]">{title}</h1>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  </header>
);

export default PageHeader;
