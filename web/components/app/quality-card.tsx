import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Lot } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

export function QualityCard({ lot }: { lot: Lot }) {
  const s = lot.spec;
  const rows = lot.quality.length
    ? lot.quality
    : [
        { param: "ash", label: "Ad", limit: s.ashMax, kind: "max" as const },
        { param: "sulfur", label: "St,d", limit: s.sulfurMax, kind: "max" as const },
        { param: "moisture", label: "Mt", limit: s.moistureMax, kind: "max" as const },
        { param: "calorific", label: "Qnet,ar", limit: s.calorificMin, kind: "min" as const },
        { param: "coking", label: "G", limit: s.cokingMin, kind: "min" as const },
      ].map((r) => ({ ...r, value: undefined, pass: undefined }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Чанар ба гэрээний шаардлага</CardTitle>
        <CardDescription>Лабораторийн хариуг арилжааны spec-тэй тулгана (MNS 6457:2022).</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Үзүүлэлт</TableHead>
              <TableHead className="text-right">Хариу</TableHead>
              <TableHead className="text-right">Шаардлага</TableHead>
              <TableHead className="text-right">Дүгнэлт</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.param}>
                <TableCell className="font-medium">{r.label}</TableCell>
                <TableCell className="text-right tabular-nums">{r.value ?? "—"}</TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {r.kind === "max" ? "≤" : "≥"} {r.limit}
                </TableCell>
                <TableCell className="text-right">
                  {r.pass === undefined ? (
                    <span className="text-sm text-muted-foreground">Хүлээгдэж байна</span>
                  ) : (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
                        r.pass ? "bg-blue-50 text-blue-800 ring-blue-200" : "bg-red-50 text-red-700 ring-red-200",
                      )}
                    >
                      {r.pass ? "Тэнцсэн" : "Тэнцээгүй"}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
