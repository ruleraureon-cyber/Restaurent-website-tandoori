// A throwaway copy of the database for tests: PGURL points at any local Postgres.
import pg from 'pg'; import { readFileSync } from 'node:fs';
const here = f => readFileSync(new URL(f, import.meta.url), 'utf8');
export async function fresh(name = 'cottage_test') {
  const base = process.env.PGURL || 'postgres://postgres@localhost:5432', root = new pg.Client(base + '/postgres');
  await root.connect(); await root.query(`drop database if exists ${name} with (force)`); await root.query(`create database ${name}`); await root.end();
  const pool = new pg.Pool({ connectionString: `${base}/${name}` });
  await pool.query(here('stub.sql')); await pool.query(here('../001_service.sql')); await pool.query(here('../002_board.sql'));
  await pool.query(`insert into app.setup values (extensions.crypt('TEST-CODE', extensions.gen_salt('bf')))`);
  const rpc = async (user, fn, args) => {
    const c = await pool.connect();
    try {
      await c.query('begin'); await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user || '']); await c.query(`set local role ${user ? 'authenticated' : 'anon'}`);
      const ks = Object.keys(args), r = await c.query(`select public.${fn}(${ks.map((k, i) => `${k} => $${i + 1}`)}) r`, ks.map(k => args[k] && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
      await c.query('commit'); return r.rows[0].r;
    } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
  };
  return { pool, rpc, user: async email => (await pool.query('insert into auth.users(email) values ($1) returning id', [email])).rows[0].id };
}
