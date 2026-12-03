"use client";

import { Loader2, Lock } from "lucide-react";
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
    <div className="rounded-lg border border-neutral-200 bg-white">
      <div className="border-b border-neutral-200 px-4 py-3">
        <p className="text-sm font-medium">Шийдвэр</p>
        <p className={cn("mt-1 text-xs", recommendation === "release" ? "text-neutral-600" : recommendation === "incomplete" ? "text-neutral-500" : "text-red-700")}>
          {HINT[recommendation]}
        </p>
      </div>
      <div className="space-y-4 p-4">
        <fieldset className="space-y-1.5" disabled={pending}>
          <legend className="sr-only">Шийдвэрийн төрөл</legend>
          {ACTIONS.map((a) => {
            const blocked = a === "release" && releaseBlocked;
            return (
              <label
                key={a}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-sm",
                  action === a ? "border-neutral-900 bg-neutral-50" : "border-neutral-200 hover:bg-neutral-50",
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
                  className="accent-neutral-900"
                />
                <span className="flex-1">{ACTION_LABEL[a]}</span>
                {a === recommendation && <span className="text-[11px] text-neutral-500">санал</span>}
                {blocked && <Lock className="size-3.5 text-neutral-400" />}
              </label>
            );
          })}
        </fieldset>

        <label className="block space-y-1 text-xs text-neutral-600">
          Шалтгаан
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={pending}
            className="h-9 w-full rounded-md border border-neutral-200 bg-white px-2 text-sm text-neutral-900 outline-none focus:border-neutral-500"
          >
            {REASONS[action].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs text-neutral-600">
          Тэмдэглэл <span className="text-neutral-400">(заавал биш, нийтэд харагдахгүй)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={pending}
            rows={2}
            maxLength={500}
            className="w-full rounded-md border border-neutral-200 bg-white px-2 py-1.5 text-sm text-neutral-900 outline-none focus:border-neutral-500"
          />
        </label>

        <button
          type="button"
          onClick={submit}
          disabled={disabled}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-neutral-900 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          {pending ? "Битүүмжилж байна…" : "Шийдвэрлэж битүүмжлэх"}
        </button>
        <p className="text-[11px] leading-relaxed text-neutral-500">
          Битүүмжилсний дараа баримт, шийдвэрийг өөрчлөх боломжгүй. Шийдвэр болон баримтын хурууны хээ нийтийн бүртгэлд үлдэнэ. Баримтын агуулга нийтлэгдэхгүй.
        </p>
      </div>
    </div>
  );
}
