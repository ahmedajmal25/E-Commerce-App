import Message from "@/components/store/Message";
import Link from "next/link";

export default function NotFound() {
  return (
    <Message title="We couldn't find that page.">
      <Link href="/products" className="default-btn">Browse products</Link>
    </Message>
  );
}
