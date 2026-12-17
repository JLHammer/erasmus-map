import { describe, expect, it } from "vitest";

import { HOUR_ROW_STEP_DEG, hourRowLatitude, hourRowY, latitudeAt, type Project } from "./hourRow";
import { HOUR_DEG } from "./sunTime";

/** A flat map 10 px a degree, the equator at y = 1000 and north up. */
const flat: Project = ({ lat, lng }) => ({ point: { x: lng * 10, y: 1000 - lat * 10 } });
/** The same, but the meridians closing in towards the poles as on a globe seen from above. */
const closing: Project = ({ lat, lng }) => ({
  point: { x: lng * 10 * Math.cos((lat * Math.PI) / 180), y: 1000 - lat * 10 },
});

describe("hourRowY", () => {
  it("goes from a little under the middle on the globe to near the bottom on the flat map", () => {
    expect(hourRowY(0, 1000)).toBe(550);
    expect(hourRowY(1, 1000)).toBe(904);
  });
});

describe("latitudeAt", () => {
  it("finds where the meridian crosses a height, between the steps", () => {
    expect(latitudeAt(flat, 0, 1000)).toBeCloseTo(0);
    expect(latitudeAt(flat, 0, 555)).toBeCloseTo(44.5);
  });

  it("is null where the meridian doesn't get there", () => {
    expect(latitudeAt(flat, 0, -500)).toBeNull();
    // Over the horizon all the way.
    expect(latitudeAt(() => null, 0, 500)).toBeNull();
  });
});

describe("hourRowLatitude", () => {
  // Far enough in that the 56 px floor counts, not the share of the widest.
  const zoomedIn = 0.001;

  it("keeps the row where the meridian crosses it when the hours have room", () => {
    // 15° of longitude is 150 px everywhere on the flat map.
    expect(hourRowLatitude(flat, { lat: 40, lng: 0 }, 400, zoomedIn)).toBeCloseTo(60);
  });

  it("moves the row towards the equator until neighbouring hours are 56 px apart", () => {
    const lat = hourRowLatitude(closing, { lat: 80, lng: 0 }, 150, zoomedIn);
    const spacing = (at: number) => HOUR_DEG * 10 * Math.cos((at * Math.PI) / 180);
    expect(spacing(lat)).toBeGreaterThanOrEqual(56);
    expect(spacing(lat + HOUR_ROW_STEP_DEG)).toBeLessThan(56);
  });

  describe("looking down on a pole, where the row's height is never crossed", () => {
    const southOnly =
      (project: Project): Project =>
      (at) =>
        at.lat < 0 ? project(at) : null;
    const neverCrossed = -5000;

    it("starts at the pole the camera is over, and stays where the hours have room", () => {
      expect(hourRowLatitude(southOnly(flat), { lat: -60, lng: 0 }, neverCrossed, zoomedIn)).toBe(
        -89,
      );
    });

    it("moves away from the pole until the hours have room", () => {
      const lat = hourRowLatitude(southOnly(closing), { lat: -60, lng: 0 }, neverCrossed, zoomedIn);
      const spacing = (at: number) => HOUR_DEG * 10 * Math.cos((at * Math.PI) / 180);
      expect(spacing(lat)).toBeGreaterThanOrEqual(56);
      expect(spacing(lat - HOUR_ROW_STEP_DEG)).toBeLessThan(56);
    });
  });
});
