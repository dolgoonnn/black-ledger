"use client";

import { Paperclip } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";

/** File input with a Mongolian label instead of the browser's "Choose File". */
export function FileField({
  name,
  disabled,
  required,
  className,
}: {
  name: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}) {
  const id = useId();
  const [file, setFile] = useState<string | null>(null);
  return (
    <div className={cn("flex items-center gap-3 rounded-md border bg-white px-3 py-2", className)}>
      <label
        htmlFor={id}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-neutral-100 px-3 py-1.5 text-sm font-medium hover:bg-neutral-200",
          disabled && "pointer-events-none opacity-50",
        )}
      >
        <Paperclip className="size-4" /> Файл сонгох
      </label>
      <span className="truncate text-sm text-muted-foreground">{file ?? "Файл сонгоогүй"}</span>
      <input
        id={id}
        name={name}
        type="file"
        required={required}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => setFile(e.currentTarget.files?.[0]?.name ?? null)}
      />
    </div>
  );
}
