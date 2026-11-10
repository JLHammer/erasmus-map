import { defineArrayMember, defineType } from "sanity";

/**
 * Formatted text for activities, news and the office information. Deliberately
 * small: the map runs on a touchscreen TV, so there are no links (they would
 * either do nothing or take people away from the map).
 */
export const richText = defineType({
  name: "richText",
  title: "Tekst",
  type: "array",
  of: [
    defineArrayMember({
      type: "block",
      styles: [
        { title: "Normal", value: "normal" },
        { title: "Overskrift", value: "h3" },
      ],
      lists: [
        { title: "Punktopstilling", value: "bullet" },
        { title: "Nummereret liste", value: "number" },
      ],
      marks: {
        decorators: [
          { title: "Fed", value: "strong" },
          { title: "Kursiv", value: "em" },
        ],
        annotations: [],
      },
    }),
  ],
});
