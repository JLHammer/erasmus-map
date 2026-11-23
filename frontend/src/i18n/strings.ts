/*
 * strings.ts: the interface's own text, in Danish and English.
 *
 * Only text that belongs to the interface lives here: buttons, labels, the credit.
 * Content (activities, places, the information text) is translated in Sanity, and
 * dates and country names come from the browser's Intl in the language's locale.
 *
 * Add a string to `Strings` first: TypeScript then requires it in both languages.
 */

import type { SettingGroup, SettingKey } from "../lib/settings";
import { LOCALES, type Language } from "../sanity/languages";

export interface Strings {
  /** The page's <title>. */
  pageTitle: string;
  /** The 2D/3D slider's label (for screen readers), which names the view it switches to. */
  switchToFlat: string;
  switchToGlobe: string;
  /**
   * The language button, which names the language it switches to, in that language
   * (so a visitor who doesn't read the current one still finds it).
   */
  otherLanguage: { language: Language; short: string; label: string };
  info: string;
  infoTitle: string;
  credit: string;
  close: string;
  /** The news button's label and the news panel's heading. */
  news: string;
  /** Back from a news item to the list. */
  back: string;
  byAuthor: (author: string) => string;
  photoCredit: (author: string) => string;
  upcoming: string;
  /** "3 uger", "1 week". */
  weeks: (count: number) => string;
  activities: (count: number) => string;
  places: (count: number) => string;
  /** The settings panel (ui/SettingsPanel.tsx): its heading, also the gear button's label. */
  settings: string;
  resetSettings: string;
  /** A heading for each group and a label for each setting in lib/settings.ts. */
  settingGroups: Record<SettingGroup, string>;
  settingLabels: Record<SettingKey, string>;
}

/** "1 uge" / "3 uger": the number and the noun in the right form for the language. */
function counted(language: Language, one: string, other: string) {
  const rules = new Intl.PluralRules(LOCALES[language]);
  return (count: number) => `${count} ${rules.select(count) === "one" ? one : other}`;
}

const da: Strings = {
  pageTitle: "Kort over Erasmus+-aktiviteter",
  switchToFlat: "Skift til 2D-visning",
  switchToGlobe: "Skift til 3D-visning",
  otherLanguage: { language: "en", short: "EN", label: "Switch to English" },
  info: "Information",
  infoTitle: "Globaliseringskontoret og Erasmus+",
  credit:
    "Udviklet af Jens Tordenskjold Hammer, elev på webudvikleruddannelsen på Techcollege i Aalborg",
  close: "Luk",
  news: "Nyheder",
  back: "Tilbage",
  byAuthor: (author) => `Af ${author}`,
  photoCredit: (author) => `Foto: ${author}`,
  upcoming: "Kommende",
  weeks: counted("da", "uge", "uger"),
  activities: counted("da", "aktivitet", "aktiviteter"),
  places: counted("da", "sted", "steder"),
  settings: "Indstillinger",
  resetSettings: "Nulstil til standard",
  settingGroups: {
    graticule: "Længde- og breddegrader",
    developer: "Udvikler",
  },
  settingLabels: {
    graticule: "Vis linjerne",
    graticuleStep: "Afstand",
    graticuleOpacity: "Synlighed",
    graticuleSpecial: "Fremhæv ækvator, vendekredse, polarcirkler og nulmeridian",
    debug: "Debugtilstand",
  },
};

const en: Strings = {
  pageTitle: "Map of Erasmus+ activities",
  switchToFlat: "Switch to 2D view",
  switchToGlobe: "Switch to 3D view",
  otherLanguage: { language: "da", short: "DA", label: "Skift til dansk" },
  info: "Information",
  infoTitle: "The Globalisation Office and Erasmus+",
  credit:
    "Developed by Jens Tordenskjold Hammer, a student on the web developer programme at Techcollege in Aalborg",
  close: "Close",
  news: "News",
  back: "Back",
  byAuthor: (author) => `By ${author}`,
  photoCredit: (author) => `Photo: ${author}`,
  upcoming: "Upcoming",
  weeks: counted("en", "week", "weeks"),
  activities: counted("en", "activity", "activities"),
  places: counted("en", "place", "places"),
  settings: "Settings",
  resetSettings: "Reset to defaults",
  settingGroups: {
    graticule: "Latitude and longitude",
    developer: "Developer",
  },
  settingLabels: {
    graticule: "Show the lines",
    graticuleStep: "Spacing",
    graticuleOpacity: "Visibility",
    graticuleSpecial: "Highlight the equator, tropics, polar circles and prime meridian",
    debug: "Debug mode",
  },
};

export const STRINGS: Record<Language, Strings> = { da, en };
