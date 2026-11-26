// Opens the map, screenshots the globe, switches to 2D (mid-unfold and done), and
// prints console errors and warnings.
import { collectErrors, launch, openMap, outDir, switchSlider, viewToggle } from "./common.mjs";

const OUT = outDir("smoke");
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const logs = collectErrors(page, { warnings: true });
await openMap(page, 8000); // texture, line files and first frames under software GL
await page.screenshot({ path: `${OUT}/1-globe.png` });

await switchSlider(viewToggle(page));
await page.waitForTimeout(1400);
await page.screenshot({ path: `${OUT}/2-switching.png` });
await page.waitForTimeout(5000);
await page.screenshot({ path: `${OUT}/3-flat.png` });

console.log(logs.length ? logs.join("\n") : "no console errors or warnings");
console.log(`Screenshots in ${OUT}`);
await browser.close();
