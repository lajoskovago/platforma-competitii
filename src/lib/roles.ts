import type { Database } from "@/lib/database.types";

export type OrganiserRole = Database["public"]["Enums"]["organiser_role"];

export const ORG_ROLES: OrganiserRole[] = [
  "organiser_admin",
  "competition_manager",
  "nominations_referees",
  "nominations_table",
];

export const ORG_ROLE_LABEL: Record<OrganiserRole, string> = {
  organiser_admin: "Administrator organizator",
  competition_manager: "Manager de competiții",
  nominations_referees: "Nominalizări arbitri",
  nominations_table: "Nominalizări oficiali de masă",
};

/** Short badge text */
export const ORG_ROLE_SHORT: Record<OrganiserRole, string> = {
  organiser_admin: "admin",
  competition_manager: "competiții",
  nominations_referees: "nominalizări arbitri",
  nominations_table: "nominalizări oficiali",
};

export const ORG_ROLE_HELP: Record<OrganiserRole, string> = {
  organiser_admin: "Conduce organizatorul: setări, oameni și roluri în organizator. Numit doar de proprietarul platformei.",
  competition_manager: "Campionate, grupe, program, meciuri, rezultate, știri și nominalizări. Fără conturi și roluri.",
  nominations_referees: "Nominalizează arbitri la meciurile organizatorului și primește alertele pentru ei.",
  nominations_table: "Nominalizează oficiali de masă, opțional doar într-un oraș, și primește alertele pentru ei.",
};
