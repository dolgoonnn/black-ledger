import { NextResponse } from "next/server";
import { ERROR_STATUS, isLedgerError } from "../source/types";
import type { ApiError } from "../domain/types";

export function json<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function fail(err: unknown) {
  if (isLedgerError(err)) {
    return json<ApiError>({ error: { code: err.code, message: err.message } }, ERROR_STATUS[err.code]);
  }
  console.error(err);
  const message = err instanceof Error ? err.message : "Unknown error";
  return json<ApiError>({ error: { code: "CHAIN_ERROR", message } }, 502);
}

/** Run a handler and map thrown errors to ApiError responses. */
export async function handle<T>(fn: () => Promise<T>) {
  try {
    return json(await fn());
  } catch (err) {
    return fail(err);
  }
}

export async function readDocument(form: FormData) {
  const file = form.get("document");
  if (!(file instanceof File) || file.size === 0) return undefined;
  return { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
}
