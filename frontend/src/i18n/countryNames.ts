/*
 * countryNames.ts: country names in the screen's language.
 *
 * The Danish names in DANISH_NAMES are from Statistics Denmark's country list
 * (https://www.dst.dk/da/Statistik/dokumentation/nomenklaturer/lande-iso). They're
 * credited in the credits panel (creditItems in strings.ts) and the README.
 *
 * Studio has the same list for its country dropdown (studio/lib/countries.ts), and a
 * test checks that they match.
 */

export const DANISH_NAMES: Readonly<Record<string, string>> = {
  AX: "Ålandsøerne",
  BL: "Skt. Barthelemy",
  BQ: "Bonaire, Skt. Eustatius og Saba",
  CD: "Den Demokratiske Republik Congo",
  CG: "Republikken Congo",
  FK: "Falklandsøerne",
  GS: "Sydgeorgien og Sydsandwichøerne",
  HM: "Heard- og McDonaldøerne",
  IO: "Britisk territorium i det Indiske Ocean",
  MM: "Myanmar",
  NF: "Norfolkøen",
  PM: "Skt. Pierre og Miquelon",
  SH: "Skt. Helena",
  TF: "Franske Sydlige og Antarktiske Territorier",
  TL: "Østtimor",
  UM: "USA's mindre øbesiddelser",
};

/** The English names shortened the same way. */
const ENGLISH_NAMES: Readonly<Record<string, string>> = {
  FK: "Falkland Islands",
  MM: "Myanmar",
};

/**
 * Looks up names by ISO 3166-1 alpha-2 code, e.g. "DE" is "Tyskland" for "da-DK". A
 * code without a name comes back as the code itself. Making one is slow, so keep it.
 */
export function countryNames(locale: string): (code: string) => string {
  const browserNames = new Intl.DisplayNames(locale, { type: "region" });
  const ownNames = new Intl.Locale(locale).language === "da" ? DANISH_NAMES : ENGLISH_NAMES;
  return (code) => ownNames[code] ?? browserNames.of(code) ?? code;
}
