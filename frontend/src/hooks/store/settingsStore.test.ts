import { beforeEach, describe, expect, it, vi } from "vitest";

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
    expect((await load()).getState()).toMatchObject({ graticule: false, debug: false });
  });

  it("keeps the saved settings over a reload, but not debug mode", async () => {
    const store = await load();
    store.getState().setSetting("graticule", true);
    store.getState().setSetting("graticuleStep", 30);
    store.getState().setSetting("debug", true);
    expect(savedState()).not.toHaveProperty("debug");

    expect((await load()).getState()).toMatchObject({
      graticule: true,
      graticuleStep: 30,
      debug: false,
    });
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

  it("resets everything to the defaults", async () => {
    const store = await load();
    store.getState().setSetting("graticule", true);
    store.getState().setSetting("debug", true);
    store.getState().resetSettings();
    expect(store.getState()).toMatchObject({ graticule: false, debug: false });
    expect(savedState().graticule).toBe(false);
  });
});
