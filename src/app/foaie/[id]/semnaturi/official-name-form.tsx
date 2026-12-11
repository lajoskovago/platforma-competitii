"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { setSheetOfficialName } from "../../actions";

/** Typed name of an official on sheets without nominations; "Eu" fills in the logged-in user's name. */
export function OfficialNameForm({
  sheetId,
  role,
  current,
  myName,
}: {
  sheetId: string;
  role: string;
  current: string;
  myName: string;
}) {
  const [name, setName] = useState(current);
  return (
    <ActionForm action={setSheetOfficialName} className="mt-2 space-y-2">
      <input type="hidden" name="sheet_id" value={sheetId} />
      <input type="hidden" name="role" value={role} />
      <div className="flex items-center gap-2">
        <input
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          placeholder="Nume și prenume"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        {myName && (
          <button
            type="button"
            onClick={() => setName(myName)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700"
          >
            Eu
          </button>
        )}
      </div>
      <SubmitButton
        variant="secondary"
        disabled={name.trim() === current.trim()}
      >
        Salvează
      </SubmitButton>
    </ActionForm>
  );
}
