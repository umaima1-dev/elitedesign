"use client";

import { useState, useTransition } from "react";
import { resetPassword, setActive } from "../actions";

export default function RowActions({ id, active }: { id: string; active: boolean }) {
  const [pw, setPw] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="row">
      <button
        className="btn btn-ghost btn-sm"
        disabled={pending}
        onClick={() => {
          if (confirm("Generate a new password for this student?")) start(async () => setPw(await resetPassword(id)));
        }}
      >
        Reset password
      </button>
      <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => start(() => setActive(id, !active))}>
        {active ? "Disable" : "Enable"}
      </button>
      {pw && <code className="mono">{pw}</code>}
    </div>
  );
}
