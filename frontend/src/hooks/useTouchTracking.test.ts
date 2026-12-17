// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { DOCK_ATTRIBUTE } from "../lib/overlay/dock";
import { useMapStore } from "./store/mapStore";
import { useTouchTracking } from "./useTouchTracking";

const initial = useMapStore.getState();
beforeEach(() => {
  useMapStore.setState(initial, true);
  renderHook(() => useTouchTracking());
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

/** Puts an element on the page to touch. */
function add<K extends keyof HTMLElementTagNameMap>(tag: K, attribute?: string) {
  const element = document.createElement(tag);
  if (attribute) element.setAttribute(attribute, "");
  document.body.append(element);
  return element;
}

const pointer = (type: string, target: EventTarget, pointerId = 1) =>
  act(() => {
    target.dispatchEvent(new PointerEvent(type, { pointerId, bubbles: true }));
  });

describe("useTouchTracking", () => {
  it("marks a finger down until it lifts, and notes the touch", () => {
    const button = add("button");
    pointer("pointerdown", button);
    expect(useMapStore.getState()).toMatchObject({ isTouching: true, closingTouch: false });
    expect(useMapStore.getState().lastTouchAt).toBeGreaterThan(initial.lastTouchAt);
    pointer("pointerup", button);
    expect(useMapStore.getState().isTouching).toBe(false);
  });

  it("waits for the last finger to lift", () => {
    const button = add("button");
    pointer("pointerdown", button, 1);
    pointer("pointerdown", button, 2);
    pointer("pointerup", button, 1);
    expect(useMapStore.getState().isTouching).toBe(true);
    pointer("pointercancel", button, 2);
    expect(useMapStore.getState().isTouching).toBe(false);
  });

  it("a touch outside an open dock closes it, and doesn't count as use", () => {
    useMapStore.setState({ docksOpen: { left: true, right: false } });
    pointer("pointerdown", add("button"));
    expect(useMapStore.getState()).toMatchObject({ isTouching: true, closingTouch: true });
    expect(useMapStore.getState().lastTouchAt).toBe(initial.lastTouchAt);
  });

  it("a touch inside the open dock is ordinary use", () => {
    useMapStore.setState({ docksOpen: { left: true, right: false } });
    const dock = add("div", DOCK_ATTRIBUTE);
    const icon = document.createElement("button");
    dock.append(icon);
    pointer("pointerdown", icon);
    expect(useMapStore.getState().closingTouch).toBe(false);
  });

  it("with the info panel open, a touch on the map closes it, but one on a button doesn't", () => {
    useMapStore.getState().setPanelOpen("info", true);
    pointer("pointerdown", add("button"));
    expect(useMapStore.getState().closingTouch).toBe(false);
    pointer("pointerup", document.body);
    pointer("pointerdown", add("canvas"));
    expect(useMapStore.getState().closingTouch).toBe(true);
  });

  it("never leaves a touch stuck down when the window loses focus", () => {
    pointer("pointerdown", add("button"));
    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    expect(useMapStore.getState().isTouching).toBe(false);
  });

  it("counts a key as use", () => {
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    });
    expect(useMapStore.getState().lastTouchAt).toBeGreaterThan(initial.lastTouchAt);
  });
});
