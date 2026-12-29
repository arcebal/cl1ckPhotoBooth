export type EventThemeId = "christmas" | "valentines" | "birthday" | "graduation";

export interface EventTheme {
  id: EventThemeId;
  eyebrow: string;
  headlineStart: string;
  headlineAccent: string;
  headlineEnd: string;
  description: string;
  statusPill: string;
  sticker: string;
  stripSubtitle: string;
  bgCream: string;
  primaryGreen: string;
  darkGreen: string;
  accentRed: string;
  accentGold: string;
}

export const EVENT_THEMES: Record<EventThemeId, EventTheme> = {
  christmas: {
    id: "christmas",
    eyebrow: "Season's greetings",
    headlineStart: "Make it a",
    headlineAccent: "merry",
    headlineEnd: "memory.",
    description:
      "Gather your favourite people, strike a festive pose, and take home a little holiday magic.",
    statusPill: "Holiday booth open",
    sticker: "Merry & bright",
    stripSubtitle: "Christmas photo booth",
    bgCream: "#f6f0e5",
    primaryGreen: "#1d6048",
    darkGreen: "#173f31",
    accentRed: "#b3212d",
    accentGold: "#f0ca61",
  },
  valentines: {
    id: "valentines",
    eyebrow: "With love",
    headlineStart: "Keep a",
    headlineAccent: "sweet",
    headlineEnd: "moment.",
    description: "Strike a pose together from near or far and save a keepsake strip.",
    statusPill: "Love booth open",
    sticker: "XOXO",
    stripSubtitle: "Valentine photo booth",
    bgCream: "#fdf4f3",
    primaryGreen: "#6b2737",
    darkGreen: "#421620",
    accentRed: "#c23b56",
    accentGold: "#f2c6a0",
  },
  birthday: {
    id: "birthday",
    eyebrow: "Celebrate",
    headlineStart: "Snap a",
    headlineAccent: "golden",
    headlineEnd: "wish.",
    description: "Capture the laughs, the candles, and everyone who made the day special.",
    statusPill: "Party booth open",
    sticker: "Make a wish",
    stripSubtitle: "Birthday photo booth",
    bgCream: "#fbf6eb",
    primaryGreen: "#1f4e5f",
    darkGreen: "#14333e",
    accentRed: "#d1495b",
    accentGold: "#f4c95d",
  },
  graduation: {
    id: "graduation",
    eyebrow: "Class celebration",
    headlineStart: "Frame the",
    headlineAccent: "proud",
    headlineEnd: "chapter.",
    description: "Celebrate the milestone together with friends and family anywhere.",
    statusPill: "Grad booth open",
    sticker: "You did it",
    stripSubtitle: "Graduation photo booth",
    bgCream: "#f5f4ef",
    primaryGreen: "#1e3a5f",
    darkGreen: "#12243b",
    accentRed: "#a63a50",
    accentGold: "#e0b84c",
  },
};

// Change this single line (or set NEXT_PUBLIC_EVENT_THEME) to switch the site event theme.
const configured = (process.env.NEXT_PUBLIC_EVENT_THEME ?? "christmas") as EventThemeId;
export const ACTIVE_THEME: EventTheme = EVENT_THEMES[configured] ?? EVENT_THEMES.christmas;
