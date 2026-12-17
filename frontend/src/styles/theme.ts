/*
 * theme.ts: the screen's design tokens, in one place: every colour, and the sizes that
 * set its look (text, icons, corners, blur, the buttons below).
 *
 * Where things sit is not here: margins, gaps and the docks' and panels' geometry are in
 * lib/overlay/placement.ts, as the layout code works them out. Padding and spacing that
 * only one component uses stay in its own styles.
 *
 * styled-components read it as `theme` (styled.d.ts); the scene, the shaders and the
 * canvas textures import it directly. Sizes are plain numbers in CSS pixels (hence the
 * Px in their names), so the CSS and the canvas code can share them.
 */

export const theme = {
  colors: {
    // ── Interface: text, glass and panels over the map ──────────────────────────────

    /** Also set inline in index.html to prevent a white flash on load; keep in sync. */
    background: "#0C111E",
    text: "#FFFFFF",
    /** Secondary text, e.g. the facts under a title. */
    textMuted: "#FFFFFFB3",
    /** Something that can't be used right now, e.g. a zoom button at its limit, or the calendar's days outside the month. */
    disabled: "#FFFFFF66",
    /** See-through surface for buttons and panels over the map. */
    glass: "#FFFFFF1A",
    glassBorder: "#FFFFFF40",
    /**
     * Glass over the background, as one solid colour: for something that must look like
     * glass but hide what's behind it (a dock tile standing up past the dock's edge).
     */
    glassSolid: "#242935",
    /**
     * Dark glass, for a control that must read over any part of the map, bright clouds
     * and ice included (the zoom buttons, the round panel buttons and the two corner
     * toggles): the white icons keep their contrast on it.
     */
    glassDark: "#0C111ECC",
    /**
     * The edge of a control on dark glass. Over space and the sea the fill nearly matches
     * what's behind it, so this edge shows the button's shape: at least 3:1 against both.
     */
    controlBorder: "#FFFFFF66",
    /**
     * The tight dark rim round a bare white icon over the map (the folded dock icons),
     * so its lines keep their contrast over bright clouds, ice and desert without a disc.
     */
    iconRim: "#0C111E",
    /**
     * Background for panels with a lot of text (the activity panel): darker than glass,
     * so it reads over a bright map.
     */
    panel: "#0C111EE6",
    /** Drop shadow under panels, lifting them off the map. */
    shadow: "#00000073",
    /** Dark backing for small text on top of a photo, e.g. the photo credit. */
    scrim: "#0000008C",
    /**
     * The scale bar's ruler (ui/ScaleBar.tsx): its outline and its filled blocks, every
     * other block left hollow, as on an atlas's scale.
     */
    scaleBar: "#FFFFFF",

    // ── Markers: pins and clusters on the map ───────────────────────────────────────

    pin: "#F2A541",
    pinExpanded: "#E4572E",
    pinOutline: "#FFFFFF",
    /** Soft ring around the expanded pin's head. */
    pinHalo: "#FFFFFF59",
    /** The count badge on a pin with several activities. */
    badge: "#D62839",
    badgeText: "#FFFFFF",
    /**
     * A cluster of nearby places. Blue, to tell it apart from the orange pins and the red
     * badges.
     */
    cluster: "#2B59C3",
    clusterText: "#FFFFFF",

    // ── Map: lines and names drawn on the globe ─────────────────────────────────────

    /** Map lines (GeoLines). Their opacity is set per layer in MapScene. */
    coastline: "#CFE3F5",
    border: "#FFFFFF",
    /** The latitude and longitude lines (Graticule). Their opacity is a setting. */
    graticule: "#CFE3F5",
    /**
     * The sun-time lines and their hours (SunTime, Labels): a pale sun yellow, apart from
     * the graticule's blue. Their opacity is set in SunTime.
     */
    sunTime: "#FFE6A6",
    /**
     * The climate zones' hues (lib/map/heatmap.ts), each from its warm side (towards the sun)
     * to its cold side: red to orange in the tropics, golden to pale yellow-green in the
     * temperate belts, ice blue to pale blue in the polar regions. Only their hue and
     * saturation show: the map keeps its brightness.
     */
    heatmap: {
      tropics: { warm: "#E8402A", cold: "#F28A2E" },
      temperate: { warm: "#F5C842", cold: "#C9DC6A" },
      polar: { warm: "#6FB4F0", cold: "#A8D4FF" },
    },
    /**
     * The climate zones' names (Labels): pale tints of their zone's hue, so each name
     * reads as belonging to its zone and not as a country's.
     */
    heatZoneLabel: {
      tropics: "#FFCDB0",
      temperate: "#FFEBA6",
      arctic: "#CDE7FF",
      antarctic: "#CDE7FF",
    },
    /** The faint tropics and polar circles drawn while the climate zones are on (Graticule). */
    heatZoneLine: "#FFFFFF",
    /** Country names on the map (Labels). Softer than the city names, which belong to the pins. */
    countryLabel: "#FFFFFFBF",
    /** The dark outline around names on the map, so they read over any part of it. */
    labelHalo: "#0C111EB3",

    // ── Sky: the sun, the atmosphere and the stars behind the globe ─────────────────

    /** The sun's disc, and the warm glow around it (shaders/sun.ts). */
    sun: "#FFFDF5",
    sunGlow: "#FFD9A0",
    /**
     * The atmosphere's glow where the sun is high, and at sunset and sunrise
     * (shaders/atmosphere.ts).
     */
    dayGlow: "#8FB8EA",
    duskGlow: "#E0A383",
    /**
     * Star colours by B−V colour index (lib/sky/stars.ts): hot blue-white, sun-like white,
     * cool orange. Toned down towards white before they're drawn.
     */
    starHot: "#AFC6FF",
    starMid: "#FFFFFF",
    starCool: "#FFC48A",

    // ── Debug: the debug overlays (scene/debug/) ────────────────────────────────────

    debug: {
      // The map seams (MapSeams.tsx).
      cut: "#FF00FF",
      centralMeridian: "#00FF00",
      imageEdge: "#00FFFF",
      primeMeridian: "#FF8000",
      framePole: "#FFFF00",
      /** Like the central meridian, which it's on. */
      projectionCenter: "#00FF00",
      /** The tap targets (TapTargets.tsx). */
      tapTarget: "#00BFFF",
      // The name boxes (NameBoxes.tsx).
      namePlaced: "#00FF00",
      nameLeftOut: "#FF3030",
      nameUi: "#FFB000",
      nameMarker: "#FFFFFF",
    },
  },

  fonts: {
    body: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  },

  // ── Text sizes in the interface ───────────────────────────────────────────────────

  fontSizePx: {
    /** Tiny upper-case tags: the "upcoming" mark on an activity chip. */
    badge: 11,
    /** Photo credits, and the small upper-case group names in the chips and debug panel. */
    caption: 12,
    /** Secondary text (dates, a chip's facts), section headings and the activity's tag. */
    small: 13,
    /** The activity panel's eyebrow, a news excerpt and the debug panel's pills. */
    detail: 14,
    /** The usual text size: panel text, settings, dock names and the corner toggles. */
    body: 15,
    /** A news item's title in the list, and the debug panel's title. */
    subheading: 16,
    /** Headings inside a panel's text. */
    heading: 18,
    /** A panel's title. */
    title: 24,
    /** The clock's time at the top centre (ui/SkyCalendar.tsx): to read from a few steps away. */
    clock: 24,
  },
  fontWeight: {
    semibold: 600,
    bold: 700,
  },
  lineHeight: {
    /** Headings. */
    tight: 1.2,
    /** Titles and short lines in lists and chips. */
    snug: 1.3,
    /** Short texts under a title. */
    relaxed: 1.4,
    /** Running text. */
    body: 1.5,
  },
  /** Upper-case headings and tags, which read better a little spaced out. */
  upperCaseLetterSpacing: "0.04em",

  // ── Icons (lucide-react's `size`) ──────────────────────────────────────────────────

  // One key per use, so each can change alone; several happen to share a size.
  iconPx: {
    /** The credits' icons, before each heading. */
    credit: 28,
    /** The zoom pill's − and +, its biggest: zooming is the map's main control. */
    zoomButton: 28,
    /** A dock icon. */
    dock: 26,
    /** The round panel buttons in the corners (ui/PanelButton.tsx). */
    panelButton: 24,
    /** The zoom pill's reset and spin buttons. */
    pillButton: 24,
    /** The mark before a panel's title: the accessibility panel's. */
    panelTitle: 24,
    /** The 2D/3D toggle's map and globe. */
    viewToggle: 22,
    /** The sky calendar's button. */
    calendarButton: 22,
    /** A panel's back chevron, and the settings' chevron to the advanced settings. */
    chevron: 22,
    /** A panel's close cross. */
    closeCross: 20,
    /** The map's status icons (ui/MapStatus.tsx). */
    status: 20,
    /** The sky calendar's month arrows. */
    monthArrow: 20,
    /** The scale bar's flip and reset buttons. */
    scaleBarButton: 20,
    /** An icon beside a word in a text button: the calendar's back-to-now. */
    inline: 18,
    /** The grip at the scale bar's start that shows it can be dragged. */
    scaleBarGrip: 18,
  },
  /** The heavier line of a panel's close cross and chevrons, used with `absoluteStrokeWidth`. */
  iconBoldStrokePx: 2.5,

  // ── Text sizes on the map (canvas textures: lib/markers/labelTexture.ts, lib/markers/pinMarker.ts) ─

  mapTextPx: {
    /** A city's name beside its pin. */
    city: 13,
    /** Country names, by rank: the biggest countries, the middle ones, the rest. */
    countryLarge: 12,
    countryMedium: 11,
    countrySmall: 10,
    /** The climate zones' names, in italic capitals: a size above the countries'. */
    heatZone: 13,
    /** The count on a pin's badge: one digit, and two or more. */
    badge: 10.5,
    badgeLong: 8.5,
    /** A sun-time line's hour (Labels). */
    sunTimeHour: 12,
    /** A line's name in the map seams debug overlay. */
    debugLine: 14,
  },

  // ── The scale bar (ui/ScaleBar.tsx) ────────────────────────────────────────────────

  scaleBarPx: {
    /**
     * The longest the ruler may be: it takes the longest round length that fits. Shorter
     * on a narrower screen (lib/overlay/placement.ts SCALE_BAR_WIDE_SCREEN_PX), so even at its
     * longest the bar keeps clear of the zoom pill with the news drawer open.
     */
    maxLength: 140,
    maxLengthNarrow: 80,
    /** The ruler's thickness. */
    thickness: 10,
    /** Its flip and reset buttons, filling the bar's height like the zoom pill's. */
    button: 42,
  },

  // ── Shapes ────────────────────────────────────────────────────────────────────────

  radiusPx: {
    /** A news item's thumbnail. */
    thumbnail: 6,
    /** Cards and name tags: a chip in the activity list, a dock icon's name. */
    card: 8,
    /** Panels. */
    panel: 10,
    /** The dock bar. */
    dock: 20,
    /** Fully rounded ends: pills, switches, toggles, badges. A square comes out round. */
    pill: 999,
  },
  /** Corner rounding as a share of the element's size, for things that change size. */
  radiusPercent: {
    /** A circle: round buttons, a switch's knob. */
    round: 50,
    /** A dock icon's rounded square, which grows under the finger. */
    dockIcon: 30,
  },
  /** How much glass blurs what's behind it. */
  blurPx: {
    /** Buttons, the dock, the toggles and the zoom pill. */
    glass: 8,
    /** Panels, which hold text and need a calmer background. */
    panel: 16,
  },
} as const;

export type Theme = typeof theme;
export type ThemeColor = keyof Theme["colors"];
