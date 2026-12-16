"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { SignatureField } from "@/components/signature-field";
import { signSheet } from "../../actions";

/** Signing one line of the scoresheet: the drawn signature is saved with the role. */
export function SignaturePad({ sheetId, role, label }: { sheetId: string; role: string; label: string }) {
  const [empty, setEmpty] = useState(true);
  return (
    <ActionForm action={signSheet} className="space-y-2">
      <input type="hidden" name="sheet_id" value={sheetId} />
      <input type="hidden" name="role" value={role} />
      <SignatureField label={label} onChange={setEmpty} />
      <SubmitButton disabled={empty}>Salvează semnătura</SubmitButton>
    </ActionForm>
  );
}
