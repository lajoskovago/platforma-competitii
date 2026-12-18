"use client";

import { useState, useTransition } from "react";
import { buttonClass } from "@/components/ui";
import { deleteExam } from "../../actions";

export function DeleteExamButton({ examId }: { examId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        className={buttonClass("danger")}
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Ștergeți examenul? Se șterg și toate rezultatele lui.")) return;
          start(async () => {
            const res = await deleteExam(examId);
            if (res?.error) setError(res.error);
          });
        }}
      >
        Șterge examenul
      </button>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
