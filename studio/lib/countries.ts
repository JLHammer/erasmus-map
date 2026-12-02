/*
 * countries.ts: the country list for locations.
 *
 * Locations store an ISO 3166-1 alpha-2 code (e.g. 'ES'), not a name. Studio shows
 * the Danish names, and the frontend turns the code into "Spanien" or "Spain" with
 * Intl.DisplayNames, so nobody types country names and they're always spelled the same.
 */

const CODES = `
AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ
BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM
DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS
GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN
KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ
MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM
PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV
SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI
VN VU WF WS YE YT ZA ZM ZW XK
`
  .trim()
  .split(/\s+/);

const danishNames = new Intl.DisplayNames(["da"], { type: "region" });

/**
 * The Danish names that differ from the browser's, from Statistics Denmark's country
 * list. The same list as the map's (frontend/src/i18n/countryNames.ts, which explains it).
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

/** The Danish name for a country code, or the code itself if it's unknown. */
export function countryName(code: string | undefined) {
  if (!code) return undefined;
  return DANISH_NAMES[code] ?? danishNames.of(code) ?? code;
}

/** Options for the country dropdown, sorted by Danish name. */
export const COUNTRY_OPTIONS = CODES.map((code) => ({
  title: countryName(code)!,
  value: code,
})).sort((a, b) => a.title.localeCompare(b.title, "da"));
