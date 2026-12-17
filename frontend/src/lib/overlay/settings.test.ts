import { describe, expect, it } from "vitest";

import {
  ACCESSIBILITY_KEYS,
  defaultSettings,
  DOCK_KEYS,
  dockKeys,
  formatSettingValue,
  isKeyOfKind,
  savedSettings,
  SETTING_KEYS,
  settingGroups,
  SETTINGS,
  settingsToSave,
  snapToSlider,
  validValue,
  type SliderSetting,
} from "./settings";

const slider: SliderSetting = {
  kind: "slider",
  group: "graticule",
  saved: true,
  place: "advanced",
  min: 0.05,
  max: 0.6,
  step: 0.05,
  default: 0.2,
};

describe("the settings list", () => {
  it("puts every setting in exactly one place, in the list's order", () => {
    const panelKeys = [...settingGroups("main"), ...settingGroups("advanced")].flatMap(
      (g) => g.keys,
    );
    expect(
      [
        ...panelKeys,
        ...DOCK_KEYS.left,
        ...DOCK_KEYS.right,
        ...ACCESSIBILITY_KEYS,
        "idleSpin",
      ].sort(),
    ).toEqual([...SETTING_KEYS].sort());
    expect(settingGroups("main").flatMap((g) => g.keys)).toEqual(
      SETTING_KEYS.filter((key) => SETTINGS[key].place === "main"),
    );
  });

  it("keeps the docks' switches out of the panel, and the lines' tuning in it", () => {
    expect(DOCK_KEYS.left).toEqual([
      "pins",
      "labels",
      "borders",
      "coastlines",
      "graticule",
      "scaleBar",
    ]);
    expect(DOCK_KEYS.right).toEqual(["clouds", "sun", "moon", "stars", "heatmap", "sunTime"]);
    expect(SETTINGS.idleSpin.place).toBe("cameraControls");
    expect(settingGroups("main")).toEqual([
      { group: "map", keys: ["mapBrightness", "oceanBrightness"] },
      { group: "graticule", keys: ["graticuleSpecial"] },
    ]);
    expect(ACCESSIBILITY_KEYS).toEqual(["reduceMotion"]);
    expect(settingGroups("advanced")).toEqual([
      { group: "map", keys: ["endlessMap"] },
      { group: "graticule", keys: ["graticuleStep", "graticuleOpacity"] },
    ]);
  });

  it("puts the switches off by default at the bottom of each dock", () => {
    for (const keys of [DOCK_KEYS.left, DOCK_KEYS.right]) {
      const firstOff = keys.findIndex((key) => !SETTINGS[key].default);
      if (firstOff === -1) continue;
      expect(keys.slice(firstOff).every((key) => !SETTINGS[key].default)).toBe(true);
    }
  });

  it("leaves the sky out of the docks on the flat map", () => {
    expect(dockKeys("left", "globe")).toEqual(DOCK_KEYS.left);
    expect(dockKeys("right", "globe")).toEqual(DOCK_KEYS.right);
    expect(dockKeys("left", "flat")).toEqual(DOCK_KEYS.left);
    expect(dockKeys("right", "flat")).toEqual(["clouds", "heatmap", "sunTime"]);
  });

  it("only puts switches in the docks", () => {
    for (const key of SETTING_KEYS.filter((k) => SETTINGS[k].place.endsWith("Dock"))) {
      expect(SETTINGS[key].kind).toBe("switch");
    }
  });

  it("leaves motion on until someone reduces it", () => {
    expect(defaultSettings().reduceMotion).toBe(false);
    expect(defaultSettings(true).reduceMotion).toBe(true);
  });

  it("has defaults that fit their own settings", () => {
    const defaults = defaultSettings();
    for (const key of SETTING_KEYS) {
      expect(validValue(SETTINGS[key], defaults[key]), key).toBe(SETTINGS[key].default);
    }
  });
});

describe("isKeyOfKind", () => {
  it("is true exactly for the settings of that kind", () => {
    for (const key of SETTING_KEYS) {
      for (const kind of ["switch", "slider", "choice"] as const) {
        expect(isKeyOfKind(key, kind)).toBe(SETTINGS[key].kind === kind);
      }
    }
  });
});

describe("snapToSlider", () => {
  it("keeps a value inside the limits", () => {
    expect(snapToSlider(slider, 2)).toBe(0.6);
    expect(snapToSlider(slider, -1)).toBe(0.05);
  });

  it("puts a value on the nearest step, without floating point noise", () => {
    expect(snapToSlider(slider, 0.31)).toBe(0.3);
    expect(snapToSlider(slider, 0.05 + 5 * 0.05)).toBe(0.3);
  });
});

describe("formatSettingValue", () => {
  it("shows a percentage the way the language writes it", () => {
    expect(formatSettingValue(0.2, "percent", "da-DK")).toMatch(/^20\s%$/);
    expect(formatSettingValue(0.2, "percent", "en-GB")).toBe("20%");
  });

  it("shows degrees and plain numbers in the locale", () => {
    expect(formatSettingValue(15, "degrees", "da-DK")).toBe("15°");
    expect(formatSettingValue(1.5, undefined, "da-DK")).toBe("1,5");
    expect(formatSettingValue(1.5, undefined, "en-GB")).toBe("1.5");
  });
});

describe("validValue", () => {
  it("only takes true or false for a switch", () => {
    expect(validValue(SETTINGS.graticule, true)).toBe(true);
    expect(validValue(SETTINGS.graticule, "yes")).toBeUndefined();
  });

  it("only takes one of the options for a choice", () => {
    expect(validValue(SETTINGS.graticuleStep, 30)).toBe(30);
    expect(validValue(SETTINGS.graticuleStep, 7)).toBeUndefined();
  });

  it("only takes a real number for a slider", () => {
    expect(validValue(slider, Number.NaN)).toBeUndefined();
    expect(validValue(slider, "0.3")).toBeUndefined();
  });
});

describe("saving and loading", () => {
  it("saves the settings marked to be saved", () => {
    const saved = settingsToSave({ ...defaultSettings(), graticule: true });
    expect(saved.graticule).toBe(true);
  });

  it("saves reduced motion only when it differs from the system's", () => {
    for (const system of [true, false]) {
      const followed = { ...defaultSettings(), reduceMotion: system };
      expect(settingsToSave(followed, system)).not.toHaveProperty("reduceMotion");
      const overridden = { ...followed, reduceMotion: !system };
      expect(settingsToSave(overridden, system).reduceMotion).toBe(!system);
    }
  });

  it("loads what still fits and leaves out the rest", () => {
    expect(
      savedSettings({
        graticule: true,
        graticuleStep: 7,
        graticuleOpacity: 5,
        debug: true,
        removedSetting: 1,
      }),
    ).toEqual({ graticule: true, graticuleOpacity: 0.6 });
  });

  it("loads nothing from something that isn't a save", () => {
    expect(savedSettings(undefined)).toEqual({});
    expect(savedSettings("broken")).toEqual({});
  });
});
