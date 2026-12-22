import { Fira_Sans, Staatliches } from "next/font/google";

/** Fonts of the "Sport" club page style (and the arena screen): tall condensed titles, sturdy body text. */
const staatliches = Staatliches({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--font-staatliches", display: "swap" });
const fira = Fira_Sans({ weight: ["400", "500", "700"], subsets: ["latin", "latin-ext"], variable: "--font-fira", display: "swap" });

/** Put on a wrapper to make `font-sport` (titles) and `font-sport-body` available inside it. */
export const sportFonts = `${staatliches.variable} ${fira.variable}`;
