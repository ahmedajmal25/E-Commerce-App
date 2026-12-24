import { PAGE_SIZE } from "@/lib/api";
import Link from "next/link";

interface Props {
  path: string;
  page: number;
  count: number;
  query?: string;
}

const Pagination = ({ path, page, count, query }: Props) => {
  const pages = Math.ceil(count / PAGE_SIZE);
  if (pages <= 1) return null;
  const link = (page: number) =>
    `${path}?${new URLSearchParams({ ...(query && { query }), page: String(page) })}`;

  return (
    <nav aria-label="Pages" className="flex-center gap-6 my-8">
      {page > 1 && <Link className="nav-btn" href={link(page - 1)}>Previous</Link>}
      <span className="text-gray-600">Page {page} of {pages}</span>
      {page < pages && <Link className="nav-btn" href={link(page + 1)}>Next</Link>}
    </nav>
  );
};

export default Pagination;
