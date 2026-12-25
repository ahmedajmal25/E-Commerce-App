"use client";

import { cn } from "@/lib/utils";
import Image from "next/image";
import { useState } from "react";

/** A logo this much wider than it's high has the name written in it. */
const WORDMARK = 2;

interface Props {
  name: string;
  logo: string;
  large?: boolean;
}

/** The logo with the shop's name beside it, unless the logo already says it. */
const ShopName = ({ name, logo, large }: Props) => {
  const [broken, setBroken] = useState(false);
  const [saysName, setSaysName] = useState(false);
  const measure = ({ naturalWidth, naturalHeight }: HTMLImageElement) => setSaysName(naturalWidth >= naturalHeight * WORDMARK);
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", large && "flex-col gap-5")}>
      {logo && !broken && (
        <Image
          // It can load before React is there to hear about it.
          ref={(image) => {
            if (image?.complete && image.naturalWidth) measure(image);
          }}
          src={logo}
          alt={saysName ? name : ""}
          width={220}
          height={48}
          unoptimized
          priority
          onLoad={(event) => measure(event.currentTarget)}
          onError={() => setBroken(true)}
          className={cn("h-9 w-auto max-w-36 shrink-0 rounded-shop object-contain sm:h-10 sm:max-w-52", large && "h-20 sm:h-24 sm:max-w-80")}
        />
      )}
      {(!saysName || broken) && (
        <span
          className={cn(
            "sign min-w-0",
            large ? "text-4xl sm:text-6xl" : name.length > 40 ? "line-clamp-3 text-sm sm:text-[0.9375rem]" : name.length > 24 ? "line-clamp-2 text-base sm:text-lg" : "line-clamp-2 text-lg sm:text-[1.375rem]"
          )}
        >
          {name}
        </span>
      )}
    </span>
  );
};

export default ShopName;
