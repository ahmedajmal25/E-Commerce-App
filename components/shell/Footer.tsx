import type { Category, Shop } from "@/lib/types";
import Link from "next/link";
import DeliveryCost from "../store/DeliveryCost";

const Footer = ({ shop, categories }: { shop: Shop; categories: Category[] }) => (
  <footer className="mt-24 border-t-8 border-brand bg-wash">
    <div className="container-shop grid gap-x-12 gap-y-10 py-12 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1.5fr]">
      <div className="max-w-md space-y-4 sm:max-lg:col-span-2">
        <p className="sign text-2xl">{shop.name}</p>
        {shop.description && <p className="whitespace-pre-line">{shop.description}</p>}
        {shop.contact_email && (
          <p>
            Questions? Write to{" "}
            <a href={`mailto:${shop.contact_email}`} className="link break-all">{shop.contact_email}</a>
          </p>
        )}
      </div>

      <nav aria-label="Footer">
        <h2 className="mb-2 font-semibold">Shop</h2>
        <ul>
          <FooterLink href="/products">All products</FooterLink>
          {categories.length > 1 && categories.slice(0, 8).map(({ slug, name }) => (
            <FooterLink key={slug} href={`/categories/${slug}`}>{name}</FooterLink>
          ))}
        </ul>
      </nav>

      <div className="space-y-6">
        <div>
          <h2 className="mb-2 font-semibold">Orders and delivery</h2>
          <p><DeliveryCost shop={shop} /></p>
          <ul>
            <FooterLink href="/orders">Find an order</FooterLink>
          </ul>
        </div>
        {shop.returns_policy && (
          <div id="returns">
            <h2 className="mb-2 font-semibold">Returns</h2>
            <p className="max-w-prose whitespace-pre-line">{shop.returns_policy}</p>
          </div>
        )}
      </div>
    </div>
    <p className="container-shop pb-8 text-sm text-ink-soft">© {new Date().getFullYear()} {shop.name}</p>
  </footer>
);

const FooterLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <li><Link href={href} className="inline-block py-1 hover:underline">{children}</Link></li>
);

export default Footer;
