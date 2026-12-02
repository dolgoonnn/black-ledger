import { Check, ExternalLink, FileText, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLE_LABEL, STEP_LABEL } from "@/lib/domain/labels";
import type { Lot, StepRecord } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { CopyHash } from "./copy-hash";
import { fmtT, fmtTime, fmtUsdt } from "./format";
import { STEP_DOT } from "./status";

export function Timeline({ lot }: { lot: Lot }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Бүртгэлийн түүх</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="relative space-y-5">
          {lot.steps.map((s, i) => (
            <li key={s.key} className="relative flex gap-4">
              {i < lot.steps.length - 1 && (
                <span
                  className={cn(
                    "absolute top-8 left-[15px] h-[calc(100%-12px)] w-px",
                    s.status === "pending" ? "bg-neutral-200" : "bg-blue-200",
                  )}
                />
              )}
              <span
                className={cn(
                  "relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold ring-2",
                  STEP_DOT[s.status],
                  lot.nextStep === s.key && "ring-amber-400",
                )}
              >
                {s.status === "done" ? <Check className="size-4" /> : s.status === "failed" ? <X className="size-4" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1 pb-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={cn("font-semibold", s.status === "failed" && "text-red-700")}>{STEP_LABEL[s.key]}</span>
                  {s.signedAt && <span className="text-xs text-muted-foreground tabular-nums">{fmtTime(s.signedAt)}</span>}
                </div>
                <StepBody step={s} lot={lot} />
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

function StepBody({ step: s, lot }: { step: StepRecord; lot: Lot }) {
  if (s.status === "pending") {
    return (
      <p className="text-sm text-muted-foreground">
        {lot.nextStep === s.key
          ? "Одоо бүртгэх ээлж"
          : lot.status === "held"
            ? "Лот зогссон"
            : s.key === "settle"
              ? "Smart contract автоматаар"
              : "Хүлээгдэж байна"}
      </p>
    );
  }
  return (
    <div className="space-y-1 text-sm">
      {s.signer && (
        <div className="text-muted-foreground">
          {ROLE_LABEL[s.signer.role]} гарын үсэг зурсан · <CopyHash value={s.signer.address} />
        </div>
      )}
      <div className="font-medium tabular-nums">{summary(s)}</div>
      {(s.docName || s.docHash) && (
        <div className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
          <FileText className="size-3.5" />
          {s.docName && <span className="truncate">{s.docName}</span>}
          {s.docHash && <CopyHash value={s.docHash} label="hash" />}
        </div>
      )}
      {s.explorerUrl && (
        <a
          href={s.explorerUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
        >
          tx {s.txHash?.slice(0, 10)}… <ExternalLink className="size-3" />
        </a>
      )}
    </div>
  );
}

function summary(s: StepRecord): string {
  switch (s.key) {
    case "trade":
      return s.data ? `${fmtT(s.data.quantityT)} × ${fmtUsdt(s.data.pricePerTonne)}` : "";
    case "load":
    case "border":
    case "receive":
      return s.data ? fmtT(s.data.weightT) : "";
    case "assay":
      return s.data
        ? `Ad ${s.data.result.ash} · St,d ${s.data.result.sulfur} · Mt ${s.data.result.moisture} · Qnet ${s.data.result.calorific} · G ${s.data.result.coking}`
        : "";
    case "settle":
      return s.data?.outcome === "paid"
        ? `Төлбөр шилжсэн · АМНАТ ${fmtUsdt(s.data.royaltyUsdt ?? "0")}`
        : s.data?.outcome === "held"
          ? "Төлбөр зогссон"
          : "";
  }
}
