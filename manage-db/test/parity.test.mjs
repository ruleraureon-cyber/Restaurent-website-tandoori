// Plays a few hundred random but sensible service actions through the database and through src/manage/rules.js,
// and checks that both agree. Run: PGURL=postgres://postgres@localhost:5432 node manage-db/test/parity.test.mjs
import assert from 'node:assert/strict'; import { randomUUID as uid } from 'node:crypto'; import { readFileSync } from 'node:fs';
import { fresh } from './db.mjs'; import { workday } from '../../src/manage/util.js'; import { TABLES, empty, apply, vals, owedOrder, owedSitting } from '../../src/manage/rules.js'; import { beginning } from '../../src/manage/start.js';
const read = f => JSON.parse(readFileSync(new URL('../../src/data/' + f, import.meta.url)));
const db = await fresh('cottage_test_' + (process.env.SEED || 7)), owner = await db.user('owner@example.test'), other = await db.user('stranger@example.test');
const no = async (p, re) => { try { await p; } catch (e) { assert.match(e.message, re); return; } assert.fail('should have been refused: ' + re); };

await no(db.rpc(null, 'hello', {}), /permission denied/);
await no(db.rpc(owner, 'setup', { code: 'wrong', name: 'A', pin: '1234', start: {} }), /code is not right/);
await db.rpc(owner, 'setup', { code: 'test-code', name: 'Asha', pin: '1234', start: beginning(read('menu.json'), read('settings.json')) });
await no(db.rpc(other, 'setup', { code: 'test-code', name: 'B', pin: '1234', start: {} }), /already been set up/);
await no(db.rpc(other, 'unlock', { pin: '1234' }), /not linked/);
await no(db.pool.connect().then(async c => { try { await c.query('set role authenticated'); await c.query('select * from app.staff'); } finally { await c.query('reset role'); c.release(); } }), /permission denied/);
const boss = await db.rpc(owner, 'unlock', { pin: '1234' }); assert.equal(boss.role, 'manager');
const fid = uid(); await db.rpc(owner, 'act', { k: boss.token, uid: uid(), kind: 'staff', a: { id: fid, name: 'Floor', role: 'floor', pin: '2222' } });
const floor = await db.rpc(owner, 'unlock', { pin: '2222' });
await no(db.rpc(owner, 'report', { k: floor.token, d1: '2026-01-01', d2: '2026-01-02' }), /manager/); await no(db.rpc(owner, 'assist_check', { k: floor.token }), /Only a manager/);

const load = async () => { const r = await db.rpc(owner, 'sync', { k: boss.token, since: 0 }), D = empty(); D.settings = r.settings; for (const t of TABLES) for (const x of r[t] || []) D[t].set(x.id, x); return D; };
let D = await load(), seed = +process.env.SEED || 7, agreed = 0, refused = 0; const seen = {};
const rnd = n => (seed = seed * 48271 % 2147483647) % n, pick = a => a[rnd(a.length)];
const shape = D => ({
  orders: vals(D.orders).map(o => [o.id, o.status, o.no, o.driver, o.lines.map(l => [l.k, l.p, l.q]), !!o.closed, o.disc, o.src, owedOrder(D, o)]).sort(), sittings: vals(D.sittings).map(s => [s.id, s.tables, !!s.closed, s.disc, owedSitting(D, s)]).sort(),
  payments: vals(D.payments).map(p => [p.amt, p.undone, !!p.refund_of].join()).sort(), money: vals(D.payments).filter(p => !p.undone).reduce((t, p) => t + p.amt, 0), bookings: vals(D.bookings).map(b => [b.id, b.state, b.party, b.src]).sort(),
  asks: vals(D.asks).map(a => [a.id, a.title, a.why.trim(), a.state]).sort(), stock: vals(D.stock).map(s => [s.id, s.amount]).sort(), off: vals(D.items).filter(i => i.off).map(i => i.id).sort(), supplies: vals(D.supplies).map(s => [s.stock, s.qty, s.cost, !!s.arrived]).sort(), shifts: vals(D.shifts).map(x => [x.id, x.staff_id, !!x.stop]).sort(), rota: vals(D.rota).map(r => [r.id, r.shift]).sort(),
});
const line = () => { const i = pick(vals(D.items)); return { k: uid(), id: i.id, q: 1 + rnd(3) }; };
const setm = () => ({ k: uid(), id: 'set', q: 1, parts: [pick(vals(D.items).filter(i => i.cat === 'Starters')).id, pick(vals(D.items).filter(i => /Curries|Mossala/.test(i.cat))).id, pick(vals(D.items).filter(i => /Nan Breads/.test(i.grp))).id] });
const open = () => vals(D.sittings).filter(s => !s.closed), SKIP = {}, any = m => { if (!m.size) throw SKIP; return pick(vals(m)); };
const make = {
  seat: () => ({ id: uid(), tables: [1 + rnd(24)], party: 1 + rnd(4), name: '' }), move: () => ({ sitting: any(D.sittings).id, tables: [1 + rnd(24)] }), leave: () => ({ sitting: any(D.sittings).id }),
  order: () => { const type = pick(['table', 'table', 'table', 'collection', 'delivery']), s = pick(open()); const lines = Array.from({ length: 1 + rnd(rnd(4) ? 4 : 9) }, () => rnd(5) ? line() : setm()); return type === 'table' ? { id: uid(), type, sitting: (s || { id: uid() }).id, lines } : { id: uid(), type, name: 'Sam', phone: '07700900111', addr: '1 High St', src: 'Phone', lines }; },
  status: () => ({ order: any(D.orders).id, to: pick(['new', 'cooking', 'ready', 'done', 'done']) }), driver: () => ({ order: any(D.orders).id, driver: pick(['Dan', '']) }), void: () => { const o = any(D.orders); return { order: o.id, k: pick(o.lines || [{ k: uid() }]).k }; }, unsend: () => ({ order: any(D.orders).id }),
  disc: () => rnd(2) ? { sitting: any(D.sittings).id, pct: pick([0, 10, 50]) } : { order: any(D.orders).id, pct: 10 },
  pay: () => { const s = rnd(2) && pick(open()), o = s ? null : any(D.orders), due = s ? owedSitting(D, s) : o.lines ? owedOrder(D, o) : 100; return { id: uid(), how: pick(['card', 'cash']), amt: rnd(3) ? due : Math.ceil(due / 2), ...(s ? { sitting: s.id } : { order: o.id }) }; },
  unpay: () => ({ id: any(D.payments).id }), refund: () => ({ id: uid(), payment: any(D.payments).id, amt: 1 + rnd(900) }),
  book: () => ({ id: uid(), day: '2027-02-0' + (1 + rnd(8)), time: 1080 + rnd(200), name: 'Lee', phone: '07700900222', party: 1 + rnd(12), note: '', ...(rnd(3) ? {} : { state: 'waiting' }) }), clock: () => ({ id: uid(), on: !!rnd(2), ...(rnd(2) ? { staff: fid } : {}) }), bookstate: () => ({ id: any(D.bookings).id, state: pick(['cancelled', 'booked', 'noshow']) }),
  soldout: () => ({ id: any(D.items).id, off: !!rnd(2) }), count: () => ({ id: any(D.stock).id, amount: rnd(40) }), stockline: () => ({ ...any(D.stock), cost: pick([0, 150]) }), supply: () => ({ id: uid(), stock: any(D.stock).id, qty: 20, cost: 100 }), arrive: () => ({ id: any(D.supplies).id }),
  ask: () => { const p = any(D.payments); return rnd(2) ? { id: 'timeoff:' + uid(), kind: 'timeoff', title: 'Day off', data: { day: '2027-01-05' } } : { id: 'refund:' + uid(), kind: 'refund', title: 'Refund', data: { payment: p.id, amt: 50 } }; },
  answer: () => ({ id: (pick(vals(D.asks).filter(a => a.state === 'open')) || { id: 'idea:' + rnd(9) }).id, ok: !!rnd(3), title: 'x' }),
};
const kinds = [...Object.keys(make), 'order', 'order', 'pay', 'seat', 'answer', 'status'];
for (let n = 0; n < (+process.env.N || 500); n++) {
  const kind = pick(kinds), who = rnd(3) ? floor : boss, next = await load(); let a; try { a = make[kind](); } catch (e) { if (e !== SKIP) throw e; continue; } let mine = null, theirs = null;
  if (kind === 'refund' && !D.payments.has(a.payment)) continue;
  const me = { id: who.id, role: who.role };
  try { apply(next, { uid: uid(), kind, a: structuredClone(a) }, me, Date.now()); } catch (e) { if (!e.rule) throw e; mine = e.message; }
  const id = uid(); try { await db.rpc(owner, 'act', { k: who.token, uid: id, kind, a }); if (!rnd(6)) await db.rpc(owner, 'act', { k: who.token, uid: id, kind, a }); } catch (e) { theirs = e.message; }
  assert.equal(!!mine, !!theirs, `${n} ${kind} ${JSON.stringify(a)}\nscreen: ${mine}\ndatabase: ${theirs}`);
  const real = await load(); (seen[kind] ||= [0, 0])[mine ? 1 : 0]++;
  if (!mine) { const x = shape(next), y = shape(real); for (const k in y) { const X = JSON.stringify(x[k]), Y = JSON.stringify(y[k]), at = Math.max(0, [...X].findIndex((c, i) => c !== Y[i]) - 200); assert.ok(X === Y, `${n} ${kind} ${JSON.stringify(a)} by ${who.role}: ${k}\nscreen:   ${X.slice(at, at + 400)}\ndatabase: ${Y.slice(at, at + 400)}`); } } mine ? refused++ : agreed++;
  D = real;
}
for (let i = 0; i < 10; i++) await db.rpc(owner, 'unlock', { pin: '9999' }); assert.match((await db.rpc(owner, 'unlock', { pin: '1234' })).error, /Too many/);
const today = workday(Date.now()), rep = await db.rpc(owner, 'report', { k: boss.token, d1: today, d2: today }), cs = await db.rpc(owner, 'customers', { k: floor.token });
assert.ok(rep.orders.length && rep.payments.length && cs[0].visits > 0); console.log({ agreed, refused, seen, customer: cs[0], order: rep.orders[0] });
await db.pool.end();
