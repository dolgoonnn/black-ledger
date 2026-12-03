"use client";

import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api/client";

/** Presenter control. Restores the seeded inbox between demo runs. */
export function ResetDemo() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          try {
            await api.reset();
            toast.success("Демо өгөгдлийг шинэчлэв");
            router.push("/");
            router.refresh();
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Алдаа");
          }
        })
      }
      className="flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-white text-xs font-medium text-neutral-700 hover:text-neutral-900 disabled:opacity-50"
    >
      <RotateCcw className="size-3" /> Демо шинэчлэх
    </button>
  );
}
