/*
 * DebugOverlays: every debug overlay in the scene, mounted together by MapScene
 * while debug mode is on (the "Debug mode" button, debugStore.ts), so they cost
 * nothing otherwise. A new overlay gets its own file
 * in this folder and a line here.
 */

import { Antimeridian } from "./Antimeridian";

export function DebugOverlays() {
  return (
    <>
      <Antimeridian />
    </>
  );
}
