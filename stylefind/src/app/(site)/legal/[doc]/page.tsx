import { notFound } from "next/navigation";
import { LEGAL } from "./content";

export function generateStaticParams() { return Object.keys(LEGAL).map((doc) => ({ doc })); }
export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }) { const d = LEGAL[(await params).doc]; return { title: d?.title ?? "Legal" }; }

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const d = LEGAL[(await params).doc];
  if (!d) notFound();
  return (
    <article className="wrap max-w-3xl py-12">
      <p className="rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber"><strong>Draft for legal review.</strong> This document was prepared as a working draft and has not yet been reviewed by a qualified lawyer. It doesn&apos;t claim compliance with any law.</p>
      <h1 className="display mt-6 text-5xl">{d.title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated {d.updated}</p>
      {d.sections.map(([h, body]) => (
        <section key={h} className="mt-8"><h2 className="text-xl font-semibold">{h}</h2>{body.split("\n").map((para, i) => <p key={i} className="mt-3 text-ink-2">{para}</p>)}</section>
      ))}
    </article>
  );
}
