"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { PARTY_NAME } from "@/lib/domain/labels";
import type { Lot } from "@/lib/domain/types";
import { fmtT, fmtUsdt } from "./format";
import { LotStatusBadge } from "./status";
import { usePoll } from "./use-poll";
import { WeightsCard } from "./weights-card";
import { QualityCard } from "./quality-card";
import { ResultCard } from "./result-card";
import { Timeline } from "./timeline";
import { ActionPanel } from "./action-panel";

export function LotView({ id }: { id: string }) {
  const { data: lot, error, setData, paused } = usePoll<Lot>(`/api/lots/${encodeURIComponent(id)}`, 6000);

  if (error && !lot) {
    return (
      <div className="space-y-4">
        <BackLink />
        <p className="text-red-600">{error}</p>
      </div>
    );
  }
  if (!lot) {
    return (
      <div className="space-y-6">
        <BackLink />
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_480px]">
          <Skeleton className="h-[480px]" />
          <Skeleton className="h-[480px]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackLink />
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border bg-white p-6">
        <div className="space-y-2">
          <div className="flex items-center gap-4">
            <h1 className="text-4xl font-semibold tracking-tight">{lot.id}</h1>
            <LotStatusBadge status={lot.status} large />
          </div>
          <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
            {PARTY_NAME[lot.seller.role]}
            <ArrowRight className="size-4" />
            {PARTY_NAME[lot.buyer.role]}
          </p>
        </div>
        <dl className="flex gap-10 text-right">
          <div>
            <dt className="text-sm text-muted-foreground">Тоо хэмжээ</dt>
            <dd className="text-2xl font-semibold tabular-nums">{fmtT(lot.quantityT)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Үнэ / тн</dt>
            <dd className="text-2xl font-semibold tabular-nums">{fmtUsdt(lot.pricePerTonne)}</dd>
          </div>
        </dl>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_480px]">
        <div className="space-y-6">
          <ResultCard lot={lot} />
          <WeightsCard lot={lot} />
          <QualityCard lot={lot} />
        </div>
        <div className="space-y-6">
          <ActionPanel
            lot={lot}
            onBusy={(b) => {
              paused.current = b;
            }}
            onUpdated={setData}
          />
          <Timeline lot={lot} />
        </div>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" /> Лотууд
    </Link>
  );
}
