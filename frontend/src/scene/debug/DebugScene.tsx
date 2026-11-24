/*
 * DebugScene: the debug tools inside the Canvas, each mounted only while debug mode
 * and its switch in the debug panel are on (hooks/store/debugStore.ts), so they cost
 * nothing otherwise. A new tool gets its own file in this folder and a line here.
 *
 * MapScene loads this lazily, and only in builds with the debug tools
 * (__DEBUG_TOOLS__ in vite.config.ts), so none of this folder is in the real build.
 */

import { useDebugStore } from "../../hooks/store/debugStore";
import { Antimeridian } from "./Antimeridian";
import { SpecsProbe } from "./SpecsProbe";

export function DebugScene() {
  const on = useDebugStore((s) => s.on);
  const specs = useDebugStore((s) => s.specs);
  const antimeridian = useDebugStore((s) => s.antimeridian);

  if (!on) return null;

  return (
    <>
      {antimeridian && <Antimeridian />}
      {specs && <SpecsProbe />}
    </>
  );
}
