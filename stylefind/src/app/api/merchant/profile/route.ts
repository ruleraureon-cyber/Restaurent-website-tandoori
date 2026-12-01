import { handle, json, parseBody } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { profileSchema } from "@/lib/validation";
import { updateProfile } from "@/lib/merchants";

export const PUT = handle(async (req) => {
  const { user, merchant } = await merchantContext();
  await updateProfile(merchant.id, user, await parseBody(req, profileSchema));
  return json({ ok: true, message: "Profile saved" });
});
