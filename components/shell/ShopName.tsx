"use client";

import { cn } from "@/lib/utils";
import Image from "next/image";
import { useState } from "react";

/** The logo, or the name set like a shop sign when there isn't one that works. */
const ShopName = ({ name, logo, className }: { name: string; logo: string; className?: string }) => {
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
      className={cn("h-10 w-auto max-w-40 object-contain object-left sm:h-12 sm:max-w-56", className)}
    />
  ) : (
    <span className={cn("sign line-clamp-2 text-lg sm:text-2xl", className)}>{name}</span>
  );
};

export default ShopName;
