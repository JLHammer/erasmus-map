/**
 * A raycast that never hits: set as a mesh's `raycast`, it makes the mesh invisible to
 * taps, so the pins and the map underneath handle them (the sky, the names on the map,
 * a marker's drawn picture).
 */
export function noRaycast() {}
