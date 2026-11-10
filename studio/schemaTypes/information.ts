import { InfoOutlineIcon } from "@sanity/icons/InfoOutline";
import { defineField, defineType } from "sanity";

import { isActiveField } from "../lib/fields";
import { requireDanish } from "../lib/languages";

export const INFORMATION_TITLE = "Om Globaliseringskontoret";

/**
 * The text about the Globalisation Office and Erasmus+. A singleton: there is one
 * document, with the fixed ID 'information', set up in structure.ts.
 */
export const information = defineType({
  name: "information",
  title: INFORMATION_TITLE,
  type: "document",
  icon: InfoOutlineIcon,
  fields: [
    defineField({
      name: "content",
      title: "Tekst",
      type: "internationalizedArrayRichText",
      validation: (rule) => rule.required().custom(requireDanish),
    }),
    defineField({
      name: "image",
      title: "Billede",
      type: "photo",
    }),
    isActiveField("Vis teksten", "Slå fra for at skjule teksten på kortet uden at slette den."),
  ],
  preview: {
    prepare: () => ({ title: INFORMATION_TITLE }),
  },
});
