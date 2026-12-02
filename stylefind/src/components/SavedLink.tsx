"use client";
import Link from "next/link";
import { Icon } from "./Icon";
import { useSavedCount } from "./Saved";
export function SavedLink({ compact = false }: { compact?: boolean }) {
  const n = useSavedCount();
  return (
    <Link href="/saved" aria-label={`Saved items${n ? ` (${n})` : ""}`} className={`relative inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink ${compact ? "rounded-full p-2" : ""}`}>
      <Icon name="heart" size={compact ? 20 : 16} />{!compact && "Saved"}
      {n > 0 && <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-signal px-1 text-[10px] font-bold leading-4 text-white">{n}</span>}
    </Link>
  );
}
