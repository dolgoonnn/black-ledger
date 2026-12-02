"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtT, fmtUsdt } from "@/components/app/format";
import { LotStatusBadge } from "@/components/app/status";
import { usePoll } from "@/components/app/use-poll";
import type { RoyaltyRow } from "@/lib/domain/types";

export default function RoyaltyPage() {
  const { data, error } = usePoll<RoyaltyRow[]>("/api/royalty");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">АМНАТ</h1>
        <p className="mt-1 text-muted-foreground">
          Татварын байгууллагад: баталгаажсан жин, үнэ дээр тооцсон ашигт малтмалын нөөц ашигласны төлбөр (5%).
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Лот бүрийн АМНАТ</CardTitle>
          <CardDescription>Худалдан авагчийн баталгаажсан жингээр тооцно. Зогссон лотод АМНАТ тооцохгүй.</CardDescription>
        </CardHeader>
        <CardContent>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Лот</TableHead>
                <TableHead>Төлөв</TableHead>
                <TableHead className="text-right">Баталгаажсан жин</TableHead>
                <TableHead className="text-right">Үнэ</TableHead>
                <TableHead className="text-right">АМНАТ</TableHead>
                <TableHead>Тайлбар</TableHead>
                <TableHead>Гүйлгээ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data && (
                <TableRow>
                  <TableCell colSpan={7}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              )}
              {data?.map((r) => (
                <TableRow key={r.lotId} className="text-base">
                  <TableCell className="font-semibold">
                    <Link href={`/lots/${r.lotId}`} className="hover:underline">
                      {r.lotId}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <LotStatusBadge status={r.status} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{r.buyerWeightT ? fmtT(r.buyerWeightT) : "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.valueUsdt ? fmtUsdt(r.valueUsdt) : "—"}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums text-blue-800">
                    {r.royaltyUsdt ? fmtUsdt(r.royaltyUsdt) : "—"}
                  </TableCell>
                  <TableCell className="max-w-[360px] text-sm whitespace-normal text-muted-foreground">
                    {r.reason ?? (r.status === "in_progress" ? "Тулгалт хүлээгдэж байна" : "")}
                  </TableCell>
                  <TableCell>
                    {r.txHash ? (
                      <TxCell hash={r.txHash} />
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function TxCell({ hash }: { hash: string }) {
  const base = process.env.NEXT_PUBLIC_EXPLORER_TX_URL ?? "https://sepolia.etherscan.io/tx/";
  return (
    <a href={`${base}${hash}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-blue-700 hover:underline">
      {hash.slice(0, 10)}… <ExternalLink className="size-3" />
    </a>
  );
}
