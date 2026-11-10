import { PinIcon } from "@sanity/icons/Pin";
import { defineField, defineType, type GeopointValue } from "sanity";

import { COUNTRY_OPTIONS, countryName } from "../lib/countries";
import { danish, requireDanish } from "../lib/languages";

/** Where activities take place. One location is one pin on the map. */
export const location = defineType({
  name: "location",
  title: "Sted",
  type: "document",
  icon: PinIcon,
  fields: [
    defineField({
      name: "name",
      title: "Navn",
      description: "Fx navnet på partnerskolen eller virksomheden.",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "address",
      title: "Adresse",
      type: "string",
    }),
    defineField({
      name: "zipcode",
      title: "Postnummer",
      type: "string",
    }),
    defineField({
      name: "city",
      title: "By",
      description:
        "Udfyld kun engelsk, hvis byen hedder noget andet på engelsk (fx Lissabon / Lisbon).",
      type: "internationalizedArrayString",
      validation: (rule) => rule.required().custom(requireDanish),
    }),
    defineField({
      name: "country",
      title: "Land",
      type: "string",
      options: { list: COUNTRY_OPTIONS },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "position",
      title: "Placering",
      description:
        "Find koordinaterne i fx Google Maps: højreklik på stedet, og klik på tallene øverst i menuen. Det første tal er breddegraden, det andet længdegraden.",
      type: "geopoint",
      validation: (rule) =>
        rule.required().custom((point: GeopointValue | undefined) => {
          if (!point) return true;
          const { lat, lng } = point;
          if (typeof lat !== "number" || typeof lng !== "number") {
            return "Udfyld både breddegrad og længdegrad.";
          }
          if (lat < -90 || lat > 90) return "Breddegraden skal være mellem -90 og 90.";
          if (lng < -180 || lng > 180) return "Længdegraden skal være mellem -180 og 180.";
          if (lat === 0 && lng === 0) {
            return "0, 0 ligger ude i Atlanterhavet. Er koordinaterne udfyldt?";
          }
          return true;
        }),
    }),
  ],
  preview: {
    select: { name: "name", city: "city", country: "country" },
    prepare: ({ name, city, country }) => ({
      title: name,
      subtitle: [danish(city), countryName(country)].filter(Boolean).join(", "),
    }),
  },
});
