"use client";

import { Check, Copy as CopyIcon } from "lucide-react";
import { useState } from "react";

export function Copy({ value, label = "Хуулах" }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked: nothing to do */
        }
      }}
      className="inline-flex size-6 items-center justify-center rounded text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800"
    >
      {done ? <Check className="size-3.5" /> : <CopyIcon className="size-3.5" />}
    </button>
  );
}
