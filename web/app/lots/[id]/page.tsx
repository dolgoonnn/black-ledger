import { LotView } from "@/components/app/lot-view";

export default async function LotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LotView id={decodeURIComponent(id)} />;
}
