import { describe, expect, it } from "vitest";

import { STRINGS } from "./strings";

describe("counted strings", () => {
  it("uses the singular for one and the plural otherwise, in Danish", () => {
    const { weeks, activities, places } = STRINGS.da;
    expect([weeks(1), weeks(3)]).toEqual(["1 uge", "3 uger"]);
    expect([activities(1), activities(2)]).toEqual(["1 aktivitet", "2 aktiviteter"]);
    expect(places(4)).toBe("4 steder");
  });

  it("does the same in English", () => {
    const { weeks, activities, places } = STRINGS.en;
    expect([weeks(1), weeks(3)]).toEqual(["1 week", "3 weeks"]);
    expect([activities(1), activities(2)]).toEqual(["1 activity", "2 activities"]);
    expect(places(4)).toBe("4 places");
  });
});

describe("language button", () => {
  it("names the other language, in that language", () => {
    expect(STRINGS.da.otherLanguage).toEqual({
      language: "en",
      short: "EN",
      label: "Switch to English",
    });
    expect(STRINGS.en.otherLanguage).toEqual({
      language: "da",
      short: "DA",
      label: "Skift til dansk",
    });
  });
});
