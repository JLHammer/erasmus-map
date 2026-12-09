// One-off: turns the Yale Bright Star Catalogue into public/sky/stars.json for the
// star background (scene/effects/Stars.tsx). Only needs running again to change
// which stars are included.
//
// Download the catalogue (public domain) and unpack it:
//   http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz  (also on CDS as catalogue V/50)
// Then, from frontend/:
//   node scripts/build-stars.ts path/to/bsc5.dat
//
// The output is one flat list, four numbers per star: right ascension and declination
// in degrees (J2000), visual magnitude, and B−V colour index (0 when unknown).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The faintest stars included: about what you can see on a dark night. */
const FAINTEST_MAGNITUDE = 5.5;

const input = process.argv[2];
if (!input) {
  console.error("Usage: node scripts/build-stars.ts path/to/bsc5.dat");
  process.exit(1);
}
const out = fileURLToPath(new URL("../public/sky/stars.json", import.meta.url));

// The catalogue has fixed-width columns. Positions are 1-based in its ReadMe.
const field = (line: string, from: number, to: number) => line.slice(from - 1, to).trim();

const stars: number[] = [];
for (const line of readFileSync(input, "latin1").split(/\r?\n/)) {
  const raH = field(line, 76, 77);
  const vmag = field(line, 103, 107);
  // A few entries (removed or non-stellar objects) have no position or magnitude.
  if (!raH || !vmag) continue;
  const mag = Number(vmag);
  if (mag > FAINTEST_MAGNITUDE) continue;

  const ra =
    (Number(raH) + Number(field(line, 78, 79)) / 60 + Number(field(line, 80, 83)) / 3600) * 15;
  const sign = field(line, 84, 84) === "-" ? -1 : 1;
  const dec =
    sign *
    (Number(field(line, 85, 86)) +
      Number(field(line, 87, 88)) / 60 +
      Number(field(line, 89, 90)) / 3600);
  const bv = Number(field(line, 110, 114) || 0);

  stars.push(+ra.toFixed(2), +dec.toFixed(2), +mag.toFixed(2), +bv.toFixed(2));
}

mkdirSync(new URL("../public/sky/", import.meta.url), { recursive: true });
writeFileSync(out, JSON.stringify(stars));
console.log(`${stars.length / 4} stars written to ${out}`);
