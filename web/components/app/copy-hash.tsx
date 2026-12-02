"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { shortHash } from "./format";

export function CopyHash({ value, label }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      title={value}
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        });
      }}
      className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground"
    >
      {label && <span className="font-sans">{label}</span>}
      {shortHash(value)}
      {done ? <Check className="size-3" /> : <Copy className="size-3" />}
    </button>
  );
}
