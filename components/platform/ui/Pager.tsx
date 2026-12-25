import Button from "./Button";

const PAGE_SIZE = 20; // Set in OwnerView.page in the API.

interface Props {
  page: number;
  count: number;
  onPage: (page: number) => void;
}

const Pager = ({ page, count, onPage }: Props) => {
  const pages = Math.ceil(count / PAGE_SIZE);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 border-t border-(--line) px-4 py-3">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </Button>
      <span aria-live="polite">Page {page} of {pages}</span>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </Button>
    </nav>
  );
};

export default Pager;
