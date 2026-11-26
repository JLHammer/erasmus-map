/*
 * motion.ts: whether the system asks for less motion.
 *
 * Only where the `reduceMotion` setting starts (see settingsStore). Everything else
 * reads the setting, which can be switched on or off whatever the system says.
 */

/** True when reduced motion is turned on in the system settings. */
export function systemReducesMotion() {
  // No matchMedia in the unit tests, which run in Node.
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}
