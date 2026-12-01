"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/** Registers the service worker (installable PWA + offline fallback). */
export function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
  }, []);
  return null;
}

/** Notice only: STYLEFIND uses strictly necessary and preference cookies, no advertising or analytics cookies. */
export function CookieNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => { try { setShow(!localStorage.getItem("sf_cookie_ack")); } catch { /* storage blocked */ } }, []);
  if (!show) return null;
  return (
    <div role="region" aria-label="Cookie notice" className="fade-up fixed inset-x-3 bottom-20 z-50 mx-auto max-w-xl rounded-2xl border border-line bg-card p-4 shadow-[var(--shadow-2)] md:bottom-6">
      <p className="text-sm">We use only essential cookies (sign-in, your country and the location you choose). No advertising or tracking cookies. <Link href="/legal/cookies" className="btn-link">Cookie policy</Link></p>
      <div className="mt-3 flex justify-end"><button className="btn btn-primary btn-sm" onClick={() => { try { localStorage.setItem("sf_cookie_ack", "1"); } catch {} setShow(false); }}>OK</button></div>
    </div>
  );
}

/** "Add to home screen" prompt where the browser supports it (Chromium); iOS gets a hint. */
export function InstallPrompt() {
  const [evt, setEvt] = useState<any>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try { if (localStorage.getItem("sf_install_dismissed")) return; } catch {}
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone;
    if (standalone) return;
    const h = (e: Event) => { e.preventDefault(); setEvt(e); setHidden(false); };
    window.addEventListener("beforeinstallprompt", h);
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) { setIos(true); setHidden(false); }
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  if (hidden) return null;
  const dismiss = () => { try { localStorage.setItem("sf_install_dismissed", "1"); } catch {} setHidden(true); };
  return (
    <div className="card mt-6 flex flex-wrap items-center gap-3 p-4">
      <p className="text-sm"><strong>Get the app.</strong> {ios ? "Tap Share, then “Add to Home Screen” to install STYLEFIND." : "Install STYLEFIND for quick access from your home screen."}</p>
      <div className="ml-auto flex gap-2">
        {evt && <button className="btn btn-primary btn-sm" onClick={async () => { evt.prompt(); await evt.userChoice; dismiss(); }}>Install</button>}
        <button className="btn btn-ghost btn-sm" onClick={dismiss}>Not now</button>
      </div>
    </div>
  );
}
