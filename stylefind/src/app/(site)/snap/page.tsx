import { env } from "@/lib/env";
import { Snap } from "./Snap";
export const metadata = { title: "Snap & Find" };
export default function SnapPage() {
  return (
    <div className="wrap max-w-2xl py-10">
      <p className="eyebrow">Snap & Find</p>
      <h1 className="display mt-2 text-5xl md:text-6xl">Seen it somewhere? <em className="text-signal">Snap it.</em></h1>
      <p className="mt-3 text-ink-2">Take or upload a photo of an outfit. We&apos;ll work out what the pieces are and find them at real shops near you and online.</p>
      <Snap enabled={!!env.anthropicKey} />
      <p className="mt-6 text-xs text-muted">Your photo is analysed by an AI model to describe the clothing, then discarded. It isn&apos;t stored. Results are real products from retailers&apos; catalogues, not AI-generated.</p>
    </div>
  );
}
