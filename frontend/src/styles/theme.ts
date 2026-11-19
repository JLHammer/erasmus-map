export const theme = {
  colors: {
    background: "#0C111E",
    text: "#FFFFFF",
    pin: "#F2A541",
    pinExpanded: "#E4572E",
    pinOutline: "#FFFFFF",
    /** Map lines (GeoLines). Their opacity is set per layer in MapScene. */
    coastline: "#CFE3F5",
    border: "#FFFFFF",
    /** See-through surface for buttons and panels over the map. */
    glass: "#FFFFFF1A",
    glassBorder: "#FFFFFF40",
    /** Colours for the incision debug overlay (scene/debug/IncisionDebug.tsx). */
    debug: {
      incision: "#FF00FF",
      imageEdge: "#00FFFF",
      framePole: "#FFFF00",
      unfoldPoint: "#00FF00",
    },
  },
  fonts: {
    body: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  },
} as const;

export type Theme = typeof theme;
export type ThemeColor = keyof Theme["colors"];
