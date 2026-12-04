/**
 * Nudge design tokens: the single source of truth for colour, type, spacing, radii and
 * shadows. Components read from here; screens should too. Light mode only for the MVP.
 *
 * Style: bold and flat. A warm off-white page, plain white cards, near-black ink for text and
 * the main button, and electric blue as the stage for big moments (headers, full-colour
 * screens). Robot drawings sit on bold colour shapes.
 *
 * Rules that the tokens encode:
 * - Step colours tell you WHERE you are. They are never used on buttons or as status.
 * - Ink ("navy" key, kept for compatibility) means "do this / selected". Secondary buttons
 *   are white with an ink edge.
 * - Blue is the stage colour, never a button. Reflect shares it: finishing is a big moment.
 * - Yellow is Guess's step colour. Safety is yellow only with the hand icon and an ink edge.
 * - Grey (sand) means "the app had a problem". Nothing you can tap is grey.
 * - The press shadow is only for things you can tap.
 */

export const palette = {
  navy: "#111827", // ink: all text, primary buttons, selected state
  navyPress: "#000000",
  navyMuted: "#4B5563", // secondary text
  cream: "#F8F7F3", // page background (warm off-white)
  paper: "#FFFFFF", // cards
  sand: "#98A2B3", // app problems only (never on things you can tap)
  sandPress: "#5D6676",
  edge: "#6B7280", // 3:1 edge for fields, tiles, checkboxes (WCAG 1.4.11)
  white: "#FFFFFF",
  sky: "#FFFFFF", // secondary buttons (with an ink edge)
  skyPress: "#6B7280", // press edge for white tappables (4.8:1 on white, WCAG 1.4.11)
  blue: "#2142E6", // the stage: headers and full-colour screens. White text on it (7:1)
  bluePress: "#1530B0",
  sunny: "#F8C93C", // safety (with the hand icon) and celebrations. Ink on it, never white
  sunnyPale: "#FFF3CF",
} as const;

export type StepId =
  | "observe"
  | "ask"
  | "hypothesize"
  | "investigate"
  | "reflect";

export type Step = {
  id: StepId;
  num: 1 | 2 | 3 | 4 | 5;
  label: string;
  /** One-word name for spots where the step sits inside a sentence or under a small
   *  circle ("You're on: Guess", "Still exploring · Learn"). Use `label` everywhere else. */
  short: string;
  /** The child's sentence starter */
  prompt: string;
  /** Fill colour (circles, chips, progress) */
  bg: string;
  /** Text or icon colour ON `bg` */
  fg: string;
  /** Step-coloured text on cream/paper (passes 4.5:1) */
  text: string;
  /** Pale background for the step's own surfaces (e.g. the Guess card) */
  pale: string;
  /** Darker edge for raised things in this colour */
  press: string;
  /** Chip colours when `bg` is too bright for small text (Investigate) */
  chipBg?: string;
  chipFg?: string;
};

export const steps: readonly Step[] = [
  {
    id: "observe",
    num: 1,
    label: "Look closely",
    short: "Look",
    prompt: "I noticed",
    bg: "#3C9A57",
    fg: "#111827",
    text: "#1D6B37",
    pale: "#DDF0E3",
    press: "#2A7040",
  },
  {
    id: "ask",
    num: 2,
    label: "Wonder",
    short: "Wonder",
    prompt: "I wonder",
    bg: "#F4A6C6",
    fg: "#111827",
    text: "#A3245C",
    pale: "#FCE4EF",
    press: "#D9779F",
  },
  {
    id: "hypothesize",
    num: 3,
    label: "Make a guess",
    short: "Guess",
    prompt: "I think",
    bg: "#F8C93C",
    fg: "#111827",
    text: "#7A5600",
    pale: "#FEF3CF",
    press: "#C99A1A",
  },
  {
    id: "investigate",
    num: 4,
    label: "Try it out",
    short: "Try it",
    prompt: "I tried",
    bg: "#F2552C",
    fg: "#111827",
    text: "#B0340F",
    pale: "#FDE0D7",
    press: "#C03B17",
  },
  {
    id: "reflect",
    num: 5,
    label: "What I learned",
    short: "Learn",
    prompt: "I learned",
    bg: "#2142E6",
    fg: "#FFFFFF",
    text: "#2142E6",
    pale: "#E0E6FC",
    press: "#1530B0",
  },
] as const;

export function step(id: StepId): Step {
  return steps.find((s) => s.id === id) ?? steps[0];
}

/** Chip colours for a step: Investigate uses its tint because white on bright orange
 *  only passes as 19px+ bold text. */
export function stepChip(s: Step) {
  return {
    bg: s.chipBg ?? s.bg,
    fg: s.chipFg ?? s.fg,
    border: s.chipBg ? s.bg : undefined,
  };
}

/** Status never reuses a step colour. Success = navy "Got it"; info = Nudge talking. */
export const status = {
  problem: {
    bg: palette.sand,
    edge: palette.edge,
    iconBg: palette.paper,
    text: palette.navy,
  }, // the app hiccuped
  safety: {
    bg: palette.sunny,
    edge: palette.navy,
    body: palette.paper,
    text: palette.navy,
  }, // stop and listen
} as const;

/** Nudge's chat bubble is always pale blue. */
export const nudgeBubble = "#E0E6FC"; // pale stage blue
export const childBubble = palette.navy;
/** Behind Nudge's face on Home: a stronger blue than the bubble, so the tile reads as a shape. */
export const nudgeTile = "#A9B9F7";

/**
 * Tiles for saved discoveries that have no photo (Home and the grown-ups
 * dashboard). Bright step colours in turn, so a row of them looks like a
 * sticker sheet. Here they mean "one of your finds", not a step.
 */
const DISCOVERY_COLOURS = ["#F4A6C6", "#F8C93C", "#3C9A57", "#F2552C"] as const;
export function discoveryColour(index: number): string {
  return DISCOVERY_COLOURS[index % DISCOVERY_COLOURS.length];
}

/** Figtree via @expo-google-fonts/figtree (see fonts.ts). */
export const fontFamily = {
  500: "Figtree_500Medium",
  700: "Figtree_700Bold",
  800: "Figtree_800ExtraBold",
  900: "Figtree_900Black",
} as const;

/**
 * Type scale for 6–8 year olds. Reading text is 19px. No italics, no all-caps.
 * Display is for one line per screen.
 */
export const type = {
  display: { fontFamily: fontFamily[900], fontSize: 40, lineHeight: 44 },
  heading: { fontFamily: fontFamily[800], fontSize: 28, lineHeight: 34 },
  title: { fontFamily: fontFamily[800], fontSize: 21, lineHeight: 27 },
  reading: { fontFamily: fontFamily[500], fontSize: 19, lineHeight: 29 },
  button: { fontFamily: fontFamily[800], fontSize: 19, lineHeight: 24 },
  chip: { fontFamily: fontFamily[700], fontSize: 18, lineHeight: 23 },
  body: { fontFamily: fontFamily[500], fontSize: 17, lineHeight: 24 },
  label: { fontFamily: fontFamily[700], fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fontFamily[500], fontSize: 14, lineHeight: 19 },
} as const;

export type TypeVariant = keyof typeof type;

/** 4px base unit. */
export const space = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
  20: 80,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 28,
  pill: 999,
} as const;

/** Touch targets: 80 large, 60 medium; everything gets a 76px hit area (hitSlop). */
export const size = { large: 80, medium: 60, minHit: 76 } as const;

/** hitSlop that grows a control of `h` points tall to at least 76. */
export function hitSlopFor(h: number) {
  const pad = Math.max(0, Math.ceil((size.minHit - h) / 2));
  return { top: pad, bottom: pad, left: pad, right: pad };
}

/**
 * Shadows (React Native `boxShadow`, new architecture).
 * `press` is ONLY for tappable things: a raised look always means "tap me".
 */
export const shadow = {
  press: (color: string, y = 5) => `0px ${y}px 0px ${color}`,
  card: "0px 4px 20px rgba(17, 24, 39, 0.10)",
  floating: "0px 12px 40px rgba(17, 24, 39, 0.18)",
  modal: "0px 24px 60px rgba(17, 24, 39, 0.35)",
  sticker: "0px 2px 6px rgba(17, 24, 39, 0.18)",
} as const;

/** One focus ring everywhere: 3px navy, 3px gap. */
export const focusRing = {
  outlineWidth: 3,
  outlineColor: palette.navy,
  outlineOffset: 3,
  outlineStyle: "solid",
} as const;

/** Thin border used on cream cards. */
export const hairline = "rgba(17, 24, 39, 0.10)";
