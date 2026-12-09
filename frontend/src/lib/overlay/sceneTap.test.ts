import { describe, expect, it } from "vitest";

import { addSceneTapPanel, closeSceneTapPanels, sceneTapPanelOpen } from "./sceneTap";

describe("scene tap panels", () => {
  it("tells whether one is open and closes it", () => {
    let open = true;
    const remove = addSceneTapPanel({ isOpen: () => open, close: () => (open = false) });
    expect(sceneTapPanelOpen()).toBe(true);
    closeSceneTapPanels();
    expect(open).toBe(false);
    expect(sceneTapPanelOpen()).toBe(false);
    remove();
  });

  it("forgets a removed panel", () => {
    const remove = addSceneTapPanel({ isOpen: () => true, close: () => {} });
    remove();
    expect(sceneTapPanelOpen()).toBe(false);
  });
});
