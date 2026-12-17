// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { useMapStore } from "../hooks/store/mapStore";
import { STRINGS } from "../i18n/strings";
import { InfoButton } from "./InfoButton";
import { renderWithTheme } from "./renderWithTheme";
import { SettingsButton } from "./SettingsButton";

const initial = useMapStore.getState();
beforeEach(() => {
  useMapStore.setState(initial, true);
  renderWithTheme(
    <>
      <InfoButton />
      <SettingsButton />
    </>,
  );
});
afterEach(cleanup);

const info = () => screen.getByRole("button", { name: STRINGS.da.info });
const settings = () => screen.getByRole("button", { name: STRINGS.da.settings });

describe("PanelButton, as the information and settings buttons", () => {
  it("open and close their panel, and say so", () => {
    expect(info().getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(info());
    expect(useMapStore.getState().rightPanel).toBe("info");
    expect(info().getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(info());
    expect(useMapStore.getState().rightPanel).toBeNull();
    expect(info().getAttribute("aria-expanded")).toBe("false");
  });

  it("share one place: opening the settings closes the information", () => {
    fireEvent.click(info());
    fireEvent.click(settings());
    expect(useMapStore.getState().rightPanel).toBe("settings");
    expect(info().getAttribute("aria-expanded")).toBe("false");
  });
});
