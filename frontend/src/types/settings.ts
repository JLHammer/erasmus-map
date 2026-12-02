/*
 * settings.ts: the types that describe a setting (lib/settings.ts): its kind, group,
 * where it's shown and its limits.
 */

/** The headings the settings are grouped under, in the panel. */
export type SettingGroup = "accessibility" | "map" | "graticule";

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

/** The two docks, one on each side of the screen. */
export type DockSide = "left" | "right";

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
