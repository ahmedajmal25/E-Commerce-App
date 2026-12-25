import { cn } from "@/lib/utils";
import { ImageIcon } from "lucide-react";

/** A small square product picture, or a placeholder. */
const Thumb = ({ src, className }: { src: string; className?: string }) => (
  <div className={cn("grid size-12 flex-none place-items-center overflow-hidden rounded-md bg-(--ground)", className)}>
    {src ? (
      // eslint-disable-next-line @next/next/no-img-element -- any address the owner entered
      <img src={src} alt="" loading="lazy" className="size-full object-cover" />
    ) : (
      <ImageIcon aria-hidden className="size-5 text-(--muted-ink)" />
    )}
  </div>
);

export default Thumb;
