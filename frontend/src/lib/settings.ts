/*
 * settings.ts: everything the settings panel and the dock can switch on and off or tune.
 *
 * Each setting is one entry in SETTINGS: what kind of control it gets (a switch, a
 * slider or a choice of a few values), its group, where it's shown, its limits and
 * its default. The panel (ui/SettingsPanel.tsx) draws itself from this list and the
 * store (hooks/store/settingsStore.ts) takes its types and defaults from it, so a new
 * setting is one entry here. The docks (ui/Dock.tsx) show the switches placed in them,
 * each with its own icon.
 *
 * The defaults are what every screen starts with. Once a value tuned in the panel
 * looks right, copy it in here.
 *
 * The labels are in i18n/strings.ts, in Danish and English like the rest of the
 * interface. TypeScript requires one for every setting and group in both languages.
 */
import type { MapView } from "../types/map";
import type { DockSide, SettingGroup } from "../types/settings";

/**
 * Where a setting is shown:
 * - "main": the settings panel's main page, for the plain on/off switches.
 * - "advanced": the panel's Advanced page, for the finer tuning most visitors won't need.
 * - "leftDock", "rightDock": the docks on the left and right edges (ui/Dock.tsx), for the
 *   switches people reach for most: the map's layers on the right, the rest on the left.
 *   Only switches go there.
 * - "accessibility": the accessibility panel (ui/AccessibilityPanel.tsx), which has its
 *   own button, so it's quick to find. Only switches go there.
 */
export type SettingPlace = "main" | "advanced" | "leftDock" | "rightDock" | "accessibility";

/** The settings panel's two pages. */
export type PanelPage = Extract<SettingPlace, "main" | "advanced">;

export interface SettingBase {
  /** Settings with the same group are shown together under its heading. */
  group: SettingGroup;
  /**
   * Kept in localStorage over a reload. False for a setting a reload must clear, so
   * the public screen can't get stuck in it. (Debug mode was one; it's now the bug
   * button's, see hooks/store/debugStore.ts.)
   */
  saved: boolean;
  /** Where it's shown, see SettingPlace. */
  place: SettingPlace;
  /**
   * Only shown on the globe: on the flat map it has nothing to act on (the sky fades
   * out there, and the idle spin only turns the globe).
   */
  globeOnly?: boolean;
  /** Disabled in the dock while `reduceMotion` is on: all it does is move things. */
  motionOnly?: boolean;
}

/** How a number is shown: "20 %" for 0.2 as a percentage, "15°" in degrees. */
export type SettingUnit = "percent" | "degrees";

export interface SwitchSetting extends SettingBase {
  kind: "switch";
  default: boolean;
}

export interface SliderSetting extends SettingBase {
  kind: "slider";
  min: number;
  max: number;
  step: number;
  default: number;
  /** A plain number without it. */
  unit?: SettingUnit;
}

export interface ChoiceSetting extends SettingBase {
  kind: "choice";
  options: readonly number[];
  default: number;
  /** A plain number without it. */
  unit?: SettingUnit;
}

export type SettingDef = SwitchSetting | SliderSetting | ChoiceSetting;

const DOCK_PLACES = { left: "leftDock", right: "rightDock" } as const satisfies Record<
  DockSide,
  SettingPlace
>;

export const SETTINGS = {
  /**
   * Nothing moves by itself: no idle spin, glide or camera flights, the view switch
   * cuts, and nothing magnifies or presses in. It starts at the system's own reduced
   * motion setting (lib/motion.ts), so off where the system doesn't ask for it, and
   * the switch can override that either way.
   */
  reduceMotion: {
    kind: "switch",
    group: "accessibility",
    saved: true,
    place: "accessibility",
    default: false,
  },
  /**
   * The globe turns slowly on its own when nobody has touched the screen for a while
   * (lib/idleSpin.ts).
   */
  idleSpin: {
    kind: "switch",
    group: "map",
    saved: true,
    place: "leftDock",
    globeOnly: true,
    motionOnly: true,
    default: true,
  },
  graticule: {
    kind: "switch",
    group: "graticule",
    saved: true,
    place: "rightDock",
    default: false,
  },
  /** A line for every hour of local sun time, following the sun (lib/sunTime.ts). */
  sunTime: {
    kind: "switch",
    group: "map",
    saved: true,
    place: "rightDock",
    default: false,
  },
  pins: {
    kind: "switch",
    group: "map",
    saved: true,
    place: "rightDock",
    default: true,
  },
  borders: {
    kind: "switch",
    group: "map",
    saved: true,
    place: "rightDock",
    default: true,
  },
  coastlines: {
    kind: "switch",
    group: "map",
    saved: true,
    place: "rightDock",
    default: true,
  },
  /** Country and city names. */
  labels: {
    kind: "switch",
    group: "map",
    saved: true,
    place: "rightDock",
    default: true,
  },
  /** The night sky behind the globe. */
  stars: {
    kind: "switch",
    group: "map",
    saved: true,
    place: "rightDock",
    globeOnly: true,
    default: true,
  },
  /** The sun behind the globe. Day and night on the map stay either way. */
  sun: {
    kind: "switch",
    group: "map",
    saved: true,
    place: "rightDock",
    globeOnly: true,
    default: true,
  },
  moon: {
    kind: "switch",
    group: "map",
    saved: true,
    place: "rightDock",
    globeOnly: true,
    default: true,
  },
  /** The flat map can be dragged sideways all the way round the earth (lib/endlessMap.ts). */
  endlessMap: {
    kind: "switch",
    group: "map",
    saved: true,
    place: "advanced",
    default: false,
  },
  graticuleStep: {
    kind: "choice",
    group: "graticule",
    saved: true,
    place: "advanced",
    options: [10, 15, 30],
    default: 15,
    unit: "degrees",
  },
  graticuleOpacity: {
    kind: "slider",
    group: "graticule",
    saved: true,
    place: "advanced",
    min: 0.05,
    max: 0.6,
    step: 0.05,
    default: 0.2,
    unit: "percent",
  },
  graticuleSpecial: {
    kind: "switch",
    group: "graticule",
    saved: true,
    place: "main",
    default: true,
  },
} as const satisfies Record<string, SettingDef>;

export type SettingKey = keyof typeof SETTINGS;

/** The keys of the settings of one kind, e.g. KeyOfKind<"switch"> for the switches. */
export type KeyOfKind<Kind extends SettingDef["kind"]> = {
  [K in SettingKey]: (typeof SETTINGS)[K]["kind"] extends Kind ? K : never;
}[SettingKey];

/** True for a setting of the given kind, narrowing its key, e.g. to show the right control. */
export function isKeyOfKind<Kind extends SettingDef["kind"]>(
  key: SettingKey,
  kind: Kind,
): key is KeyOfKind<Kind> {
  return SETTINGS[key].kind === kind;
}

/** The settings on one of the panel's pages, in the order of the list, split into their groups. */
export function settingGroups(page: PanelPage) {
  return SETTING_KEYS.filter((key) => SETTINGS[key].place === page).reduce<
    { group: SettingGroup; keys: SettingKey[] }[]
  >((groups, key) => {
    const group = SETTINGS[key].group;
    const last = groups.at(-1);
    if (last?.group === group) last.keys.push(key);
    else groups.push({ group, keys: [key] });
    return groups;
  }, []);
}

/** A setting's value: true/false for a switch, a number for a slider or a choice. */
type ValueOf<D extends SettingDef> = D extends SwitchSetting ? boolean : number;

export type Settings = { [K in SettingKey]: ValueOf<(typeof SETTINGS)[K]> };

export const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[];

/** The switches shown in either dock. */
export type DockKey = {
  [K in KeyOfKind<"switch">]: (typeof SETTINGS)[K]["place"] extends "leftDock" | "rightDock"
    ? K
    : never;
}[KeyOfKind<"switch">];

/** The switches in each dock, in the order of the list. */
export const DOCK_KEYS: Record<DockSide, readonly DockKey[]> = {
  left: SETTING_KEYS.filter(
    (key): key is DockKey =>
      SETTINGS[key].place === DOCK_PLACES.left && SETTINGS[key].kind === "switch",
  ),
  right: SETTING_KEYS.filter(
    (key): key is DockKey =>
      SETTINGS[key].place === DOCK_PLACES.right && SETTINGS[key].kind === "switch",
  ),
};

/** The switches in the accessibility panel, in the order of the list. */
export type AccessibilityKey = {
  [K in KeyOfKind<"switch">]: (typeof SETTINGS)[K]["place"] extends "accessibility" ? K : never;
}[KeyOfKind<"switch">];

export const ACCESSIBILITY_KEYS = SETTING_KEYS.filter(
  (key): key is AccessibilityKey =>
    SETTINGS[key].place === "accessibility" && SETTINGS[key].kind === "switch",
);

/** A dock's switches that work in a view: on the flat map, not the globe-only ones. */
export function dockKeys(side: DockSide, view: MapView): readonly DockKey[] {
  return DOCK_KEYS[side].filter((key) => {
    const def: SettingDef = SETTINGS[key];
    return view === "globe" || !def.globeOnly;
  });
}

/** The dock's switches that only move things. */
export type MotionOnlyKey = {
  [K in DockKey]: (typeof SETTINGS)[K] extends { motionOnly: true } ? K : never;
}[DockKey];

/** True for a switch that only moves things, so it's disabled while `reduceMotion` is on. */
export function isMotionOnly(key: DockKey): key is MotionOnlyKey {
  const def: SettingDef = SETTINGS[key];
  return def.motionOnly === true;
}

/** Every setting at its default, `reduceMotion` at the system's. A fresh object each time. */
export function defaultSettings(systemReducesMotion = false): Settings {
  const defaults = Object.fromEntries(
    SETTING_KEYS.map((key) => [key, SETTINGS[key].default]),
  ) as Settings;
  return { ...defaults, reduceMotion: defaults.reduceMotion || systemReducesMotion };
}

/** A slider value kept inside its limits and on its steps, so 0.30000000000000004 reads 0.3. */
export function snapToSlider(def: SliderSetting, value: number) {
  const clamped = Math.min(def.max, Math.max(def.min, value));
  const steps = Math.round((clamped - def.min) / def.step);
  // Rounded to the step's decimals, as floating point adds noise to every step.
  const decimals = (String(def.step).split(".")[1] ?? "").length;
  return Number(Math.min(def.max, def.min + steps * def.step).toFixed(decimals));
}

/** A slider's or a choice's value for the panel, in the language's locale: "20 %", "15°". */
export function formatSettingValue(value: number, unit: SettingUnit | undefined, locale: string) {
  switch (unit) {
    case "percent":
      return new Intl.NumberFormat(locale, { style: "percent" }).format(value);
    case "degrees":
      return `${new Intl.NumberFormat(locale).format(value)}°`;
    default:
      return new Intl.NumberFormat(locale).format(value);
  }
}

/** A value for one setting, or undefined if it doesn't fit the setting. */
export function validValue(def: SettingDef, value: unknown): boolean | number | undefined {
  switch (def.kind) {
    case "switch":
      return typeof value === "boolean" ? value : undefined;
    case "slider":
      return typeof value === "number" && Number.isFinite(value)
        ? snapToSlider(def, value)
        : undefined;
    case "choice":
      return def.options.some((option) => option === value) ? (value as number) : undefined;
  }
}

/**
 * The saved settings that still fit, from what's in localStorage. Unknown keys,
 * settings that aren't saved and values of the wrong kind or out of range are left
 * out (an older build's save, or one edited by hand), so those settings keep their
 * defaults instead of breaking the map.
 */
export function savedSettings(saved: unknown): Partial<Settings> {
  if (typeof saved !== "object" || saved === null) return {};
  const out: Partial<Record<SettingKey, boolean | number>> = {};
  for (const key of SETTING_KEYS) {
    const def = SETTINGS[key];
    if (!def.saved) continue;
    const value = validValue(def, (saved as Record<string, unknown>)[key]);
    if (value !== undefined) out[key] = value;
  }
  return out as Partial<Settings>;
}

/**
 * The settings that are kept over a reload, for localStorage. `reduceMotion` only when
 * someone has changed it from the system's, so until then it keeps following the system.
 */
export function settingsToSave(settings: Settings, systemReducesMotion = false): Partial<Settings> {
  const followsSystem = settings.reduceMotion === systemReducesMotion;
  return Object.fromEntries(
    SETTING_KEYS.filter(
      (key) => SETTINGS[key].saved && !(key === "reduceMotion" && followsSystem),
    ).map((key) => [key, settings[key]]),
  ) as Partial<Settings>;
}
