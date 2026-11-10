import { BookIcon } from "@sanity/icons/Book";
import { defineField, defineType } from "sanity";

import { danish, requireDanish } from "../lib/languages";

/** A study programme at Techcollege (uddannelse), e.g. Webudvikler. Each activity belongs to one. */
export const education = defineType({
  name: "education",
  title: "Uddannelse",
  type: "document",
  icon: BookIcon,
  fields: [
    defineField({
      name: "name",
      title: "Navn",
      type: "internationalizedArrayString",
      validation: (rule) => rule.required().custom(requireDanish),
    }),
    defineField({
      name: "description",
      title: "Beskrivelse",
      type: "internationalizedArrayText",
    }),
  ],
  preview: {
    select: { name: "name" },
    prepare: ({ name }) => ({ title: danish(name) }),
  },
});
