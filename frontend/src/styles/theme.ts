export const theme = {
  colors: {
    /** Also set inline in index.html to prevent a white flash on load; keep in sync. */
    background: "#0C111E",
    text: "#FFFFFF",
    /** Secondary text, e.g. the facts under a title. */
    textMuted: "#FFFFFFB3",
    /** Something that can't be used right now, e.g. the dock's spin switch with reduced motion. */
    disabled: "#FFFFFF66",
    pin: "#F2A541",
    pinExpanded: "#E4572E",
    pinOutline: "#FFFFFF",
    /** Soft ring around the expanded pin's head. */
    pinHalo: "#FFFFFF59",
    /** The count badge on a pin with several activities. */
    badge: "#D62839",
    badgeText: "#FFFFFF",
    /** A cluster of nearby places. Blue, to tell it apart from the orange pins and the red badges. */
    cluster: "#2B59C3",
    clusterText: "#FFFFFF",
    /** Map lines (GeoLines). Their opacity is set per layer in MapScene. */
    coastline: "#CFE3F5",
    border: "#FFFFFF",
    /** The latitude and longitude lines (Graticule). Their opacity is a setting. */
    graticule: "#CFE3F5",
    /** Country names on the map (Labels). Softer than the city names, which belong to the pins. */
    countryLabel: "#FFFFFFBF",
    /** The dark outline around names on the map, so they read over any part of it. */
    labelHalo: "#0C111EB3",
    /** See-through surface for buttons and panels over the map. */
    glass: "#FFFFFF1A",
    glassBorder: "#FFFFFF40",
    /**
     * Glass over the background, as one solid colour: for something that must look like
     * glass but hide what's behind it (a dock tile standing up past the dock's edge).
     */
    glassSolid: "#242935",
    /** Background for panels with a lot of text (the info box): darker than glass, so it reads over a bright map. */
    panel: "#0C111EE6",
    /** Drop shadow under panels, lifting them off the map. */
    shadow: "#00000073",
    /** Dark backing for small text on top of a photo, e.g. the photo credit. */
    scrim: "#0000008C",
    /** Colours for the map seams debug overlay (scene/debug/MapSeams.tsx). */
    debug: {
      cut: "#FF00FF",
      centralMeridian: "#00FF00",
      imageEdge: "#00FFFF",
      primeMeridian: "#FF8000",
      framePole: "#FFFF00",
      /** Like the central meridian, which it's on. */
      projectionCenter: "#00FF00",
    },
  },
  fonts: {
    body: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  },
} as const;

export type Theme = typeof theme;
export type ThemeColor = keyof Theme["colors"];
