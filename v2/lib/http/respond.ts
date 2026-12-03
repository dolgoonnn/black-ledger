import { NextResponse } from "next/server";
import type { ApiError } from "../domain/types";
import { AppError, ERROR_STATUS, isAppError } from "../service";

export function json<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function fail(err: unknown) {
  if (isAppError(err)) {
    return json<ApiError>({ error: { code: err.code, message: err.message } }, ERROR_STATUS[err.code]);
  }
  console.error(err);
  return json<ApiError>({ error: { code: "INTERNAL", message: "Системийн алдаа. Дахин оролдоно уу." } }, 500);
}

/** Run a handler and map thrown errors to ApiError responses. */
export async function handle<T>(fn: () => T | Promise<T>) {
  try {
    return json(await fn());
  } catch (err) {
    return fail(err);
  }
}

export async function readFile(form: FormData, field = "file") {
  const file = form.get(field);
  if (!(file instanceof File) || file.size === 0) throw new AppError("VALIDATION", "Файл сонгоно уу.");
  return { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
}

/** Optional number from a form field; empty means absent, garbage is a validation error. */
export function num(form: FormData, field: string): number | undefined {
  const raw = form.get(field);
  if (raw === null || (typeof raw === "string" && raw.trim() === "")) return undefined;
  const n = Number(String(raw).replace(/,/g, ""));
  if (!Number.isFinite(n)) throw new AppError("VALIDATION", `${field}: тоо биш байна.`);
  return n;
}

export function str(form: FormData, field: string): string | undefined {
  const raw = form.get(field);
  return typeof raw === "string" && raw.trim() ? raw.trim() : undefined;
}
