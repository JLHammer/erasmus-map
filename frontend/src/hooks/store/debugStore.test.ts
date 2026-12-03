import { beforeEach, describe, expect, it, vi } from "vitest";

import { MAP_BRIGHTNESS } from "../../lib/mapBrightness";

// The tests run in Node, without a browser's window: the store only writes to it.
const fakeWindow: Partial<Window> = {};
vi.stubGlobal("window", fakeWindow);

/** A fresh copy of the store, as on a page load. */
async function load() {
  vi.resetModules();
  return (await import("./debugStore")).useDebugStore;
}

beforeEach(() => {
  delete fakeWindow.__mapBrightness;
});

describe("debug store: map brightness", () => {
  it("starts with the switch off and the slider at the map's own look", async () => {
    const state = (await load()).getState();
    expect(state.mapBrightness).toBe(false);
    expect(state.mapBrightnessValue).toBe(MAP_BRIGHTNESS);
  });

  it("hands the slider to the globe only while the switch is on", async () => {
    const store = await load();
    store.getState().setMapBrightnessValue(0.7);
    expect(fakeWindow.__mapBrightness).toBeUndefined();

    store.getState().toggleTool("mapBrightness");
    expect(fakeWindow.__mapBrightness).toBe(0.7);

    store.getState().setMapBrightnessValue(0.8);
    expect(fakeWindow.__mapBrightness).toBe(0.8);

    store.getState().toggleTool("mapBrightness");
    expect(fakeWindow.__mapBrightness).toBeUndefined();
  });

  it("resets the slider to the map's own look", async () => {
    const store = await load();
    store.getState().toggleTool("mapBrightness");
    store.getState().setMapBrightnessValue(0.6);

    store.getState().resetMapBrightnessValue();
    expect(store.getState().mapBrightnessValue).toBe(MAP_BRIGHTNESS);
    expect(fakeWindow.__mapBrightness).toBe(MAP_BRIGHTNESS);
  });
});
