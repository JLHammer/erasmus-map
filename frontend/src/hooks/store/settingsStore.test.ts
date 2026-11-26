import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SETTINGS_STORAGE_KEY } from "./settingsStore";

// The tests run in Node, without a browser's localStorage: a small one in memory.
const saved = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => void saved.set(key, value),
  removeItem: (key: string) => void saved.delete(key),
});

/** A fresh copy of the store, which reads localStorage as it would on a page load. */
async function load() {
  vi.resetModules();
  return (await import("./settingsStore")).useSettingsStore;
}

const savedState = () => JSON.parse(saved.get(SETTINGS_STORAGE_KEY) ?? "null")?.state;

beforeEach(() => saved.clear());

describe("settings store", () => {
  it("starts at the defaults", async () => {
    expect((await load()).getState()).toMatchObject({ graticule: false });
  });

  it("keeps the saved settings over a reload", async () => {
    const store = await load();
    store.getState().setSetting("graticule", true);
    store.getState().setSetting("graticuleStep", 30);

    expect((await load()).getState()).toMatchObject({ graticule: true, graticuleStep: 30 });
  });

  it("ignores a broken save", async () => {
    saved.set(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ state: { graticuleStep: "lots" }, version: 1 }),
    );
    expect((await load()).getState().graticuleStep).toBe(15);
  });

  it("drops a save from another version", async () => {
    saved.set(SETTINGS_STORAGE_KEY, JSON.stringify({ state: { graticule: true }, version: 0 }));
    expect((await load()).getState().graticule).toBe(false);
  });

  describe("reduced motion", () => {
    const system = (reduces: boolean) => vi.stubGlobal("matchMedia", () => ({ matches: reduces }));
    afterEach(() => system(false));

    it("starts at the system's setting", async () => {
      system(true);
      expect((await load()).getState().reduceMotion).toBe(true);
      system(false);
      expect((await load()).getState().reduceMotion).toBe(false);
    });

    it("can be overridden either way, and stays so over a reload", async () => {
      for (const reduces of [true, false]) {
        saved.clear();
        system(reduces);
        (await load()).getState().setSetting("reduceMotion", !reduces);
        expect((await load()).getState().reduceMotion).toBe(!reduces);
      }
    });

    it("keeps following the system when only other settings were changed", async () => {
      system(false);
      (await load()).getState().setSetting("graticule", true);
      system(true);
      expect((await load()).getState()).toMatchObject({ graticule: true, reduceMotion: true });
    });

    it("resets to the system's setting", async () => {
      system(true);
      const store = await load();
      store.getState().setSetting("reduceMotion", false);
      store.getState().resetSettings();
      expect(store.getState().reduceMotion).toBe(true);
    });
  });

  it("resets everything to the defaults", async () => {
    const store = await load();
    store.getState().setSetting("graticule", true);
    store.getState().resetSettings();
    expect(store.getState()).toMatchObject({ graticule: false });
    expect(savedState().graticule).toBe(false);
  });
});
