"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { SignatureField } from "@/components/signature-field";
import { signGameRoster } from "../../../../roster-actions";

/** The coach signs the list: after this the list is locked for the coaches. */
export function RosterSignForm({ gameId, teamId }: { gameId: string; teamId: string }) {
  const [empty, setEmpty] = useState(true);
  return (
    <ActionForm action={signGameRoster} className="space-y-2">
      <input type="hidden" name="game_id" value={gameId} />
      <input type="hidden" name="team_id" value={teamId} />
      <SignatureField label="Semnătura antrenorului" onChange={setEmpty} />
      <SubmitButton disabled={empty}>Semnează și confirmă lista</SubmitButton>
    </ActionForm>
  );
}
