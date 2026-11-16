/*
 * reload.ts: the kiosk's last resort. When the map can't recover by itself (a
 * render crash, a lost WebGL context), it waits a moment and reloads the page.
 */

/** How long the screen stays blank before the page reloads. */
export const RELOAD_DELAY_MS = 5000;

/** Reloads the page after a delay. Returns a function that cancels the reload. */
export function scheduleReload(delayMs = RELOAD_DELAY_MS) {
  const timer = setTimeout(() => window.location.reload(), delayMs);
  return () => clearTimeout(timer);
}
