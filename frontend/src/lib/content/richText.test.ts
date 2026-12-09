import { describe, expect, it } from "vitest";

import { plainText } from "./richText";

describe("plainText", () => {
  it("joins the spans of a block and the blocks with a space", () => {
    expect(
      plainText([
        { _type: "block", children: [{ text: "Hej " }, { text: "verden." }] },
        { _type: "block", children: [{ text: "Næste afsnit." }] },
      ]),
    ).toBe("Hej verden. Næste afsnit.");
  });

  it("skips empty blocks and anything that isn't text", () => {
    expect(
      plainText([
        { _type: "block", children: [] },
        { _type: "image" },
        { _type: "block", children: [{ text: "Tekst" }] },
      ]),
    ).toBe("Tekst");
  });

  it("is empty for no text", () => {
    expect(plainText(null)).toBe("");
    expect(plainText(undefined)).toBe("");
  });
});
