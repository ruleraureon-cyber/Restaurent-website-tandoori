// The whole system on this computer, with no internet: node --experimental-default-type=module manage-db/test/serve.mjs
// Then open http://localhost:8138/manage/?api=1 . Sign-in, database and assistant are stand-ins with test data only.
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, normalize } from 'node:path'; import { randomUUID } from 'node:crypto'; import { fresh } from './db.mjs';
const db = await fresh(process.env.DB || 'cottage_live'), src = new URL('../../src/', import.meta.url).pathname, port = +(process.env.PORT || 8138);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png' };
const pws = new Map(), toks = new Map(); let down = false;
const grant = id => { const a = randomUUID(); toks.set(a, id); return { access_token: a, refresh_token: a, expires_in: 3600 }; };
// Plays the model's part: turns a few known sentences into tool calls, so the browser's side of the conversation is tested
function model(ms) {
  const last = ms.at(-1).content, use = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'toolu_' + randomUUID(), name, input }] }), say = text => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }] });
  if (Array.isArray(last) && last[0]?.type === 'tool_result') return say('Result: ' + last.map(r => r.content).join(' ').slice(0, 300));
  const t = typeof last === 'string' ? last : last.map(b => b.text || '').join(' ');
  if (/look/.test(t)) return use('look', { section: 'approvals' });
  if (/busy/.test(t)) return use('change', { changes: [{ kind: 'settings', details: { busy: true } }] });
  if (/bad/.test(t)) return use('change', { changes: [{ kind: 'soldout', details: { id: 'nothing', off: true } }] });
  if (/file/.test(t)) return use('make_file', { format: 'pdf', title: 'Menu', sections: [{ section: 'menu' }] });
  return say('Hello.');
}
http.createServer(async (q, s) => {
  const out = (n, j) => { s.writeHead(n, { 'content-type': 'application/json' }); s.end(j === undefined ? '' : JSON.stringify(j)); }, u = new URL(q.url, 'http://x'), p = u.pathname; let raw = ''; for await (const c of q) raw += c; const b = raw && p !== '/' ? JSON.parse(raw) : {}, me = toks.get((q.headers.authorization || '').slice(7));
  if (p === '/test/down') { down = b.down; return out(200, {}); } if (down && /^\/(auth|rest|functions)/.test(p)) return s.destroy();
  if (p.startsWith('/auth/v1/')) {
    if (p.endsWith('signup')) { if (pws.has(b.email)) return out(422, { msg: 'User already registered' }); const id = await db.user(b.email); pws.set(b.email, [b.password, id]); return out(200, grant(id)); }
    if (p.endsWith('token')) { if (u.searchParams.get('grant_type') === 'password') { const w = pws.get(b.email); return w && w[0] === b.password ? out(200, grant(w[1])) : out(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }); } const id = toks.get(b.refresh_token); return id ? out(200, grant(id)) : out(400, { msg: 'Invalid Refresh Token' }); }
    return out(200, {});
  }
  if (p.startsWith('/rest/v1/rpc/')) { if (!me) return out(401, { message: 'JWT expired' }); try { return out(200, await db.rpc(me, p.slice(13), b)); } catch (e) { return out(e.code === '42501' || /^28/.test(e.code) ? 403 : 400, { code: e.code, message: e.message }); } }
  if (p === '/functions/v1/assistant') { if (process.env.NOKEY) return out(503, { code: 'nokey', error: 'The assistant is not connected yet.' }); try { await db.rpc(me, 'assist_check', { k: b.k }); } catch (e) { return out(403, { error: e.message }); } return out(200, model(b.messages)); }
  try { const f = normalize(src + p + (p.endsWith('/') ? 'index.html' : '')); if (!f.startsWith(src)) throw 0; const d = await readFile(f); s.writeHead(200, { 'content-type': TYPES[extname(f)] || 'text/plain' }); s.end(d); } catch { out(404); }
}).listen(port, () => console.log('ready ' + port));
