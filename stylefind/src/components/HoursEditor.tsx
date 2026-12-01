"use client";
import { useState } from "react";
const DAYS = [["mon", "Mon"], ["tue", "Tue"], ["wed", "Wed"], ["thu", "Thu"], ["fri", "Fri"], ["sat", "Sat"], ["sun", "Sun"]] as const;
type Hours = Partial<Record<string, [string, string][]>>;

/** Opening-hours editor; writes JSON into a hidden field named openingHours. */
export function HoursEditor({ initial = {} }: { initial?: Hours }) {
  const [h, setH] = useState<Hours>(initial);
  const set = (d: string, i: 0 | 1, v: string) => setH((o) => { const cur = o[d]?.[0] ?? ["09:00", "17:30"]; const n: [string, string] = [...cur] as [string, string]; n[i] = v; return { ...o, [d]: [n] }; });
  return (
    <fieldset>
      <legend className="label mb-2">Opening hours</legend>
      <input type="hidden" name="openingHours" data-type="json" value={JSON.stringify(h)} />
      <div className="grid gap-2">
        {DAYS.map(([d, l]) => {
          const open = !!h[d]?.length;
          return (
            <div key={d} className="flex flex-wrap items-center gap-2 text-sm">
              <label className="flex w-20 items-center gap-2"><input type="checkbox" className="check" checked={open} onChange={(e) => setH((o) => ({ ...o, [d]: e.target.checked ? [["09:00", "17:30"]] : [] }))} />{l}</label>
              {open ? <><input type="time" aria-label={`${l} opens`} className="input h-9 w-28" value={h[d]![0][0]} onChange={(e) => set(d, 0, e.target.value)} />–<input type="time" aria-label={`${l} closes`} className="input h-9 w-28" value={h[d]![0][1]} onChange={(e) => set(d, 1, e.target.value)} /></> : <span className="text-muted">Closed</span>}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
