"use client";

import { useFilters } from "@/lib/platform/useFilters";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import Pager from "../platform/ui/Pager";
import { Empty, LoadFailed, LoadingRows } from "../platform/ui/States";

interface Props<T> {
  path: string;
  empty: string;
  children: (rows: T[], reload: () => Promise<void>) => ReactNode;
}

/** A panel with one page of an API list, and the way to the next. */
function Paged<T>({ path, empty, children }: Props<T>) {
  const { page, setFilters } = useFilters();
  const url = `${path}${path.includes("?") ? "&" : "?"}page=${page}`;
  const { data, error, loading, reload } = useLoad<Page<T>>(url);

  if (error) {
    return <LoadFailed error={error} onRetry={() => (page > 1 ? setFilters({ page: "" }) : reload())} />;
  }
  return (
    <div className={cn("panel transition-opacity", loading && data && "opacity-50")} aria-busy={loading}>
      {!data ? (
        <LoadingRows />
      ) : !data.count ? (
        <Empty title={empty} />
      ) : (
        <>
          {children(data.results, reload)}
          <Pager page={page} count={data.count} onPage={(next) => setFilters({ page: String(next) })} />
        </>
      )}
    </div>
  );
}

export default Paged;
