import { ExternalLink, OctagonX, ShieldCheck, Hourglass } from "lucide-react";
import { STEP_LABEL } from "@/lib/domain/labels";
import type { Lot } from "@/lib/domain/types";
import { fmtUsdt } from "./format";

export function ResultCard({ lot }: { lot: Lot }) {
  const s = lot.settlement;
  const settleStep = lot.steps.find((x) => x.key === "settle");

  if (!s) {
    return (
      <div className="flex items-center gap-4 rounded-xl border border-dashed bg-white p-6">
        <Hourglass className="size-8 text-amber-500" />
        <div>
          <div className="text-xl font-semibold">Тулгалт хүлээгдэж байна</div>
          <p className="text-muted-foreground">
            Бүх тал бүртгэж дуусахад smart contract жин, чанарыг тулгаад төлбөрийг шийднэ.
          </p>
        </div>
      </div>
    );
  }

  if (s.outcome === "held") {
    return (
      <div
        key="held"
        className="animate-in fade-in zoom-in-95 duration-500 rounded-xl border-2 border-red-600 bg-red-600 p-6 text-white ring-8 ring-red-600/15"
      >
        <div className="flex items-start gap-4">
          <OctagonX className="size-10 shrink-0" />
          <div className="space-y-2">
            <div className="text-3xl font-semibold">Төлбөр зогссон</div>
            <p className="text-lg text-red-50">{s.reason}</p>
            <p className="text-sm text-red-100">
              Зөрсөн алхам: {s.failedStep ? STEP_LABEL[s.failedStep] : "—"}. Мөнгө escrow-д хадгалагдаж байна.
            </p>
            {settleStep?.explorerUrl && <TxLink href={settleStep.explorerUrl} light />}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div key="paid" className="animate-in fade-in zoom-in-95 duration-500 rounded-xl border-2 border-blue-600 bg-white p-6">
      <div className="flex items-start gap-4">
        <ShieldCheck className="size-10 shrink-0 text-blue-600" />
        <div className="flex-1 space-y-4">
          <div>
            <div className="text-3xl font-semibold">Төлбөр шилжсэн</div>
            <p className="text-muted-foreground">Жин, чанар бүгд тохирсон. Smart contract төлбөрийг автоматаар хуваарилсан.</p>
          </div>
          <dl className="grid grid-cols-3 gap-4">
            <Money label="Лотын үнэ" value={s.valueUsdt} />
            <Money label="АМНАТ (5%) → Төрд" value={s.royaltyUsdt} accent />
            <Money label="Худалдагчид" value={s.sellerUsdt} />
          </dl>
          {settleStep?.explorerUrl && <TxLink href={settleStep.explorerUrl} />}
        </div>
      </div>
    </div>
  );
}

function Money({ label, value, accent }: { label: string; value?: string; accent?: boolean }) {
  return (
    <div className={accent ? "rounded-lg bg-blue-50 p-3" : "rounded-lg bg-neutral-50 p-3"}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={`mt-1 text-xl font-semibold tabular-nums ${accent ? "text-blue-800" : ""}`}>
        {value ? fmtUsdt(value) : "—"}
      </dd>
    </div>
  );
}

function TxLink({ href, light }: { href: string; light?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1 text-sm underline-offset-4 hover:underline ${light ? "text-white" : "text-blue-700"}`}
    >
      Блокчэйн дээр харах <ExternalLink className="size-3.5" />
    </a>
  );
}
