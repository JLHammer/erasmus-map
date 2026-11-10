import { ImageIcon } from "@sanity/icons/Image";
import { defineField, defineType } from "sanity";

import { requireDanish } from "../lib/languages";

/**
 * An image with a title and an author, as drawSQL's image table. The uploaded file
 * replaces `filename`, and arrays of photos replace the join tables. The frontend
 * also uses the title as the image's alt text.
 */
export const photo = defineType({
  name: "photo",
  title: "Billede",
  type: "image",
  icon: ImageIcon,
  options: { hotspot: true },
  fields: [
    defineField({
      name: "title",
      title: "Titel",
      description: "Beskriv kort, hvad billedet viser. Bruges også som alternativ tekst.",
      type: "internationalizedArrayString",
      validation: (rule) => rule.required().custom(requireDanish),
    }),
    defineField({
      name: "author",
      title: "Fotograf",
      description: "Hvem har taget billedet? Vises som kreditering.",
      type: "string",
    }),
  ],
});
