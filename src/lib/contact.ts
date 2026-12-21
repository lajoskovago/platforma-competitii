/** Topics of the public contact form (value stored in contact_messages.topic). */
export const CONTACT_TOPICS = {
  organizer: { label: "Vreau FiveCourt pentru competiția / clubul meu", short: "🏆 Organizator / club" },
  ads: { label: "Publicitate și sponsorizare", short: "📣 Publicitate" },
  press: { label: "Presă", short: "📰 Presă" },
  support: { label: "Problemă cu contul sau aplicația", short: "🛟 Suport" },
  other: { label: "Altceva", short: "✉️ Altceva" },
} as const;
export type ContactTopic = keyof typeof CONTACT_TOPICS;
export const isContactTopic = (v: unknown): v is ContactTopic => typeof v === "string" && v in CONTACT_TOPICS;
