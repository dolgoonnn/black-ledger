"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtT, fmtTime, fmtUsdt } from "@/components/app/format";
import { LotStatusBadge } from "@/components/app/status";
import { usePoll } from "@/components/app/use-poll";
import { STEP_LABEL } from "@/lib/domain/labels";
import type { LotSummary } from "@/lib/domain/types";

export default function LotsPage() {
  const { data, error } = usePoll<LotSummary[]>("/api/lots");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Нүүрсний лотууд</h1>
        <p className="mt-1 text-muted-foreground">
          Лот бүрийн жин, чанарыг оролцогч тал бүр өөрөө гарын үсэг зурж бүртгэнэ. Тохирвол төлбөр шилжиж, АМНАТ
          тооцогдоно.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Биржээр арилжсан лотууд</CardTitle>
          <CardDescription>Лот дээр дарж дэлгэрэнгүйг харна уу.</CardDescription>
        </CardHeader>
        <CardContent>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Лот</TableHead>
                <TableHead className="text-right">Тоо хэмжээ</TableHead>
                <TableHead className="text-right">Үнэ / тн</TableHead>
                <TableHead>Алхам</TableHead>
                <TableHead>Төлөв</TableHead>
                <TableHead>Үүссэн</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data &&
                [0, 1].map((i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {data?.map((l) => (
                <TableRow key={l.id} className="relative cursor-pointer text-base">
                  <TableCell className="font-semibold">
                    <Link href={`/lots/${l.id}`} className="after:absolute after:inset-0">
                      {l.id}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{fmtT(l.quantityT)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtUsdt(l.pricePerTonne)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex gap-1">
                        {Array.from({ length: 6 }, (_, i) => (
                          <span
                            key={i}
                            className={`h-1.5 w-5 rounded-full ${i < l.stepsDone ? (l.status === "held" ? "bg-red-500" : "bg-blue-600") : "bg-neutral-200"}`}
                          />
                        ))}
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {l.stepsDone}/6{l.nextStep ? ` · ${STEP_LABEL[l.nextStep]}` : ""}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <LotStatusBadge status={l.status} />
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground tabular-nums">{fmtTime(l.createdAt)}</TableCell>
                  <TableCell className="relative w-8">
                    <ChevronRight className="size-4 text-muted-foreground" />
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
