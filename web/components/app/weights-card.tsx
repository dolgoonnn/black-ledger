import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Lot } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { fmtPct, fmtT } from "./format";

/** Mine → border → buyer. Each weight is compared with the one before it, like the contract. */
export function WeightsCard({ lot }: { lot: Lot }) {
  const w = lot.weights;
  const failed = lot.settlement?.outcome === "held" ? lot.settlement.failedStep : undefined;
  const heldEarly = lot.status === "held";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Жингийн тулгалт</CardTitle>
        <CardDescription>
          Жин бүрийг өмнөх жинтэй нь харьцуулна. Зөвшөөрөх хязгаар ±{w.tolerancePct}%.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-3">
          <Weight label="Уурхай" value={w.mineT} heldEarly={heldEarly} />
          <Diff pct={w.borderDiffPct} bad={failed === "border"} />
          <Weight label="Хил" value={w.borderT} bad={failed === "border"} heldEarly={heldEarly} />
          <Diff pct={w.buyerDiffPct} bad={failed === "receive"} />
          <Weight label="Худалдан авагч" value={w.buyerT} bad={failed === "receive"} heldEarly={heldEarly} />
        </div>
      </CardContent>
    </Card>
  );
}

function Weight({ label, value, bad, heldEarly }: { label: string; value?: number; bad?: boolean; heldEarly: boolean }) {
  return (
    <div
      className={cn(
        "rounded-lg border p-4 transition-colors duration-500",
        bad ? "border-red-300 bg-red-50" : value !== undefined ? "bg-white" : "border-dashed bg-neutral-50",
      )}
    >
      <div className="text-sm text-muted-foreground">{label}</div>
      {value !== undefined ? (
        <div className={cn("mt-1 text-3xl font-semibold tabular-nums", bad && "text-red-700")}>{fmtT(value)}</div>
      ) : (
        <>
          <div className="mt-1 text-3xl font-semibold text-neutral-300">—</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {heldEarly ? "Лот зогссон тул бүртгэгдээгүй" : "Хүлээгдэж байна"}
          </div>
        </>
      )}
    </div>
  );
}

function Diff({ pct, bad }: { pct?: number; bad: boolean }) {
  return (
    <div className="flex flex-col items-center text-xs">
      <span className="text-neutral-300">→</span>
      {pct !== undefined && (
        <span
          className={cn(
            "mt-1 rounded-full px-2 py-0.5 font-medium tabular-nums ring-1 ring-inset",
            bad ? "bg-red-600 text-white ring-red-600" : "bg-blue-50 text-blue-800 ring-blue-200",
          )}
        >
          {fmtPct(pct)}
        </span>
      )}
    </div>
  );
}
