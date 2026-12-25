"use client";

import Image from "next/image";
import { useState } from "react";
import CategoryIcon from "./CategoryIcon";

interface Props {
  src: string;
  alt: string;
  /** The category's icon, for products without a photo. */
  icon?: string;
  sizes?: string;
  priority?: boolean;
}

/** Fills its parent, which must be `relative`. */
const ProductImage = ({ src, alt, icon = "", sizes = "100px", priority }: Props) => {
  const [broken, setBroken] = useState("");
  if (!src || src === broken) {
    return (
      <span className="absolute inset-0 grid place-items-center bg-brand-soft">
        <CategoryIcon icon={icon} className="size-3/10 max-w-28 stroke-[0.8] text-brand-text" />
      </span>
    );
  }
  return (
    <Image
      // It can fail before React is there to hear about it.
      ref={(image) => {
        if (image?.complete && !image.naturalWidth) setBroken(src);
      }}
      onError={() => setBroken(src)}
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      // CSV imports can point at any website, but the optimizer needs a fixed
      // list of allowed ones, so only the shop's own photos are resized.
      unoptimized={!src.startsWith("/")}
      className="bg-tile object-cover"
    />
  );
};

export default ProductImage;
