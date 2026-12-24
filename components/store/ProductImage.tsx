import Image from "next/image";
import CategoryIcon from "./CategoryIcon";

/** Fills its parent, which must be `relative`. Shows an icon if there's no photo. */
const ProductImage = ({ src, alt, icon = "" }: { src: string; alt: string; icon?: string }) =>
  src ? (
    // CSV imports can point at any website, so the optimizer (which needs a
    // fixed list of allowed sites) is skipped.
    <Image src={src} alt={alt} fill unoptimized className="object-cover" />
  ) : (
    <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
      <CategoryIcon icon={icon} className="w-1/3 h-1/3 text-gray-400" />
    </div>
  );

export default ProductImage;
