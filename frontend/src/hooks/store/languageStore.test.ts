import { beforeEach, describe, expect, it, vi } from "vitest";

import { LANGUAGE_STORAGE_KEY } from "./languageStore";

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
  return (await import("./languageStore")).useLanguageStore;
}

const savedLanguage = () => JSON.parse(saved.get(LANGUAGE_STORAGE_KEY) ?? "null")?.state?.language;

beforeEach(() => saved.clear());

describe("language", () => {
  it("starts in Danish", async () => {
    expect((await load()).getState().language).toBe("da");
  });

  it("toggles between Danish and English", async () => {
    const store = await load();
    store.getState().toggleLanguage();
    expect(store.getState().language).toBe("en");
    store.getState().toggleLanguage();
    expect(store.getState().language).toBe("da");
  });

  it("saves the choice, and only the language", async () => {
    const store = await load();
    store.getState().setLanguage("en");
    expect(savedLanguage()).toBe("en");
    expect(Object.keys(JSON.parse(saved.get(LANGUAGE_STORAGE_KEY)!).state)).toEqual(["language"]);
  });

  it("keeps English after a reload", async () => {
    (await load()).getState().setLanguage("en");
    expect((await load()).getState().language).toBe("en");
  });

  it("falls back to Danish when the saved value isn't a language", async () => {
    saved.set(LANGUAGE_STORAGE_KEY, JSON.stringify({ state: { language: "xx" }, version: 0 }));
    expect((await load()).getState().language).toBe("da");
  });
});
