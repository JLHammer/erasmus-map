// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TOGGLE_KNOB_INSET_PX, TOGGLE_OPTION_WIDTH_PX } from "../lib/overlay/placement";
import { renderWithTheme } from "./renderWithTheme";
import { Toggle } from "./Toggle";

afterEach(cleanup);

function renderToggle(onRight: boolean) {
  const onToggle = vi.fn();
  renderWithTheme(
    <Toggle options={["DA", "EN"]} onRight={onRight} label="Switch" onToggle={onToggle} />,
  );
  const button = screen.getByRole("button", { name: "Switch" });
  // jsdom lays nothing out: give the toggle its real size, unscaled.
  const width = 2 * TOGGLE_OPTION_WIDTH_PX + 2 * TOGGLE_KNOB_INSET_PX;
  Object.defineProperty(button, "offsetWidth", { value: width });
  button.getBoundingClientRect = () => new DOMRect(0, 0, width, TOGGLE_OPTION_WIDTH_PX);
  return { button, onToggle };
}

/** A tap in the middle of the left or right option: a click with a pointer has detail 1. */
const tapAt = (button: HTMLElement, side: "left" | "right") =>
  fireEvent.click(button, {
    detail: 1,
    clientX:
      TOGGLE_KNOB_INSET_PX +
      (side === "left" ? TOGGLE_OPTION_WIDTH_PX / 2 : TOGGLE_OPTION_WIDTH_PX * 1.5),
  });

describe("Toggle", () => {
  it("a tap on the other option switches", () => {
    const { button, onToggle } = renderToggle(false);
    tapAt(button, "right");
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it("a tap on the option already on does nothing", () => {
    const { button, onToggle } = renderToggle(true);
    tapAt(button, "right");
    expect(onToggle).not.toHaveBeenCalled();
  });

  it("a key press always switches", () => {
    const { button, onToggle } = renderToggle(true);
    fireEvent.click(button, { detail: 0 });
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it("shows both options and keeps the knob out of the accessibility tree", () => {
    const { button } = renderToggle(false);
    expect(button.textContent).toContain("DA");
    expect(button.textContent).toContain("EN");
    expect(button.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });
});
