"use client";

import { useState } from "react";
import { ExternalLink, FileSearch, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CopyHash } from "@/components/app/copy-hash";
import { FileField } from "@/components/app/file-field";
import { fmtTime } from "@/components/app/format";
import { api, ApiClientError } from "@/lib/api/client";
import { PARTY_NAME, ROLE_LABEL, STEP_LABEL } from "@/lib/domain/labels";
import type { VerifyResult } from "@/lib/domain/types";

export default function VerifyPage() {
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const explorer = process.env.NEXT_PUBLIC_EXPLORER_TX_URL ?? "https://sepolia.etherscan.io/tx/";

  async function check(form: HTMLFormElement) {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await api<VerifyResult>("/api/verify", { method: "POST", body: new FormData(form) }));
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "Алдаа гарлаа.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Баримт шалгах</h1>
        <p className="mt-1 text-muted-foreground">
          Хэн ч баримтаа оруулаад бүртгэлтэй таарч байгаа эсэхийг шалгана. Баримт серверт хадгалагдахгүй, зөвхөн hash-ийг
          тооцно.
        </p>
      </div>
      <Card>
        <CardContent className="pt-6">
          <form
            className="flex flex-col gap-3 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              void check(e.currentTarget);
            }}
          >
            <FileField name="document" required disabled={busy} className="flex-1" />
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <FileSearch className="size-4" />} Шалгах
            </Button>
          </form>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        </CardContent>
      </Card>

      {result && (
        <Card className={result.match ? "border-blue-600" : "border-red-600"}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-2xl">
              {result.match ? (
                <>
                  <ShieldCheck className="size-6 text-blue-600" /> Бүртгэлтэй таарч байна
                </>
              ) : (
                <>
                  <ShieldAlert className="size-6 text-red-600" /> Энэ баримт бүртгэлд алга
                </>
              )}
            </CardTitle>
            <CardDescription>
              <CopyHash value={result.hash} label="hash" />
            </CardDescription>
          </CardHeader>
          {result.match && (
            <CardContent>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <Item label="Лот" value={result.match.lotId} />
                <Item label="Алхам" value={STEP_LABEL[result.match.step]} />
                <Item
                  label="Гарын үсэг зурсан"
                  value={`${PARTY_NAME[result.match.signer.role]} (${ROLE_LABEL[result.match.signer.role]})`}
                />
                <Item label="Хэзээ" value={fmtTime(result.match.signedAt)} />
              </dl>
              {result.match.txHash && (
                <a
                  href={`${explorer}${result.match.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-1 text-sm text-blue-700 hover:underline"
                >
                  Блокчэйн дээр харах <ExternalLink className="size-3.5" />
                </a>
              )}
            </CardContent>
          )}
        </Card>
      )}
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-base font-medium">{value}</dd>
    </div>
  );
}
