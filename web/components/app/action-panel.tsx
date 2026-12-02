"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, PenLine } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiClientError } from "@/lib/api/client";
import { PARTY_NAME, ROLE_LABEL, STEP_LABEL } from "@/lib/domain/labels";
import { DEMO_LOTS, DEMO_QUALITY } from "@/lib/domain/seed";
import type { Lot, StepKey } from "@/lib/domain/types";
import { FileField } from "./file-field";
import { useRole } from "./role-context";

const QUALITY_FIELDS = [
  { name: "ash", label: "Ad, %" },
  { name: "sulfur", label: "St,d, %" },
  { name: "moisture", label: "Mt, %" },
  { name: "calorific", label: "Qnet,ar, ккал/кг" },
  { name: "coking", label: "G" },
] as const;

const WEIGHT_LABEL: Partial<Record<StepKey, string>> = {
  load: "Уурхайн жин, тн",
  border: "Хилийн жин, тн",
  receive: "Худалдан авагчийн жин, тн",
};

function defaultWeight(lotId: string, step: StepKey): string {
  const d = DEMO_LOTS.find((x) => x.id === lotId);
  if (!d) return "";
  const v = step === "load" ? d.mineT : step === "border" ? d.borderT : step === "receive" ? d.buyerT : undefined;
  return v === undefined ? "" : String(v);
}

type Phase = "idle" | "signing" | "chain";

export function ActionPanel({
  lot,
  onBusy,
  onUpdated,
}: {
  lot: Lot;
  onBusy: (busy: boolean) => void;
  onUpdated: (lot: Lot) => void;
}) {
  const { role, setRole } = useRole();
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  const step = lot.nextStep;
  const needed = lot.nextRole;

  if (!step || !needed) return null;

  const mine = role === needed;
  const busy = phase !== "idle";

  async function submit(form: HTMLFormElement) {
    if (!step) return;
    const fd = new FormData(form);
    const start = Date.now();
    setPhase("signing");
    setElapsed(0);
    onBusy(true);
    timer.current = setInterval(() => {
      const s = (Date.now() - start) / 1000;
      setElapsed(Math.floor(s));
      if (s > 1.2) setPhase("chain");
    }, 200);
    try {
      const updated = await api<Lot>(`/api/lots/${encodeURIComponent(lot.id)}/steps/${step}`, {
        method: "POST",
        body: fd,
      });
      onUpdated(updated);
      if (updated.status === "held") {
        toast.error("Төлбөр зогслоо", { description: updated.settlement?.reason, duration: 8000 });
      } else if (updated.status === "paid") {
        toast.success("Төлбөр шилжлээ", {
          description: `АМНАТ ${updated.settlement?.royaltyUsdt} USDT төрд шилжсэн.`,
          duration: 8000,
        });
      } else {
        toast.success(`${STEP_LABEL[step]} бүртгэгдлээ`);
      }
    } catch (e) {
      toast.error(e instanceof ApiClientError ? e.message : "Алдаа гарлаа.");
    } finally {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      setPhase("idle");
      onBusy(false);
    }
  }

  return (
    <Card className="border-amber-300 ring-4 ring-amber-100">
      <CardHeader>
        <CardDescription>Дараагийн алхам</CardDescription>
        <CardTitle className="text-2xl">{STEP_LABEL[step]}</CardTitle>
        <CardDescription>
          Бүртгэх тал: <span className="font-medium text-foreground">{PARTY_NAME[needed]}</span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!mine ? (
          <div className="space-y-3 rounded-lg bg-neutral-50 p-4">
            <p>
              Энэ алхмыг <b>{ROLE_LABEL[needed]}</b> бүртгэнэ. Та одоо <b>{ROLE_LABEL[role]}</b>-аар орсон байна.
            </p>
            <p className="text-sm text-muted-foreground">Тал бүр зөвхөн өөрийн мэдээлэлд гарын үсэг зурна.</p>
            <Button variant="outline" onClick={() => setRole(needed)}>
              {ROLE_LABEL[needed]}-аар орох
            </Button>
          </div>
        ) : (
          <form
            key={`${lot.id}-${step}`}
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit(e.currentTarget);
            }}
          >
            {step === "assay" ? (
              <div className="grid grid-cols-2 gap-3">
                {QUALITY_FIELDS.map((f) => (
                  <div key={f.name} className="space-y-1.5">
                    <Label htmlFor={f.name}>{f.label}</Label>
                    <Input
                      id={f.name}
                      name={f.name}
                      inputMode="decimal"
                      required
                      defaultValue={String(DEMO_QUALITY[f.name])}
                      disabled={busy}
                      className="tabular-nums"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="weightT">{WEIGHT_LABEL[step]}</Label>
                <Input
                  id="weightT"
                  name="weightT"
                  inputMode="decimal"
                  required
                  defaultValue={defaultWeight(lot.id, step)}
                  disabled={busy}
                  className="h-14 text-2xl font-semibold tabular-nums md:text-2xl"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Баримт (жинлүүрийн тасалбар, акт, гэрчилгээ)</Label>
              <FileField name="document" disabled={busy} />
              <p className="text-xs text-muted-foreground">
                Баримт өөрөө блокчэйнд орохгүй. Зөвхөн hash нь бүртгэгдэнэ.
              </p>
            </div>
            <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={busy}>
              {busy ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {phase === "signing" ? "Гарын үсэг зурж байна…" : `Блокчэйнд бүртгэж байна… ${elapsed} сек`}
                </>
              ) : (
                <>
                  <PenLine className="size-4" /> Гарын үсэг зурж бүртгэх
                </>
              )}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
