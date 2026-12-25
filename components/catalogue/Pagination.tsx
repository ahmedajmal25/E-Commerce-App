import { buttonStyles } from "@/components/form/buttonStyles";
import LinkProgress from "@/components/store/LinkProgress";
import { PAGE_SIZE } from "@/lib/api";
import Link from "next/link";
import { listingHref, type Listing } from "./listing";

const Pagination = ({ listing, count }: { listing: Listing; count: number }) => {
  const { page } = listing;
  const pages = Math.ceil(count / PAGE_SIZE);
  if (pages <= 1) return null;

  const link = (page: number, label: string, rel: string) => (
    <Link className={buttonStyles({ look: "plain" })} rel={rel} href={listingHref({ ...listing, page })}>
      {label}
      <LinkProgress />
    </Link>
  );
  return (
    <nav aria-label="Pages" className="mt-14 flex items-center justify-center gap-5">
      {page > 1 && link(page - 1, "Previous", "prev")}
      <span className="tabular-nums">Page {page} of {pages}</span>
      {page < pages && link(page + 1, "Next", "next")}
    </nav>
  );
};

export default Pagination;
