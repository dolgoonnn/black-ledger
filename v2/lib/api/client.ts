"use client";

import type { Action, ApiError, LotView, Slot, VerifyResult } from "../domain/types";

export class ApiFailure extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function isApiError(x: unknown): x is ApiError {
  return typeof x === "object" && x !== null && "error" in x;
}

async function call<T>(url: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ApiFailure("NETWORK", "Сервертэй холбогдож чадсангүй.");
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    if (isApiError(body)) throw new ApiFailure(body.error.code, body.error.message);
    throw new ApiFailure("HTTP", `Алдаа (${res.status})`);
  }
  return body as T;
}

export const api = {
  upload(lotId: string, slot: Slot, form: FormData) {
    return call<LotView>(`/api/lots/${encodeURIComponent(lotId)}/documents/${slot}`, { method: "PUT", body: form });
  },
  remove(lotId: string, slot: Slot) {
    return call<LotView>(`/api/lots/${encodeURIComponent(lotId)}/documents/${slot}`, { method: "DELETE" });
  },
  decide(lotId: string, action: Action, reason: string, note?: string) {
    return call<LotView>(`/api/lots/${encodeURIComponent(lotId)}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reason, note }),
    });
  },
  verifyFile(file: File) {
    const form = new FormData();
    form.set("file", file);
    return call<VerifyResult>("/api/verify", { method: "POST", body: form });
  },
  verifyHash(hash: string) {
    return call<VerifyResult>("/api/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hash }) });
  },
  reset() {
    return call<{ ok: true }>("/api/demo/reset", { method: "POST" });
  },
};
