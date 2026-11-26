import { describe, expect, it } from "vitest";

import { DANISH_NAMES as STUDIO_NAMES } from "../../../studio/lib/countries";
import { countryNames, DANISH_NAMES } from "./countryNames";

describe("countryNames", () => {
  it("uses the browser's names in both languages", () => {
    expect(countryNames("da-DK")("DE")).toBe("Tyskland");
    expect(countryNames("en-GB")("DE")).toBe("Germany");
  });

  it("follows Statistics Denmark where the Danish name differs", () => {
    expect(countryNames("da-DK")("MM")).toBe("Myanmar");
    expect(countryNames("da-DK")("FK")).toBe("Falklandsøerne");
  });

  it("shortens the same names in English", () => {
    expect(countryNames("en-GB")("MM")).toBe("Myanmar");
    expect(countryNames("en-GB")("FK")).toBe("Falkland Islands");
  });

  it("keeps the browser's other English names", () => {
    expect(countryNames("en-GB")("TL")).not.toBe(DANISH_NAMES.TL);
  });

  it("returns the code when it has no name", () => {
    expect(countryNames("da-DK")("QX")).toBe("QX");
  });

  it("has the same Danish names as Studio", () => {
    expect(DANISH_NAMES).toEqual(STUDIO_NAMES);
  });
});
