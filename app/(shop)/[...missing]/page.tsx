import { notFound } from "next/navigation";

/** Unknown addresses get the shop's own "not found" page, with its header and footer. */
export default function MissingPage() {
  notFound();
}
