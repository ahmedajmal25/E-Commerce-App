"use client";

import { cn } from "@/lib/utils";
import Image from "next/image";
import { useState } from "react";

interface Props {
  name: string;
  logo: string;
  large?: boolean;
  /** Puts the logo on white, for when what's behind it is coloured. */
  plate?: boolean;
}

/** The logo, or the name set like a shop sign when there isn't one that works. */
const ShopName = ({ name, logo, large, plate }: Props) => {
  const [broken, setBroken] = useState(false);
  return logo && !broken ? (
    <Image
      src={logo}
      alt={name}
      width={220}
      height={48}
      unoptimized
      priority
      onError={() => setBroken(true)}
      className={cn(
        "h-10 w-auto max-w-40 object-contain sm:max-w-56",
        large ? "lg:h-16" : "object-left lg:h-12",
        plate && "rounded-shop bg-white p-1"
      )}
    />
  ) : (
    <span className={cn("sign line-clamp-2", large ? "text-2xl sm:text-3xl lg:text-5xl" : "text-lg sm:text-2xl")}>
      {name}
    </span>
  );
};

export default ShopName;
