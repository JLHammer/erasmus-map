/*
 * strings.ts: the interface's own text, in Danish and English.
 *
 * Only text that belongs to the interface lives here: buttons, labels, the credits.
 * Content (activities, places, the information text) is translated in Sanity, and
 * dates and country names come from the browser's Intl in the language's locale
 * (country names through countryNames.ts, which replaces a few of them).
 *
 * Add a string to `Strings` first: TypeScript then requires it in both languages.
 */

import type { HeatZoneName } from "../lib/map/heatmap";
import type { DockKey, SettingKey } from "../lib/overlay/settings";
import type { StatKey } from "../lib/overlay/stats";
import { LOCALES, type Language } from "../sanity/languages";
import type { ContentStatus } from "../types/content";
import type { DebugTool, NameBox, SeamLine } from "../types/debug";
import type { DockSide, SettingGroup } from "../types/settings";

export interface Strings {
  /** The page's <title>. */
  pageTitle: string;
  /** The 2D/3D toggle's label (for screen readers), which names the view it switches to. */
  switchToFlat: string;
  switchToGlobe: string;
  /** The zoom buttons (ui/CameraControls.tsx): the group's label and each button's. */
  zoom: string;
  zoomIn: string;
  zoomOut: string;
  zoomReset: string;
  /**
   * The spin button beside them: what a tap does, also the name shown above it, `on`
   * while the spin is on (a tap stops it), `off` while it's off. While `reduceMotion` is
   * on, `needsMotion` is shown instead: how to get it back. Its label is the setting's.
   */
  spin: { on: string; off: string; needsMotion: string };
  /**
   * The sky calendar (ui/SkyCalendar.tsx): its button's label, the reset to the real
   * time, the month and year arrows, and the time-of-day slider's label. `timeNow`
   * goes before the clock's time in the button's label; `sky` names the sky's picked
   * moment there, for screen readers, as the button only shows its day.
   */
  calendar: string;
  timeNow: string;
  sky: string;
  resetToNow: string;
  previousMonth: string;
  nextMonth: string;
  previousYear: string;
  nextYear: string;
  timeOfDay: string;
  /** Under the sky calendar's days: no activities start on the picked day. */
  noActivitiesOnDay: string;
  /**
   * The language button, which names the language it switches to, in that language
   * (so a visitor who doesn't read the current one still finds it).
   */
  otherLanguage: { language: Language; label: string };
  info: string;
  infoTitle: string;
  close: string;
  /** The news button's label and the news panel's heading. */
  news: string;
  /** Back from a news item to the list, and from the Advanced settings to the main page. */
  back: string;
  byAuthor: (author: string) => string;
  photoCredit: (author: string) => string;
  upcoming: string;
  /** "3 uger", "1 week". */
  weeks: (count: number) => string;
  activities: (count: number) => string;
  places: (count: number) => string;
  /**
   * What the map says when it has no pins (ui/MapStatus.tsx): the activities couldn't
   * be loaded, or there are none right now (lib/overlay/contentStatus.ts).
   */
  contentStatus: Record<ContentStatus, string>;
  /** The settings panel (ui/SettingsPanel.tsx): its heading, also the gear button's label. */
  settings: string;
  resetSettings: string;
  /**
   * The numbers at the top of the settings panel (ui/SettingsStats.tsx): their heading
   * and a label for each (lib/overlay/stats.ts).
   */
  statsTitle: string;
  statLabels: Record<StatKey, string>;
  /**
   * The row on the settings panel's main page that opens the Advanced page, and that
   * page's heading.
   */
  advancedSettings: string;
  advancedTitle: string;
  /**
   * A heading for each group and a label for each setting in lib/overlay/settings.ts. The
   * accessibility group's is also its button's label (ui/AccessibilityButton.tsx).
   */
  settingGroups: Record<SettingGroup, string>;
  settingLabels: Record<SettingKey, string>;
  /**
   * The docks (ui/Dock.tsx): each one's label, also its icon's, and for each of their
   * switches what a tap does, which is also the name shown beside the icon: `on` while
   * it's on (a tap turns it off), `off` while it's off.
   */
  docks: Record<DockSide, string>;
  dockActions: Record<DockKey, { on: string; off: string }>;
  /**
   * The scale bar (ui/ScaleBar.tsx): its name, also before its length for screen readers,
   * and its two buttons' labels: `flip` by which way it lies now, and `reset`.
   */
  scaleBar: {
    name: string;
    flip: { horizontal: string; vertical: string };
    reset: string;
  };
  /** The climate zones, named on the map (lib/map/heatmap.ts, scene/Labels.tsx). */
  heatZones: Record<HeatZoneName, string>;
  /** The credits panel (ui/CreditsPanel.tsx): its heading, also its button's label. */
  credits: string;
  /**
   * Who made the site, first in the credits panel: `developedBy` goes above the
   * developer's name (which isn't translated, see ui/CreditsPanel.tsx), `developerRole`
   * below it.
   */
  developedBy: string;
  developerRole: string;
  /**
   * What the map is built from, and where it comes from. Keep it in step with the
   * Credits table in the root README. Photos are credited on each photo instead.
   */
  creditItems: readonly CreditItem[];
  /**
   * The debug tools (ui/DebugButton.tsx, ui/DebugPanel.tsx), only in builds that
   * have them (__DEBUG_TOOLS__ in vite.config.ts).
   */
  debug: DebugStrings;
}

export interface DebugStrings {
  /** The bug button's label, and the debug panel's heading. */
  mode: string;
  /** A label for each switch in the debug panel. */
  tools: Record<DebugTool, string>;
  /** The names beside the map seams overlay's lines. */
  seamLines: Record<SeamLine, string>;
  /** The debug panel's legend for the map seams overlay: what full and dashed lines mean. */
  seamLegend: { seam: string; meridian: string };
  /** The legend for the tap targets overlay. */
  tapTargetLegend: string;
  /** The legend for the name boxes overlay, one line per colour. */
  nameBoxLegend: Record<NameBox["kind"], string>;
  /** The specs readout's group headings and row labels. */
  performance: string;
  rendering: string;
  device: string;
  fps: string;
  frameTime: string;
  /** "16,7 ms (værst 18,2)". */
  frameTimeValue: (average: string, worst: string) => string;
  slowFrames: string;
  cpuTime: string;
  gpuTime: string;
  drawCalls: string;
  triangles: string;
  linesAndPoints: string;
  heldOnGpu: string;
  jsMemory: string;
  canvas: string;
  screen: string;
  graphicsCard: string;
  maxTextureSize: string;
  coresAndMemory: string;
  uptime: string;
  /** Something the browser doesn't measure or tell, e.g. GPU time without the timer. */
  notAvailable: string;
}

/** Which credit a line is, the same in every language: the panel picks its icon by it. */
export type CreditId =
  "surface" | "geography" | "countryNames" | "stars" | "sunAndMoon" | "icons" | "software";

/** One credit in the credits panel: what it is, its source, then its licence on its own line. */
export interface CreditItem {
  id: CreditId;
  title: string;
  text: string;
  /** Left out where there's no one licence: the software, and formulas. */
  licence?: string;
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
  zoom: "Zoom",
  zoomIn: "Zoom ind",
  zoomOut: "Zoom ud",
  zoomReset: "Nulstil zoom",
  spin: {
    on: "Stop drejningen",
    off: "Drej jorden",
    needsMotion: 'Slå "Reducer bevægelse" fra under Tilgængelighed for at dreje jorden',
  },
  calendar: "Vælg dato og tid for himlen",
  timeNow: "Klokken er",
  sky: "Himlen",
  resetToNow: "Nu",
  previousMonth: "Forrige måned",
  nextMonth: "Næste måned",
  previousYear: "Forrige år",
  nextYear: "Næste år",
  timeOfDay: "Tidspunkt",
  noActivitiesOnDay: "Ingen aktiviteter starter denne dag",
  otherLanguage: { language: "en", label: "Switch to English" },
  info: "Information",
  infoTitle: "Globaliseringskontoret og Erasmus+",
  close: "Luk",
  news: "Nyheder",
  back: "Tilbage",
  byAuthor: (author) => `Af ${author}`,
  photoCredit: (author) => `Foto: ${author}`,
  upcoming: "Kommende",
  weeks: counted("da", "uge", "uger"),
  activities: counted("da", "aktivitet", "aktiviteter"),
  places: counted("da", "sted", "steder"),
  contentStatus: {
    error: "Kunne ikke hente indholdet. Prøver igen…",
    empty: "Ingen aktiviteter lige nu",
  },
  settings: "Indstillinger",
  resetSettings: "Nulstil til standard",
  statsTitle: "På kortet lige nu",
  statLabels: {
    activities: "Aktiviteter",
    ongoing: "I gang",
    upcoming: "Kommende",
    places: "Steder",
    countries: "Lande",
    news: "Nyheder",
  },
  advancedSettings: "Avancerede indstillinger",
  advancedTitle: "Avanceret",
  settingGroups: {
    accessibility: "Tilgængelighed",
    map: "Kortet",
    graticule: "Længde- og breddegrader",
  },
  settingLabels: {
    reduceMotion: "Reducer bevægelse",
    idleSpin: "Drej langsomt, når ingen bruger skærmen",
    graticule: "Vis længde- og breddegrader",
    scaleBar: "Vis målestok",
    sunTime: "Vis soltid",
    pins: "Vis aktivitetsnåle",
    borders: "Vis grænser",
    coastlines: "Vis kystlinjer",
    clouds: "Vis skyer",
    heatmap: "Vis klimazoner",
    labels: "Vis landenavne",
    stars: "Vis stjerner",
    sun: "Vis solen",
    moon: "Vis månen",
    endlessMap: "Uendeligt 2D-kort",
    graticuleStep: "Afstand",
    graticuleOpacity: "Synlighed",
    mapBrightness: "Kortets lysstyrke",
    oceanBrightness: "Havenes lysstyrke",
    graticuleSpecial: "Fremhæv ækvator, vendekredse, polarcirkler og nulmeridian",
  },
  docks: { left: "Kortet", right: "Himmel og natur" },
  scaleBar: {
    name: "Målestok",
    flip: { horizontal: "Stil målestokken lodret", vertical: "Læg målestokken vandret" },
    reset: "Sæt målestokken tilbage",
  },
  dockActions: {
    graticule: { on: "Skjul længde- og breddegrader", off: "Vis længde- og breddegrader" },
    scaleBar: { on: "Skjul målestok", off: "Vis målestok" },
    sunTime: { on: "Skjul soltid", off: "Vis soltid" },
    pins: { on: "Skjul aktivitetsnåle", off: "Vis aktivitetsnåle" },
    borders: { on: "Skjul grænser", off: "Vis grænser" },
    coastlines: { on: "Skjul kystlinjer", off: "Vis kystlinjer" },
    clouds: { on: "Skjul skyer", off: "Vis skyer" },
    heatmap: { on: "Skjul klimazoner", off: "Vis klimazoner" },
    labels: { on: "Skjul landenavne", off: "Vis landenavne" },
    stars: { on: "Skjul stjerner", off: "Vis stjerner" },
    sun: { on: "Skjul solen", off: "Vis solen" },
    moon: { on: "Skjul månen", off: "Vis månen" },
  },
  heatZones: {
    tropics: "Troperne",
    temperate: "Tempereret zone",
    arctic: "Arktis",
    antarctic: "Antarktis",
  },
  credits: "Kreditering",
  developedBy: "Udviklet af",
  developerRole: "Elev på webudvikleruddannelsen på Techcollege i Aalborg",
  creditItems: [
    {
      id: "surface",
      title: "Jordens og månens overflade",
      text: "Dag-, nat-, sky- og månekort fra Solar System Scope, baseret på data fra NASA. Skykortet er tilpasset af three.js.",
      licence: "Licens: CC BY 4.0",
    },
    {
      id: "geography",
      title: "Kystlinjer, grænser og placering af landenavne",
      text: "Natural Earth.",
      licence: "Fri af ophavsret (public domain)",
    },
    {
      id: "countryNames",
      title: "Landenavne",
      text: "Fra browseren. Enkelte danske navne fra Danmarks Statistiks landeliste.",
    },
    {
      id: "stars",
      title: "Stjerner",
      text: "Yale Bright Star Catalogue, 5. udgave.",
      licence: "Fri af ophavsret (public domain)",
    },
    {
      id: "sunAndMoon",
      title: "Solens og månens placering",
      text: "Beregnet i appen med formler fra U.S. Naval Observatory og Jean Meeus.",
    },
    { id: "icons", title: "Ikoner", text: "Lucide.", licence: "Licens: ISC" },
    {
      id: "software",
      title: "Software",
      text: "Bygget med open source-software, bl.a. React, Three.js, React Three Fiber og Sanity.",
    },
  ],
  debug: {
    mode: "Debugtilstand",
    tools: {
      specs: "Specs",
      mapSeams: "Kortets sømme",
      tapTargets: "Trykflader",
      nameBoxes: "Navnefelter",
      pauseIdleReset: "Pause nulstilling",
    },
    seamLines: {
      cut: "Central antimeridian · snit",
      centralMeridian: "Centralmeridian · kortmidte",
      imageEdge: "Antimeridian · billedkant",
      primeMeridian: "Nulmeridian · billedmidte",
    },
    seamLegend: {
      seam: "Søm, hvor kloden er skåret op, eller billedets kanter mødes",
      meridian: "Meridian over for en søm, hvor intet brydes",
    },
    tapTargetLegend: "Hvor et tryk rammer en nål eller klynge, mørkere hvor to overlapper",
    nameBoxLegend: {
      ui: "Plads holdt fri til et panel eller en knap",
      marker: "Plads holdt fri til en nål eller klynge",
      placed: "Navn, der fik plads",
      leftOut: "Navn uden plads, som toner ud",
    },
    performance: "Ydelse",
    rendering: "Tegning",
    device: "Enhed",
    fps: "Billeder pr. sekund",
    frameTime: "Tid pr. billede",
    frameTimeValue: (average, worst) => `${average} ms (værst ${worst})`,
    slowFrames: "Langsomme billeder (under 30 pr. sek.)",
    cpuTime: "CPU pr. billede",
    gpuTime: "GPU pr. billede",
    drawCalls: "Draw calls",
    triangles: "Trekanter",
    linesAndPoints: "Linjer / punkter",
    heldOnGpu: "Geometrier / teksturer / shadere",
    jsMemory: "JS-hukommelse",
    canvas: "Canvas",
    screen: "Skærm",
    graphicsCard: "Grafikkort",
    maxTextureSize: "Største tekstur",
    coresAndMemory: "CPU-kerner / RAM",
    uptime: "Åben i",
    notAvailable: "findes ikke",
  },
};

const en: Strings = {
  pageTitle: "Map of Erasmus+ activities",
  switchToFlat: "Switch to 2D view",
  switchToGlobe: "Switch to 3D view",
  zoom: "Zoom",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  zoomReset: "Reset zoom",
  spin: {
    on: "Stop the turn",
    off: "Turn the Earth",
    needsMotion: 'Turn off "Reduce motion" under Accessibility to spin the Earth',
  },
  calendar: "Pick a date and time for the sky",
  timeNow: "The time is",
  sky: "Sky",
  resetToNow: "Now",
  previousMonth: "Previous month",
  nextMonth: "Next month",
  previousYear: "Previous year",
  nextYear: "Next year",
  timeOfDay: "Time of day",
  noActivitiesOnDay: "No activities start this day",
  otherLanguage: { language: "da", label: "Skift til dansk" },
  info: "Information",
  infoTitle: "The Globalisation Office and Erasmus+",
  close: "Close",
  news: "News",
  back: "Back",
  byAuthor: (author) => `By ${author}`,
  photoCredit: (author) => `Photo: ${author}`,
  upcoming: "Upcoming",
  weeks: counted("en", "week", "weeks"),
  activities: counted("en", "activity", "activities"),
  places: counted("en", "place", "places"),
  contentStatus: {
    error: "Couldn't load the content. Trying again…",
    empty: "No activities right now",
  },
  settings: "Settings",
  resetSettings: "Reset to defaults",
  statsTitle: "On the map right now",
  statLabels: {
    activities: "Activities",
    ongoing: "Ongoing",
    upcoming: "Upcoming",
    places: "Places",
    countries: "Countries",
    news: "News",
  },
  advancedSettings: "Advanced settings",
  advancedTitle: "Advanced",
  settingGroups: {
    accessibility: "Accessibility",
    map: "The map",
    graticule: "Latitude and longitude",
  },
  settingLabels: {
    reduceMotion: "Reduce motion",
    idleSpin: "Turn slowly when nobody is using the screen",
    graticule: "Show latitude and longitude lines",
    scaleBar: "Show scale bar",
    sunTime: "Show sun time",
    pins: "Show pins",
    borders: "Show borders",
    coastlines: "Show coastlines",
    clouds: "Show clouds",
    heatmap: "Show climate zones",
    labels: "Show names",
    stars: "Show stars",
    sun: "Show the sun",
    moon: "Show the moon",
    endlessMap: "Endless 2D map",
    graticuleStep: "Spacing",
    graticuleOpacity: "Visibility",
    mapBrightness: "Map brightness",
    oceanBrightness: "Ocean brightness",
    graticuleSpecial: "Highlight the equator, tropics, polar circles and prime meridian",
  },
  docks: { left: "The map", right: "Sky and nature" },
  scaleBar: {
    name: "Scale",
    flip: { horizontal: "Stand the scale bar upright", vertical: "Lay the scale bar flat" },
    reset: "Put the scale bar back",
  },
  dockActions: {
    graticule: { on: "Hide latitude and longitude", off: "Show latitude and longitude" },
    scaleBar: { on: "Hide scale bar", off: "Show scale bar" },
    sunTime: { on: "Hide sun time", off: "Show sun time" },
    pins: { on: "Hide pins", off: "Show pins" },
    borders: { on: "Hide borders", off: "Show borders" },
    coastlines: { on: "Hide coastlines", off: "Show coastlines" },
    clouds: { on: "Hide clouds", off: "Show clouds" },
    heatmap: { on: "Hide climate zones", off: "Show climate zones" },
    labels: { on: "Hide names", off: "Show names" },
    stars: { on: "Hide stars", off: "Show stars" },
    sun: { on: "Hide the sun", off: "Show the sun" },
    moon: { on: "Hide the moon", off: "Show the moon" },
  },
  heatZones: {
    tropics: "Tropics",
    temperate: "Temperate zone",
    arctic: "Arctic",
    antarctic: "Antarctic",
  },
  credits: "Credits",
  developedBy: "Developed by",
  developerRole: "Student on the web developer programme at Techcollege in Aalborg",
  creditItems: [
    {
      id: "surface",
      title: "The Earth's and the moon's surface",
      text: "Day, night, cloud and moon maps from Solar System Scope, based on NASA data. The cloud map was adjusted by three.js.",
      licence: "Licence: CC BY 4.0",
    },
    {
      id: "geography",
      title: "Coastlines, borders and country label positions",
      text: "Natural Earth.",
      licence: "Public domain",
    },
    {
      id: "countryNames",
      title: "Country names",
      text: "From the browser. A few Danish names from Statistics Denmark's country list.",
    },
    {
      id: "stars",
      title: "Stars",
      text: "Yale Bright Star Catalogue, 5th edition.",
      licence: "Public domain",
    },
    {
      id: "sunAndMoon",
      title: "Where the sun and the moon are",
      text: "Calculated in the app with formulas from the U.S. Naval Observatory and Jean Meeus.",
    },
    { id: "icons", title: "Icons", text: "Lucide.", licence: "Licence: ISC" },
    {
      id: "software",
      title: "Software",
      text: "Built with open-source software, including React, Three.js, React Three Fiber and Sanity.",
    },
  ],
  debug: {
    mode: "Debug mode",
    tools: {
      specs: "Specs",
      mapSeams: "Map seams",
      tapTargets: "Tap targets",
      nameBoxes: "Name boxes",
      pauseIdleReset: "Pause idle reset",
    },
    seamLines: {
      cut: "Central antimeridian · cut",
      centralMeridian: "Central meridian · map middle",
      imageEdge: "Antimeridian · image edge",
      primeMeridian: "Prime meridian · image middle",
    },
    seamLegend: {
      seam: "Seam, where the globe is cut open or the image's edges meet",
      meridian: "Meridian opposite a seam, where nothing breaks",
    },
    tapTargetLegend: "Where a tap hits a pin or cluster, darker where two overlap",
    nameBoxLegend: {
      ui: "Space kept free for a panel or button",
      marker: "Space kept free for a pin or cluster",
      placed: "Name that got its place",
      leftOut: "Name with no room, fading out",
    },
    performance: "Performance",
    rendering: "Rendering",
    device: "Device",
    fps: "Frames per second",
    frameTime: "Frame time",
    frameTimeValue: (average, worst) => `${average} ms (worst ${worst})`,
    slowFrames: "Slow frames (under 30 per sec.)",
    cpuTime: "CPU per frame",
    gpuTime: "GPU per frame",
    drawCalls: "Draw calls",
    triangles: "Triangles",
    linesAndPoints: "Lines / points",
    heldOnGpu: "Geometries / textures / shaders",
    jsMemory: "JS memory",
    canvas: "Canvas",
    screen: "Screen",
    graphicsCard: "Graphics card",
    maxTextureSize: "Largest texture",
    coresAndMemory: "CPU cores / RAM",
    uptime: "Open for",
    notAvailable: "n/a",
  },
};

export const STRINGS: Record<Language, Strings> = { da, en };
