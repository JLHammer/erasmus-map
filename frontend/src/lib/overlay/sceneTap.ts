/*
 * sceneTap.ts: panels outside mapStore that a tap on the scene closes, like the
 * information, settings, accessibility and credits panels (closePanels in mapStore).
 * The debug panel adds itself here (hooks/store/debugStore.ts), so the main code never
 * imports the debug tools. useTouchTracking asks whether one is open, so the tap that
 * closes it doesn't stop the idle spin, and scene/BackgroundTap.tsx closes them.
 */

/** A panel a tap on the scene closes. */
export interface SceneTapPanel {
  isOpen: () => boolean;
  close: () => void;
}

const panels = new Set<SceneTapPanel>();

/** Adds a panel for a tap on the scene to close. Returns a function that removes it. */
export function addSceneTapPanel(panel: SceneTapPanel) {
  panels.add(panel);
  return () => {
    panels.delete(panel);
  };
}

/** Whether one of the added panels is open. */
export function sceneTapPanelOpen() {
  for (const panel of panels) if (panel.isOpen()) return true;
  return false;
}

/** Closes the added panels that are open. */
export function closeSceneTapPanels() {
  for (const panel of panels) if (panel.isOpen()) panel.close();
}
