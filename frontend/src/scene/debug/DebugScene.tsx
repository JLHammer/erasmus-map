/*
 * DebugScene: the debug tools inside the Canvas, each mounted only while debug mode
 * and its switch in the debug panel are on (hooks/store/debugStore.ts), so they cost
 * nothing otherwise. A new tool gets its own file in this folder and a line here.
 *
 * MapScene loads this lazily, and only in builds with the debug tools
 * (__DEBUG_TOOLS__ in vite.config.ts), so none of this folder is in the real build.
 */

import { useDebugStore } from "../../hooks/store/debugStore";
import { MapSeams } from "./MapSeams";
import { NameBoxes } from "./NameBoxes";
import { SpecsProbe } from "./SpecsProbe";
import { TapTargets } from "./TapTargets";

export function DebugScene() {
  const on = useDebugStore((s) => s.on);
  const specs = useDebugStore((s) => s.specs);
  const mapSeams = useDebugStore((s) => s.mapSeams);
  const tapTargets = useDebugStore((s) => s.tapTargets);
  const nameBoxes = useDebugStore((s) => s.nameBoxes);

  if (!on) return null;

  return (
    <>
      {mapSeams && <MapSeams />}
      {tapTargets && <TapTargets />}
      {nameBoxes && <NameBoxes />}
      {specs && <SpecsProbe />}
    </>
  );
}
