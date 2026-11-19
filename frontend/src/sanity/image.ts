import { createImageUrlBuilder, type SanityImageSource } from "@sanity/image-url";

import { sanityClient } from "./client";

const builder = createImageUrlBuilder(sanityClient);

/**
 * A URL builder for a Sanity image, e.g. imageUrl(photo).width(800).url(). It
 * applies the editor's crop and hotspot, and serves WebP or AVIF when the browser
 * supports them.
 */
export function imageUrl(source: SanityImageSource) {
  return builder.image(source).auto("format");
}
