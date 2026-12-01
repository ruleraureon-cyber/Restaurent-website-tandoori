import { one } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await one("SELECT 1");
    return Response.json({ ok: true, db: "up", time: new Date().toISOString() }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ ok: false, db: "down" }, { status: 503 });
  }
}
