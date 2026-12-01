import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { categoryList } from "@/lib/home";
import { getPrefs } from "@/lib/prefs";
import { RegisterForm } from "./RegisterForm";

export const metadata = { title: "Register your shop" };
export default async function Register() {
  const u = await getSession();
  if (u?.role === "merchant") redirect("/merchant/dashboard");
  const [{ country }, categories] = await Promise.all([getPrefs(), categoryList()]);
  return (
    <div className="wrap max-w-3xl py-12">
      <h1 className="display text-5xl md:text-6xl">List your shop</h1>
      <p className="mt-3 text-ink-2">Takes about five minutes. Your listing goes live after you verify your website and our team approves it.</p>
      <RegisterForm defaultCountry={country} categories={categories} />
    </div>
  );
}
