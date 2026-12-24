import type { Category } from "@/lib/types";
import Link from "next/link";
import React from "react";

interface Props {
  shopName: string;
  description: string;
  categories: Category[];
}

const Footer = ({ shopName, description, categories }: Props) => {
  return (
    <footer className="bg-black text-white w-full py-16">
      <div className="flex justify-between items-start main-max-width mx-auto padding-x flex-wrap gap-10 max-md:justify-center">
        <div className="flex flex-col gap-6 w-[500px]">
          <p className="text-3xl font-bold text-white">{shopName}</p>
          <p className="text-[15px] text-gray-400 leading-[1.6]">{description}</p>
        </div>

        <FooterLinks
          title="Quick Links"
          links={[
            ["Home", "/"],
            ["All Products", "/products"],
            ["Cart", "/cart"],
            ["My Orders", "/profile"],
          ]}
        />
        <FooterLinks
          title="Categories"
          links={categories.map(({ name, slug }) => [name, `/categories/${slug}`])}
        />
      </div>

      <div className="text-center text-gray-400 text-sm mt-12">
        © {new Date().getFullYear()} {shopName}. All rights reserved.
      </div>
    </footer>
  );
};

const FooterLinks = ({ title, links }: { title: string; links: [string, string][] }) => (
  <div className="flex flex-col gap-5">
    <h2 className="text-lg font-semibold">{title}</h2>
    <ul className="text-gray-400 space-y-3">
      {links.map(([name, href]) => (
        <li key={href}>
          <Link href={href} className="hover:text-white transition">{name}</Link>
        </li>
      ))}
    </ul>
  </div>
);

export default Footer;
