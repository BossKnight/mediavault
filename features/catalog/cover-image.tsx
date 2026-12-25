import Image from "next/image";
import { providerImageLoader } from "@/lib/covers";

interface CoverImageProps {
  src: string;
  sizes: string;
  className?: string;
  priority?: boolean;
  // Must be listed under `images.qualities` in next.config.mjs.
  quality?: 75 | 90;
  onError?: () => void;
}

/** Fills its (relatively positioned) parent with a provider's cover, at the size the screen needs. */
export function CoverImage({ src, ...imageProps }: CoverImageProps) {
  return <Image src={src} alt="" fill loader={providerImageLoader(src)} {...imageProps} />;
}
