export type EventThemeId =
  | "christmas"
  | "valentines"
  | "birthday"
  | "graduation"
  | "newyear2027"
  | "cny";

export interface EventTheme {
  id: EventThemeId;
  name: string;
  eyebrow: string;
  headlineStart: string;
  headlineAccent: string;
  headlineEnd: string;
  description: string;
  statusPill: string;
  sticker: string;
  stripSubtitle: string;
  motif: string;
  isDark: boolean;
  bgCream: string;
  card: string;
  cardBorder: string;
  text: string;
  muted: string;
  primaryGreen: string;
  darkGreen: string;
  darkSoft: string;
  accentRed: string;
  accentGold: string;
  tintBg: string;
  tintText: string;
  flowBg: string;
  stripe: string;
}

export const EVENT_THEMES: Record<EventThemeId, EventTheme> = {
  christmas: {
    id: "christmas",
    name: "Christmas",
    eyebrow: "Season's greetings",
    headlineStart: "Make it a",
    headlineAccent: "merry",
    headlineEnd: "memory.",
    description:
      "Take solo 4-cut strips or send a live link so couples and friends far away appear in the same photo.",
    statusPill: "Holiday booth open",
    sticker: "Merry & bright",
    stripSubtitle: "Christmas photo booth",
    motif: "❄",
    isDark: false,
    bgCream: "#f6f0e5",
    card: "#fffdf8",
    cardBorder: "#e2d8c8",
    text: "#173f31",
    muted: "#5b6b60",
    primaryGreen: "#1d6048",
    darkGreen: "#173f31",
    darkSoft: "#133328",
    accentRed: "#b3212d",
    accentGold: "#f0ca61",
    tintBg: "#f8ecd0",
    tintText: "#5d4407",
    flowBg: "#fbf3ee",
    stripe:
      "repeating-linear-gradient(90deg,#b11f2a 0 46px,#f6f0e5 46px 58px,#1d6048 58px 104px,#f6f0e5 104px 116px)",
  },
  valentines: {
    id: "valentines",
    name: "Valentine's",
    eyebrow: "With love",
    headlineStart: "Keep a",
    headlineAccent: "sweet",
    headlineEnd: "moment.",
    description:
      "Pose together from near or far and keep a blush-toned keepsake strip forever.",
    statusPill: "Love booth open",
    sticker: "XOXO",
    stripSubtitle: "Valentine photo booth",
    motif: "♥",
    isDark: false,
    bgCream: "#fdf2f4",
    card: "#fffafb",
    cardBorder: "#f2d3db",
    text: "#4e1928",
    muted: "#84505f",
    primaryGreen: "#7d2942",
    darkGreen: "#611c32",
    darkSoft: "#4f1628",
    accentRed: "#c23b56",
    accentGold: "#e8a598",
    tintBg: "#fce6ec",
    tintText: "#6d2138",
    flowBg: "#f9ecef",
    stripe:
      "repeating-linear-gradient(90deg,#c23b56 0 42px,#fdf2f4 42px 54px,#f0a6b8 54px 96px,#fdf2f4 96px 108px)",
  },
  birthday: {
    id: "birthday",
    name: "Birthday",
    eyebrow: "Cheers",
    headlineStart: "Light up",
    headlineAccent: "another",
    headlineEnd: "year.",
    description:
      "Champagne gold and starry bokeh made for midnight birthday toasts together.",
    statusPill: "Make a wish",
    sticker: "Cheers!",
    stripSubtitle: "Birthday photo booth",
    motif: "✧",
    isDark: true,
    bgCream: "#161d36",
    card: "#222b4d",
    cardBorder: "#394673",
    text: "#fff8e8",
    muted: "#bcc5e3",
    primaryGreen: "#2b3763",
    darkGreen: "#10162a",
    darkSoft: "#18203c",
    accentRed: "#ff6b6b",
    accentGold: "#f5d37b",
    tintBg: "#2e355c",
    tintText: "#f5d37b",
    flowBg: "#1f2745",
    stripe:
      "repeating-linear-gradient(90deg,#f5d37b 0 40px,#161d36 40px 52px,#ff6b6b 52px 92px,#161d36 92px 104px)",
  },
  graduation: {
    id: "graduation",
    name: "Graduation",
    eyebrow: "Class celebration",
    headlineStart: "Frame the",
    headlineAccent: "proud",
    headlineEnd: "chapter.",
    description:
      "Classic navy & laurel gold strips for classmates, family, and graduation day.",
    statusPill: "Grad booth open",
    sticker: "You did it",
    stripSubtitle: "Graduation photo booth",
    motif: "★",
    isDark: false,
    bgCream: "#f6f4ee",
    card: "#ffffff",
    cardBorder: "#ddd8cb",
    text: "#162d50",
    muted: "#58677d",
    primaryGreen: "#9e7b22",
    darkGreen: "#162d50",
    darkSoft: "#10223d",
    accentRed: "#162d50",
    accentGold: "#d4a940",
    tintBg: "#f5ebd0",
    tintText: "#5a4511",
    flowBg: "#eef1f6",
    stripe:
      "repeating-linear-gradient(90deg,#162d50 0 48px,#f6f4ee 48px 58px,#d4a940 58px 106px,#f6f4ee 106px 116px)",
  },
  newyear2027: {
    id: "newyear2027",
    name: "2027 Aqua Splash",
    eyebrow: "Pantone 2027",
    headlineStart: "Welcome a",
    headlineAccent: "fresh",
    headlineEnd: "2027.",
    description:
      "Breezy blue-green tones paired with warm coral for a bright, calm new year.",
    statusPill: "2027 · Aqua Splash",
    sticker: "Hello 2027",
    stripSubtitle: "2027 Aqua Splash booth",
    motif: "≈",
    isDark: false,
    bgCream: "#eef8f7",
    card: "#ffffff",
    cardBorder: "#cce5e4",
    text: "#12424d",
    muted: "#4d7882",
    primaryGreen: "#134e5e",
    darkGreen: "#134e5e",
    darkSoft: "#0e3b47",
    accentRed: "#2f9da6",
    accentGold: "#f28c74",
    tintBg: "#d8f0ee",
    tintText: "#12424d",
    flowBg: "#f9ede9",
    stripe:
      "repeating-linear-gradient(90deg,#52b2b8 0 42px,#eef8f7 42px 52px,#f28c74 52px 94px,#eef8f7 94px 104px)",
  },
  cny: {
    id: "cny",
    name: "Chinese New Year",
    eyebrow: "Happy New Year",
    headlineStart: "Share a",
    headlineAccent: "lucky",
    headlineEnd: "moment.",
    description:
      "Imperial lacquer red and auspicious gold lanterns for family reunions near or far.",
    statusPill: "CNY 2027 · Live",
    sticker: "Gong Xi Fa Cai",
    stripSubtitle: "CNY 2027 photo booth",
    motif: "福",
    isDark: false,
    bgCream: "#fdf5e6",
    card: "#fffbf2",
    cardBorder: "#ecd6ae",
    text: "#5e1116",
    muted: "#87484b",
    primaryGreen: "#d49b27",
    darkGreen: "#8f1218",
    darkSoft: "#710e13",
    accentRed: "#a8181f",
    accentGold: "#e5b94c",
    tintBg: "#faebc5",
    tintText: "#6a4708",
    flowBg: "#f9e7e4",
    stripe:
      "repeating-linear-gradient(90deg,#a8181f 0 42px,#e5b94c 42px 58px,#fdf5e6 58px 70px)",
  },
};

const configured = (process.env.NEXT_PUBLIC_EVENT_THEME ?? "christmas") as EventThemeId;
export const ACTIVE_THEME: EventTheme = EVENT_THEMES[configured] ?? EVENT_THEMES.christmas;
