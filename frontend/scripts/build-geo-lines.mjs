// One-off: downloads Natural Earth's 1:50m coastlines and country borders (public
// domain) and writes them to public/geo/coastlines.json and public/geo/borders.json
// for the map lines (scene/GeoLines.tsx). Only needs running again to change what's
// kept or to update to a newer Natural Earth release. From frontend/:
//   node scripts/build-geo-lines.mjs
//
// The files are slimmed down for the map:
// - Coordinates are rounded to 4 decimals (about 11 m).
// - Properties are removed, except each border's type (FEATURECLA): "International
//   boundary (verify)", or e.g. "Disputed (please verify)" where the border isn't settled.
// - A few borders are left out (OMITTED_BORDERS), added (ADDED_BORDERS) or settled
//   (SETTLED_BORDERS).
//
// Which borders the map shows follows Denmark's position first, then the EU's. Where
// neither regards a line as a border it's left out, and where both do it's solid. The
// other borders that aren't settled are dashed (lib/geoLines.ts).
//
// Each layer is written twice: in full (coastlines.json, borders.json), for close
// zooms, and simplified (coastlines-low.json, borders-low.json), for the rest. The map
// switches between them by zoom (lib/lineDetail.ts). Simplifying only drops points, so
// the ones kept are exactly where they are in the full file, and every dropped point
// lies within LOW_TOLERANCE_KM of the simplified line (Douglas–Peucker).
//
// One feature per line and no other whitespace, so the files stay small and a change
// to one line shows up as one line in Git. Prettier skips them (.prettierignore).
import { mkdirSync, writeFileSync } from "node:fs";

/** A fixed release, so running the script again can't change the borders unnoticed. */
const VERSION = "v5.1.2";
const SOURCE = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${VERSION}/geojson/`;
const OUT = new URL("../public/geo/", import.meta.url);

/** Borders that aren't drawn, by Natural Earth's ID (NE_ID), and where they are. */
const OMITTED_BORDERS = new Map([
  // Between Crimea and the rest of Ukraine: Denmark and the EU regard Crimea as Ukrainian.
  [1746708787, "Crimea"],
  // The Green Line: the whole of Cyprus is in the EU, and the line isn't an external border of it.
  [1746708491, "Cyprus"],
  // Between Somaliland and Somalia: Denmark and the EU support Somalia's territorial integrity.
  [1746705343, "Somaliland"],
  // The ceasefire line on the Golan's Syrian side. Its Israeli side is in ADDED_BORDERS.
  [1746708629, "the Golan Heights"],
  // Morocco's wall through Western Sahara. The border with Morocco is in ADDED_BORDERS.
  [1746705351, "Western Sahara"],
  // Both are part of China.
  [1746708389, "Hong Kong"],
  [1746705295, "Macao"],
]);

/** Borders from Natural Earth's disputed lines that are drawn too (dashed), by NE_ID. */
const ADDED_BORDERS = new Map([
  // The Golan's Israeli side: the EU doesn't recognise Israel's sovereignty over the Golan.
  [1746705871, "the Golan Heights"],
  // Between Morocco and Western Sahara: the EU's court treats it as a separate territory.
  [1746705527, "Western Sahara"],
]);

/** Borders Natural Earth calls disputed that are drawn as settled, by NE_ID. */
const SETTLED_BORDERS = new Map([
  // Between Crimea and Russia: with Crimea Ukrainian, this is Ukraine's border with Russia.
  [1746708837, "the Kerch Strait"],
]);
const INTERNATIONAL = "International boundary (verify)";

const round = (coordinates) =>
  Array.isArray(coordinates) ? coordinates.map(round) : Number(coordinates.toFixed(4));

/**
 * How far the simplified lines may stray from the full ones. Under a pixel wherever
 * they're shown: DETAIL_MIN_ZOOM in lib/lineDetail.ts takes over before it would be
 * more. Change one and check the other.
 */
const LOW_TOLERANCE_KM = 2.5;
const KM_PER_DEGREE = 111.2;

/**
 * Distance in km from point p to the segment a–b, all [lng, lat] with the longitudes
 * unwrapped. Flat around p's latitude, which is close enough at these distances, and is
 * how the line shader draws a segment: straight in lat/lng.
 */
function distanceKm([px, py], [ax, ay], [bx, by]) {
  const kx = KM_PER_DEGREE * Math.cos((py * Math.PI) / 180);
  const [x, y] = [(px - ax) * kx, (py - ay) * KM_PER_DEGREE];
  const [dx, dy] = [(bx - ax) * kx, (by - ay) * KM_PER_DEGREE];
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, (x * dx + y * dy) / lengthSq));
  return Math.hypot(x - t * dx, y - t * dy);
}

/**
 * A line with only the points it needs to stay within LOW_TOLERANCE_KM (Douglas–Peucker).
 * The ends stay, and a closed ring keeps at least four points, so a small island stays
 * a small shape instead of a dash.
 */
function simplifyLine(line) {
  if (line.length <= 2) return line;
  // Unwrapped across the antimeridian, so 179° to -179° is 2° and not 358°.
  const points = [line[0]];
  for (const [lng, lat] of line.slice(1)) {
    const previous = points.at(-1)[0];
    points.push([previous + ((((lng - previous + 540) % 360) + 360) % 360) - 180, lat]);
  }
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const stack = [[0, line.length - 1]];
  while (stack.length > 0) {
    const [a, b] = stack.pop();
    let farthest = -1;
    let max = LOW_TOLERANCE_KM;
    for (let i = a + 1; i < b; i++) {
      const d = distanceKm(points[i], points[a], points[b]);
      if (d > max) [farthest, max] = [i, d];
    }
    if (farthest < 0) continue;
    keep[farthest] = 1;
    stack.push([a, farthest], [farthest, b]);
  }
  const [first, last] = [line[0], line.at(-1)];
  const closed = first[0] === last[0] && first[1] === last[1];
  if (closed && line.length >= 4 && keep.reduce((sum, k) => sum + k, 0) < 4) {
    keep[Math.round(line.length / 3)] = keep[Math.round((2 * line.length) / 3)] = 1;
  }
  return line.filter((_, i) => keep[i]);
}

const simplified = ({ properties, geometry }) => ({
  type: "Feature",
  properties,
  geometry: {
    type: geometry.type,
    coordinates:
      geometry.type === "LineString"
        ? simplifyLine(geometry.coordinates)
        : geometry.coordinates.map(simplifyLine),
  },
});

const pointCount = (features) =>
  features.reduce((sum, { geometry }) => sum + geometry.coordinates.flat(Infinity).length / 2, 0);

const slim = ({ geometry }, properties = null) => ({
  type: "Feature",
  properties,
  geometry: { type: geometry.type, coordinates: round(geometry.coordinates) },
});

async function download(name) {
  const response = await fetch(`${SOURCE}${name}.geojson`);
  if (!response.ok) throw new Error(`${name}: ${response.status} ${response.statusText}`);
  return (await response.json()).features;
}

function write(name, features) {
  const lines = features.map((feature) => JSON.stringify(feature)).join(",\n");
  const json = `{"type":"FeatureCollection","features":[\n${lines}\n]}\n`;
  writeFileSync(new URL(name, OUT), json);
  console.log(
    `${name}: ${features.length} features, ${pointCount(features)} points, ${Math.round(json.length / 1000)} kB`,
  );
}

/** A layer in full and simplified, e.g. coastlines.json and coastlines-low.json. */
function writeLevels(name, features) {
  write(`${name}.json`, features);
  write(`${name}-low.json`, features.map(simplified));
}

const [coastlines, borders, disputed] = await Promise.all([
  download("ne_50m_coastline"),
  download("ne_50m_admin_0_boundary_lines_land"),
  download("ne_50m_admin_0_boundary_lines_disputed_areas"),
]);
borders.push(...disputed.filter(({ properties }) => ADDED_BORDERS.has(properties.NE_ID)));

// A renamed property or ID would otherwise quietly undo these choices.
for (const [id, place] of [...OMITTED_BORDERS, ...ADDED_BORDERS, ...SETTLED_BORDERS]) {
  if (!borders.some(({ properties }) => properties.NE_ID === id)) {
    throw new Error(`No border has NE_ID ${id} (${place}). Has Natural Earth changed it?`);
  }
}
if (!borders.every(({ properties }) => properties.FEATURECLA)) {
  throw new Error("A border has no FEATURECLA. Has Natural Earth renamed it?");
}

mkdirSync(OUT, { recursive: true });
writeLevels(
  "coastlines",
  coastlines.map((feature) => slim(feature)),
);
writeLevels(
  "borders",
  borders
    .filter(({ properties }) => !OMITTED_BORDERS.has(properties.NE_ID))
    .map((feature) => {
      const { NE_ID, FEATURECLA } = feature.properties;
      return slim(feature, { FEATURECLA: SETTLED_BORDERS.has(NE_ID) ? INTERNATIONAL : FEATURECLA });
    }),
);
