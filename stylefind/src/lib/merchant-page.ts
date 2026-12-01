import { redirect } from "next/navigation";
import { getSession } from "./auth";
import { merchantDashboard, merchantForUser } from "./merchants";

/** For merchant pages: session + merchant, or redirect to sign-in. */
export async function loadMerchantPage() {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== "merchant") redirect(user.role === "customer" ? "/account" : "/admin");
  const m = await merchantForUser(user.id);
  if (!m) redirect("/merchant/register");
  const data = await merchantDashboard(m.id, user);
  return { user, merchantId: m.id, ...data };
}
