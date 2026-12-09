/*
 * celestial.ts: the vertex shader the sun and the moon share (their look is in
 * lib/sky/celestial.ts).
 *
 * Each is one square that always faces the camera. Like the stars, only the camera's
 * rotation is applied, and the square is pushed to the back of the depth range so the
 * globe hides it. It's sized on the screen rather than in the scene, so the discs stay
 * round even near the screen's edges.
 */

export const celestialVertexShader = /* glsl */ `
  uniform vec3 uDirection; // towards the sun or moon, in the scene's frame
  uniform float uSize; // half the square's size: the tangent of its angle
  varying vec2 vCorner; // -1 to 1 across the square
  varying vec3 vRight; // the square's axes and the way to the camera, in the scene's frame
  varying vec3 vUp;
  varying vec3 vToCamera;

  void main() {
    vCorner = position.xy * 2.0;
    mat3 viewRotation = mat3(viewMatrix);
    vec3 view = viewRotation * uDirection;
    vec3 right = normalize(cross(view, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, normalize(view));
    // A vector times a rotation is turned the other way: back to the scene's axes.
    vRight = right * viewRotation;
    vUp = up * viewRotation;
    vToCamera = -uDirection;

    gl_Position = projectionMatrix * vec4(view, 1.0);
    gl_Position.xy +=
      vCorner * uSize * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * gl_Position.w;
    gl_Position.z = gl_Position.w * 0.99999; // as far back as possible
  }
`;
