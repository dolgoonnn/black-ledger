"use client";

import { ChevronDown, Loader2, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api/client";
import { ACTION_LABEL, REASONS } from "@/lib/domain/labels";
import type { Action, Recommendation } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const ACTIONS: Action[] = ["release", "hold", "retest"];

const HINT: Record<Recommendation, string> = {
  release: "Бүх баримт хүлцэлд багтсан. Гэрээ дүгнэхийг санал болгож байна.",
  hold: "Жингийн зөрүү хүлцлээс давсан. Саатуулахыг санал болгож байна: дэнчингийн үлдэгдэл 10% биржид үлдэнэ.",
  retest: "Чанар зөвшөөрөгдөх хязгаараас гарсан. Давтан шинжилгээ санал болгож байна.",
  incomplete: "Баримт дутуу. Бүх баримт ирсний дараа шийдвэр гаргана.",
};

export function DecisionPanel({ lotId, recommendation, docs }: { lotId: string; recommendation: Recommendation; docs: number }) {
  const router = useRouter();
  const initial: Action = recommendation === "incomplete" ? "hold" : recommendation;
  const [action, setAction] = useState<Action>(initial);
  const [reason, setReason] = useState(REASONS[initial][0]);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  const releaseBlocked = recommendation !== "release";
  const disabled = pending || docs === 0 || (action === "release" && releaseBlocked);

  function submit() {
    start(async () => {
      try {
        await api.decide(lotId, action, reason, note || undefined);
        toast.success("Шийдвэр битүүмжлэгдлээ");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Алдаа");
      }
    });
  }

  return (
    <section className="rounded-2xl bg-white p-6">
      <h2 className="text-base font-semibold">Шийдвэр</h2>
      <p className={cn("mt-1.5 text-sm", recommendation === "release" ? "text-neutral-700" : recommendation === "incomplete" ? "text-neutral-500" : "font-medium text-red-700")}>
        {HINT[recommendation]}
      </p>
      <fieldset className="mt-5 grid gap-2 sm:grid-cols-3" disabled={pending}>
        <legend className="sr-only">Шийдвэрийн төрөл</legend>
        {ACTIONS.map((a) => {
          const blocked = a === "release" && releaseBlocked;
          return (
            <label
              key={a}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded-xl px-4 py-3.5 text-sm font-medium",
                action === a ? "bg-neutral-900 text-white" : "bg-neutral-50 text-neutral-800 hover:bg-neutral-100",
                blocked && "cursor-not-allowed opacity-50",
              )}
            >
              <input
                type="radio"
                name="action"
                value={a}
                checked={action === a}
                disabled={blocked}
                onChange={() => {
                  setAction(a);
                  setReason(REASONS[a][0]);
                }}
                className="sr-only"
              />
              <span className="flex-1">{ACTION_LABEL[a]}</span>
              {a === recommendation && <span className={cn("text-xs font-normal", action === a ? "text-white/70" : "text-neutral-500")}>санал</span>}
              {blocked && <Lock className="size-3.5 text-neutral-400" />}
            </label>
          );
        })}
      </fieldset>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5 text-xs text-neutral-600">
          Шалтгаан
          <span className="relative block">
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={pending}
              className="h-11 w-full appearance-none rounded-xl bg-neutral-50 pr-11 pl-3.5 text-sm text-neutral-900 outline-none focus:bg-neutral-100"
            >
              {REASONS[action].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-neutral-500" />
          </span>
        </label>
        <label className="block space-y-1.5 text-xs text-neutral-600">
          Тэмдэглэл <span className="text-neutral-400">(заавал биш, нийтэд харагдахгүй)</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={pending}
            maxLength={500}
            className="h-11 w-full rounded-xl bg-neutral-50 px-3.5 text-sm text-neutral-900 outline-none focus:bg-neutral-100"
          />
        </label>
      </div>

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <p className="flex-1 text-xs leading-relaxed text-neutral-500">
          Битүүмжилсний дараа баримт, шийдвэрийг өөрчлөх боломжгүй. Шийдвэр болон баримтын хурууны хээ нийтийн бүртгэлд үлдэнэ. Баримтын агуулга нийтлэгдэхгүй.
        </p>
        <button
          type="button"
          onClick={submit}
          disabled={disabled}
          className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-neutral-900 px-6 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          {pending ? "Битүүмжилж байна…" : "Шийдвэрлэж битүүмжлэх"}
        </button>
      </div>
    </section>
  );
}
