"use client";

import { useEffect, useRef, useState } from "react";
import type { LotStatus } from "@/lib/domain/types";

/** Plays a red wash over the page at the moment a lot turns into a mismatch while the officer is watching. */
export function StopWash({ status }: { status: LotStatus }) {
  const prev = useRef<LotStatus>(status);
  const [n, setN] = useState(0);

  useEffect(() => {
    if (prev.current !== "mismatch" && status === "mismatch") setN((x) => x + 1);
    prev.current = status;
  }, [status]);

  if (n === 0) return null;
  return <div key={n} aria-hidden className="bl-stop-wash pointer-events-none fixed inset-0 z-50 bg-red-600/25" />;
}
