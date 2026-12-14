/** Signature slots of the scoresheet, in the order they appear on the sheet. */
export const SIGN_ROLES = [
  "coach_home",
  "coach_away",
  "scorer",
  "assistant_scorer",
  "timekeeper",
  "shot_clock",
  "referee_1",
  "referee_2",
  "referee_3",
  "doctor",
] as const;
export type SignRole = (typeof SIGN_ROLES)[number];

export const SIGN_ROLE_LABEL: Record<SignRole, string> = {
  coach_home: "Antrenor echipa A",
  coach_away: "Antrenor echipa B",
  scorer: "Scorer",
  assistant_scorer: "Asistent scorer",
  timekeeper: "Cronometror",
  shot_clock: 'Operator 24"',
  referee_1: "Crew chief",
  referee_2: "Umpire 1",
  referee_3: "Umpire 2",
  doctor: "Medic",
};

export type SheetSignature = { role: string; name: string; image: string; signed_at: string; user_id: string | null };
