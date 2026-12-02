"use client";
/*
 * Saved items live only on this device (localStorage): no account, no tracking.
 * We store the price at the moment of saving so the Saved page can show genuine price drops.
 */
import { useEffect, useState } from "react";
import { Icon } from "./Icon";

export type SavedItem = { id: string; priceMinor: number; currency: string; savedAt: string; title: string };
const KEY = "sf_saved";
export function readSaved(): SavedItem[] { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } }
function write(items: SavedItem[]) { try { localStorage.setItem(KEY, JSON.stringify(items.slice(0, 100))); window.dispatchEvent(new Event("sf-saved")); } catch {} }
export function removeSaved(id: string) { write(readSaved().filter((s) => s.id !== id)); }

export function useSavedCount() {
  const [n, setN] = useState(0);
  useEffect(() => { const u = () => setN(readSaved().length); u(); window.addEventListener("sf-saved", u); window.addEventListener("storage", u); return () => { window.removeEventListener("sf-saved", u); window.removeEventListener("storage", u); }; }, []);
  return n;
}

export function SaveButton({ id, priceMinor, currency, title, variant = "overlay" }: { id: string; priceMinor: number; currency: string; title: string; variant?: "overlay" | "button" }) {
  const [saved, setSaved] = useState(false);
  useEffect(() => { const u = () => setSaved(readSaved().some((s) => s.id === id)); u(); window.addEventListener("sf-saved", u); return () => window.removeEventListener("sf-saved", u); }, [id]);
  const toggle = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const items = readSaved();
    if (items.some((s) => s.id === id)) write(items.filter((s) => s.id !== id));
    else write([{ id, priceMinor, currency, title, savedAt: new Date().toISOString() }, ...items]);
  };
  if (variant === "button") return (
    <button type="button" onClick={toggle} aria-pressed={saved} className="btn btn-ghost">
      <Icon name="heart" size={17} className={saved ? "fill-signal text-signal" : ""} />{saved ? "Saved: we'll track the price" : "Save & track price"}
    </button>
  );
  return (
    <button type="button" onClick={toggle} aria-pressed={saved} aria-label={saved ? `Remove ${title} from saved` : `Save ${title}`}
      className="absolute bottom-2 right-2 grid size-9 place-items-center rounded-full bg-card/90 shadow-[var(--shadow-1)] backdrop-blur transition-transform active:scale-90">
      <Icon name="heart" size={17} className={saved ? "fill-signal text-signal" : "text-ink"} />
    </button>
  );
}
