import { SavedList } from "./SavedList";
export const metadata = { title: "Saved items", robots: { index: false } };
export default function SavedPage() {
  return (
    <div className="wrap max-w-4xl py-10">
      <h1 className="display text-5xl">Saved</h1>
      <p className="mt-2 text-sm text-muted">Saved on this device. We compare today&apos;s price with the price when you saved it, using each retailer&apos;s own catalogue.</p>
      <SavedList />
    </div>
  );
}
