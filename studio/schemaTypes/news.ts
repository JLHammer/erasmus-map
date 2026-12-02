import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { defineField, defineType } from "sanity";

import { imagesField, isActiveField, previewSubtitle } from "../lib/fields";
import { danishTitle, requireDanish } from "../lib/languages";

const dateFormat = new Intl.DateTimeFormat("da", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** A news item for the news list. */
export const news = defineType({
  name: "news",
  title: "Nyhed",
  type: "document",
  icon: DocumentTextIcon,
  fields: [
    defineField({
      name: "title",
      title: "Titel",
      type: "internationalizedArrayString",
      validation: (rule) => rule.required().custom(requireDanish),
    }),
    defineField({
      name: "content",
      title: "Tekst",
      type: "internationalizedArrayRichText",
    }),
    defineField({
      name: "author",
      title: "Forfatter",
      type: "string",
    }),
    defineField({
      name: "startDate",
      title: "Vises fra",
      type: "datetime",
      initialValue: () => new Date().toISOString(),
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "stopDate",
      title: "Vises til",
      description: "Lad feltet stå tomt for at vise nyheden, indtil den skjules.",
      type: "datetime",
      validation: (rule) =>
        rule.min(rule.valueOfField("startDate")).error('"Vises til" ligger før "Vises fra".'),
    }),
    imagesField(),
    isActiveField("Vis nyheden", "Slå fra for at skjule nyheden uden at slette den."),
  ],
  orderings: [
    {
      title: "Vises fra, nyeste først",
      name: "startDateDesc",
      by: [{ field: "startDate", direction: "desc" }],
    },
  ],
  preview: {
    select: { title: "title", startDate: "startDate", isActive: "isActive" },
    prepare: ({ title, startDate, isActive }) => ({
      ...danishTitle(title),
      subtitle: previewSubtitle(
        isActive,
        startDate ? dateFormat.format(new Date(startDate)) : undefined,
      ),
    }),
  },
});
