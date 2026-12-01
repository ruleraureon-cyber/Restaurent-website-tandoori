import Link from "next/link";
export default function NotFound() {
  return <div className="grid min-h-[70dvh] place-items-center p-6 text-center"><div><p className="eyebrow">404</p><h1 className="display mt-2 text-6xl">Not found</h1><p className="mt-3 text-muted">That page or shop isn&apos;t available.</p><Link href="/" className="btn btn-primary mt-6">Back to STYLEFIND</Link></div></div>;
}
