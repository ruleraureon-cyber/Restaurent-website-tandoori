import { requireUser } from "./auth";
import { merchantForUser } from "./merchants";
import { HttpError } from "./api";

/** The signed-in merchant user and the merchant they manage. Data isolation starts here. */
export async function merchantContext() {
  const user = await requireUser(["merchant"]);
  const merchant = await merchantForUser(user.id);
  if (!merchant) throw new HttpError(403, "No merchant account is linked to this user.");
  return { user, merchant };
}
