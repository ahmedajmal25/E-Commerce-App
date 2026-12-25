"use client";

import { useRouter } from "next/navigation";
import { useShop } from "../ShopContext";
import PageHeader from "../ui/PageHeader";
import { useToaster } from "../ui/Toaster";
import ProductImport from "./ProductImport";

const ImportPage = () => {
  const router = useRouter();
  const { shop } = useShop();
  const { say } = useToaster();
  return (
    <div className="max-w-3xl">
      <PageHeader title="Upload products" back={{ href: "/dashboard/products", label: "Products" }} />
      <p className="mb-5 max-w-prose">
        Add many products at once, or change many: download your products as CSV, edit prices or stock
        in a spreadsheet, and upload the file here again.
      </p>
      <div className="panel p-5 sm:p-7">
        <ProductImport
          currency={shop.currency}
          onImported={(summary) => {
            say(summary);
            router.push("/dashboard/products");
          }}
        />
      </div>
    </div>
  );
};

export default ImportPage;
