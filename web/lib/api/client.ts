import type { ApiError, ApiErrorCode } from "../domain/types";

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly code: ApiErrorCode | "NETWORK",
  ) {
    super(message);
  }
}

function isApiError(body: unknown): body is ApiError {
  return (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof (body as { error: unknown }).error === "object"
  );
}

/** Fetch a JSON API route. Throws ApiClientError with the server's Mongolian message. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, cache: "no-store" });
  } catch {
    throw new ApiClientError("Сервертэй холбогдож чадсангүй.", "NETWORK");
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    if (isApiError(body)) throw new ApiClientError(body.error.message, body.error.code);
    throw new ApiClientError(`Алдаа гарлаа (${res.status}).`, "NETWORK");
  }
  return body as T;
}
