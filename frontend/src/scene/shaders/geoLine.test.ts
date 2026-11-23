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

  it("hides the segment across the antimeridian once the globe unfolds", () => {
    const material = new LineMaterial();
    makeGeoLineMaterial(material);
    expect(material.vertexShader).toContain(
      "if ( uMorph > 0.0 && geoCrossesAntimeridian( instanceStart, instanceEnd ) )",
    );
  });

  it("patches once and returns the same uniforms when called again", () => {
    const material = new LineMaterial();
    const first = makeGeoLineMaterial(material);
    const shader = material.vertexShader;
    const again = makeGeoLineMaterial(material);
    expect(again.uMorph).toBe(first.uMorph);
    expect(again.uCentralMeridian).toBe(first.uCentralMeridian);
    expect(again.uOriginLat).toBe(first.uOriginLat);
    expect(material.vertexShader).toBe(shader);
  });
});
