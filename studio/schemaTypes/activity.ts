import { RocketIcon } from "@sanity/icons/Rocket";
import { defineField, defineType } from "sanity";

import { daysInclusive, weeksFromDates } from "../lib/duration";
import { imagesField, isActiveField, previewSubtitle } from "../lib/fields";
import { danishTitle, requireDanish } from "../lib/languages";

const dateFormat = new Intl.DateTimeFormat("da", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const formatDate = (date: string | undefined) => (date ? dateFormat.format(new Date(date)) : "?");

/** An Erasmus+ exchange: one programme's students at one location for a period. */
export const activity = defineType({
  name: "activity",
  title: "Aktivitet",
  type: "document",
  icon: RocketIcon,
  fields: [
    defineField({
      name: "title",
      title: "Titel",
      type: "internationalizedArrayString",
      validation: (rule) => rule.required().custom(requireDanish),
    }),
    defineField({
      name: "description",
      title: "Beskrivelse",
      type: "internationalizedArrayRichText",
    }),
    defineField({
      name: "startDate",
      title: "Startdato",
      description: 'Aktiviteter, der ikke er begyndt endnu, vises på kortet som "Kommende".',
      type: "date",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "stopDate",
      title: "Slutdato",
      description: "Aktiviteten forsvinder fra kortet, når denne dato er passeret.",
      type: "date",
      validation: (rule) => [
        rule.required(),
        rule.min(rule.valueOfField("startDate")).error("Slutdatoen ligger før startdatoen."),
      ],
    }),
    defineField({
      name: "durationInWeeks",
      title: "Varighed i uger",
      description: "Lad feltet stå tomt for at beregne varigheden ud fra datoerne.",
      type: "number",
      validation: (rule) => [
        rule.integer().min(1),
        rule
          .custom((weeks: number | undefined, context) => {
            const startDate = context.document?.startDate;
            const stopDate = context.document?.stopDate;
            if (typeof weeks !== "number") return true;
            if (typeof startDate !== "string" || typeof stopDate !== "string") return true;
            const fromDates = weeksFromDates(startDate, stopDate);
            // A stop date before the start date has its own error on that field.
            if (fromDates === null) return true;
            if (Math.abs(weeks - daysInclusive(startDate, stopDate) / 7) < 1) return true;
            return `Datoerne svarer til ${fromDates} ${fromDates === 1 ? "uge" : "uger"}. Tjek tallet, eller lad feltet stå tomt.`;
          })
          .warning(),
      ],
    }),
    defineField({
      name: "education",
      title: "Uddannelse",
      type: "reference",
      to: [{ type: "education" }],
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "location",
      title: "Sted",
      type: "reference",
      to: [{ type: "location" }],
      validation: (rule) => rule.required(),
    }),
    imagesField(),
    isActiveField(
      "Vis på kortet",
      "Slå fra for at skjule aktiviteten uden at slette den. Datoerne afgør i forvejen, hvornår den vises.",
    ),
  ],
  orderings: [
    {
      title: "Startdato, nyeste først",
      name: "startDateDesc",
      by: [{ field: "startDate", direction: "desc" }],
    },
  ],
  preview: {
    select: {
      title: "title",
      location: "location.name",
      startDate: "startDate",
      stopDate: "stopDate",
      isActive: "isActive",
    },
    prepare: ({ title, location, startDate, stopDate, isActive }) => ({
      ...danishTitle(title),
      subtitle: previewSubtitle(
        isActive,
        location,
        `${formatDate(startDate)} – ${formatDate(stopDate)}`,
      ),
    }),
  },
});
