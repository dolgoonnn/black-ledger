"use client";

export default function ConsoleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="text-sm font-medium">Хуудсыг ачаалж чадсангүй</p>
      <p className="mt-1 text-sm text-neutral-500">{error.digest ? `Алдааны код: ${error.digest}` : "Түр зуурын алдаа гарлаа."}</p>
      <button type="button" onClick={reset} className="mt-4 h-9 rounded-md bg-neutral-900 px-4 text-sm font-medium text-white">
        Дахин оролдох
      </button>
    </div>
  );
}
