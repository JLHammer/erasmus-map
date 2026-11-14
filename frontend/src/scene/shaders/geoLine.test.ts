import { LineMaterial } from "three-stdlib";
import { describe, expect, it } from "vitest";

import { makeGeoLineMaterial } from "./geoLine";

// Runs against the LineMaterial drei actually uses, so an update that changes its
// shader text fails here instead of on the screen.
describe("makeGeoLineMaterial", () => {
  it("makes the line shader read (lat, lng, height) points", () => {
    const material = new LineMaterial();
    makeGeoLineMaterial(material);
    expect(material.vertexShader).toContain("vec4( geoLinePoint( instanceStart ), 1.0 )");
    expect(material.vertexShader).toContain("vec4( geoLinePoint( instanceEnd ), 1.0 )");
    expect(material.vertexShader.indexOf("vec3 geoLinePoint")).toBeLessThan(
      material.vertexShader.indexOf("void main()"),
    );
  });

  it("patches once and returns the same morph uniform when called again", () => {
    const material = new LineMaterial();
    const first = makeGeoLineMaterial(material);
    const shader = material.vertexShader;
    expect(makeGeoLineMaterial(material)).toBe(first);
    expect(material.vertexShader).toBe(shader);
  });
});
