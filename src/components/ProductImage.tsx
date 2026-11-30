import Image from "next/image";
import { BagIcon } from "./Icons";

/** Product photo, or a neutral placeholder when the owner hasn't added one yet. */
export function ProductImage({ imageId, alt, sizes, priority }: { imageId?: number; alt: string; sizes: string; priority?: boolean }) {
  if (!imageId) {
    return (
      <div className="flex aspect-square w-full items-center justify-center bg-slate-100 text-slate-400">
        <BagIcon className="h-12 w-12" />
        <span className="sr-only">No photo yet</span>
      </div>
    );
  }
  return (
    <div className="relative aspect-square w-full bg-slate-50">
      <Image src={`/api/product-images/${imageId}`} alt={alt} fill sizes={sizes} className="object-contain" priority={priority} />
    </div>
  );
}
