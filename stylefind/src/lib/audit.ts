import type { PoolClient } from "pg";
import { pool } from "./db";

export type Actor = { id: string | null; role: string };

export async function audit(actor: Actor, action: string, targetType: string | null, targetId: string | null, details: Record<string, unknown> = {}, client?: PoolClient) {
  const runner = client ?? pool();
  await runner.query(
    "INSERT INTO audit_logs (actor_id, actor_role, action, target_type, target_id, details) VALUES ($1,$2,$3,$4,$5,$6)",
    [actor.id, actor.role, action, targetType, targetId, JSON.stringify(details)],
  );
}
