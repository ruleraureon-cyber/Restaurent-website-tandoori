export default function Loading() {
  return (
    <div className="wrap py-8" aria-busy="true" aria-label="Loading results">
      <div className="skeleton h-12 max-w-3xl rounded-full" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <div className="hidden gap-3 lg:grid">{[...Array(6)].map((_, i) => <div key={i} className="skeleton h-8" />)}</div>
        <div className="grid gap-4">{[...Array(3)].map((_, i) => <div key={i} className="card p-5"><div className="flex gap-4"><div className="skeleton size-12" /><div className="flex-1"><div className="skeleton h-5 w-1/3" /><div className="skeleton mt-2 h-4 w-2/3" /></div></div><div className="mt-5 grid grid-cols-4 gap-3">{[...Array(4)].map((_, j) => <div key={j} className="skeleton aspect-[4/5]" />)}</div></div>)}</div>
      </div>
    </div>
  );
}
