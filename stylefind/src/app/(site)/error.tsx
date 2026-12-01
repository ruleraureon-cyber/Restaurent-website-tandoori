"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <div className="wrap grid min-h-[50dvh] place-items-center text-center"><div><h1 className="display text-5xl">Something went wrong</h1><p className="mt-3 text-muted">We couldn&apos;t load this page. Please try again.</p><button onClick={reset} className="btn btn-primary mt-6">Try again</button></div></div>;
}
