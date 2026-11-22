// The day/night layer: freezes the browser's clock at a few times of day and saves
// screenshots of the globe and the flat map, so the night side can be checked
// without waiting for it. Pass a folder as the first argument to save elsewhere.
import { collectErrors, launch, log, openMap, outDir, waitForSwitch } from "./common.mjs";

const OUT = outDir("daynight");
const browser = await launch();

// UTC times: Europe at noon, at dusk, at midnight, and a June evening (light northern night).
const TIMES = {
  "1-noon": "2026-03-20T11:00:00Z",
  "2-dusk": "2026-03-20T17:30:00Z",
  "3-midnight": "2026-03-20T23:00:00Z",
  "4-june-evening": "2026-06-21T20:00:00Z",
};

for (const [name, time] of Object.entries(TIMES)) {
  const page = await (
    await browser.newContext({ viewport: { width: 1280, height: 800 } })
  ).newPage();
  const errors = collectErrors(page);
  // Shifts the page's clock to `time`, still ticking. (Playwright's page.clock
  // freezes the animation timers too, so the view switch would never finish.)
  await page.addInitScript((start) => {
    const RealDate = Date;
    const offset = start - RealDate.now();
    window.Date = class extends RealDate {
      constructor(...args) {
        super(...(args.length ? args : [RealDate.now() + offset]));
      }
      static now() {
        return RealDate.now() + offset;
      }
    };
  }, Date.parse(time));
  await openMap(page, 4000);
  await page.screenshot({ path: `${OUT}/${name}-globe.png` });

  await page.evaluate(() => window.__store.getState().toggleView());
  await waitForSwitch(page);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}-flat.png` });
  log(`${name} (${time}): errors`, errors);
  await page.context().close();
}

console.log(`Screenshots in ${OUT}`);
await browser.close();
