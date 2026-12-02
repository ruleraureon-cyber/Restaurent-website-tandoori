/* STYLEFIND mark: a lens whose handle is a hanger hook — "find" + "style". Original artwork. */
export function LogoMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className={className}>
      <rect width="32" height="32" rx="9" fill="var(--ink)" />
      <path d="M16 6.2c1.6 0 2.7 1.1 2.7 2.5 0 1.2-.8 1.9-1.8 2.5-.6.3-.9.7-.9 1.3v.6" fill="none" stroke="var(--paper)" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16" cy="19.4" r="6.2" fill="none" stroke="var(--paper)" strokeWidth="2.2" />
      <path d="M20.6 23.9l3.4 3.3" stroke="var(--signal)" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark />
      <span className="text-[17px] font-extrabold tracking-[0.18em] max-[360px]:text-[15px] max-[360px]:tracking-[0.1em]">STYLE<span className="text-signal">FIND</span></span>
    </span>
  );
}
