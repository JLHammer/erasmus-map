// One-off: turns Natural Earth's countries into public/geo/country-labels.json for
// the country name labels (scene/Labels.tsx). Only needs running again to change
// which countries are included or to update to a newer Natural Earth release.
//
// Download the 1:50m countries (public domain) as GeoJSON from natural-earth-vector,
// release v5.1.2, the same as the coastlines and borders (scripts/build-geo-lines.ts):
//   https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson
// Then, from frontend/:
//   node scripts/build-country-labels.ts path/to/ne_50m_admin_0_countries.geojson
//
// Only the label point is kept, not the outline. The output is one list with one
// entry per country: [ISO 3166-1 alpha-2 code, latitude, longitude, the web-map zoom
// level the name first shows at, Natural Earth's label rank (1 = most important)].
// There are no names: the app writes them in the screen's language with
// Intl.DisplayNames, as it does for the countries in the activity panel.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const input = process.argv[2];
if (!input) {
  console.error(
    "Usage: node scripts/build-country-labels.ts path/to/ne_50m_admin_0_countries.geojson",
  );
  process.exit(1);
}
const out = fileURLToPath(new URL("../public/geo/country-labels.json", import.meta.url));

/** The properties of a Natural Earth country used here. It has many more. */
interface CountryProperties {
  ISO_A2_EH: string;
  LABEL_X: number;
  LABEL_Y: number;
  MIN_LABEL: number;
  LABELRANK: number;
}

interface Countries {
  features: { properties: CountryProperties }[];
}

/** [code, latitude, longitude, zoom level it first shows at, label rank] */
type Label = [code: string, lat: number, lng: number, minZoom: number, rank: number];

const countries: Countries = JSON.parse(readFileSync(input, "utf8"));

/**
 * One entry per code. Some codes cover several features (AU: Australia and two island
 * territories).
 */
const byCode = new Map<string, Label>();
for (const { properties: p } of countries.features) {
  // ISO_A2_EH fills in the codes ISO_A2 leaves out (France, Norway). Places without
  // a code (Somaliland, Northern Cyprus) have no name in Intl.DisplayNames either.
  const code = p.ISO_A2_EH;
  if (!/^[A-Z]{2}$/.test(code)) continue;
  const entry: Label = [
    code,
    +p.LABEL_Y.toFixed(2),
    +p.LABEL_X.toFixed(2),
    p.MIN_LABEL,
    p.LABELRANK,
  ];
  // Keep the one that shows first: the country itself, not its small territories.
  const kept = byCode.get(code);
  if (!kept || entry[3] < kept[3]) byCode.set(code, entry);
}

const labels = [...byCode.values()].sort((a, b) => a[3] - b[3] || a[4] - b[4]);
mkdirSync(new URL("../public/geo/", import.meta.url), { recursive: true });
writeFileSync(out, JSON.stringify(labels));
console.log(`${labels.length} country labels written to ${out}`);
