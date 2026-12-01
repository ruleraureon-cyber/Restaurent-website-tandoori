"use client";
export function SignOut({ className = "btn btn-ghost btn-sm" }: { className?: string }) {
  return <button className={className} onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); location.href = "/"; }}>Sign out</button>;
}
