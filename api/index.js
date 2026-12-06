import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';

const E = process.env;
const BASE = (() => { const raw = (process.env.BASE_URL || '').trim(); if (!raw) return ''; try { return new URL(/^https?:\/\//.test(raw) ? raw : 'https://' + raw).origin; } catch { return raw.replace(/[#?\/].*$/, ''); } })(); // origin only: strips any path, #hash or trailing slash
const page = (res, code, msg) => res.status(code).type('html').send(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><body style="font:16px system-ui;background:#06090c;color:#eaf1ee;display:grid;place-items:center;min-height:100vh;margin:0"><div style="max-width:460px;padding:24px"><h2>Login problem</h2><p>${msg}</p><p><a style="color:#2ecc8f" href="/#support">Back to the site</a></p></div>`);
const RU = E.KV_REST_API_URL || E.UPSTASH_REDIS_REST_URL, RT = E.KV_REST_API_TOKEN || E.UPSTASH_REDIS_REST_TOKEN;
const MISSING = ['DISCORD_BOT_TOKEN', 'DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET', 'GUILD_ID', 'TICKET_CHANNEL_ID', 'STAFF_ROLE_ID', 'BASE_URL', 'SESSION_SECRET'].filter(k => !E[k]).concat(RU && RT ? [] : ['KV_REST_API_URL/TOKEN']);
const AUTH_MISSING = ['BASE_URL', 'SESSION_SECRET', 'DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET'].filter(k => !E[k]);
const ADMINS = (E.ADMIN_IDS || '1406156834028650498').split(',').map(s => s.trim()).filter(Boolean);

// ---------- Redis (Upstash REST; works on serverless, no persistent process needed) ----------
const rp = async cmds => { const r = await fetch(RU + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + RT }, body: JSON.stringify(cmds) });
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; }); };
const r = async (...c) => (await rp([c]))[0];

const seed = () => ({
  announcements: [{ title: 'Welcome to Palm Beach, FL', date: '2026-12-03', tag: 'General', body: 'The new website is live. Edit this in the admin dashboard.' }],
  media: [{ src: '/img/g1.png', caption: 'Florida Highway Patrol on a late-night stop' }, { src: '/img/g2.png', caption: 'FHP Durango, state trooper livery' }, { src: '/img/g3.png', caption: 'West Palm Beach Police Explorer' }],
  departments: [{ name: 'Highway Patrol', blurb: 'State troopers covering highways and open roads.' }, { name: 'West Palm Beach Police', blurb: 'City patrol, traffic enforcement and calls for service.' }, { name: "Sheriff's Office", blurb: 'County patrol, warrants and court security.' }, { name: 'Civilians', blurb: 'Live, work and drive around South Florida.' }],
  staff: [{ name: 'Alex', role: 'Founder', dept: 'Management', desc: 'Founder of Summit Interactive. Leads the vision, development and community for Palm Beach, FL.', discordId: '1406156834028650498' }],
  games: [{ slug: 'palm-beach-fl', name: 'Palm Beach, FL', tags: ['Roblox', 'Roleplay'], cover: '/img/g1.png', blurb: 'Patrol the highway, answer the call, or just cruise South Florida in a community-driven roleplay game.', long: 'Palm Beach, FL puts you in a sun-bleached slice of South Florida: sunset boulevards, causeways and neighborhoods that never quite sleep. Choose a career, join a department and build your own story.', images: ['/img/g1.png', '/img/g2.png', '/img/g3.png'], play: 'https://www.roblox.com/games/REPLACE_ME' }],
  membership: { name: 'Supporter', price: '$15', period: 'month', buyUrl: 'https://cash.app/$nathan99109', desc: 'Includes the FBI team and a lot more features.', perks: ['Access to the FBI team', 'Supporter role in the Discord server', 'Help fund new maps and updates', 'Early look at announcements', 'And a lot more features'] },
  community: { discord: 'https://discord.gg/REPLACE_ME', roblox: 'https://www.roblox.com/games/REPLACE_ME', blurb: 'Join the Discord for sessions, applications and announcements.' } });
const getContent = async () => { try { return { ...seed(), ...(JSON.parse(await r('GET', 'content') || 'null') || {}) }; } catch (e) { console.error('content fallback:', e.message); return seed(); } };

// ---------- Discord REST (no gateway; bot token stays server-side) ----------
const D = async (method, path, body) => {
  const res = await fetch('https://discord.com/api/v10' + path, { method, headers: { authorization: 'Bot ' + E.DISCORD_BOT_TOKEN, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const txt = await res.text(); if (!res.ok) throw new Error(`Discord ${res.status} ${path} ${txt.slice(0, 160)}`); return txt ? JSON.parse(txt) : null; };
const clean = s => String(s).replace(/@/g, '@\u200b').slice(0, 1800);
const say = (id, content) => D('POST', `/channels/${id}/messages`, { content: clean(content), allowed_mentions: { parse: [] } });
const memo = new Map();
const cached = async (k, ttl, fn) => { const h = memo.get(k); if (h && h.exp > Date.now()) return h.v; const v = await fn(); memo.set(k, { v, exp: Date.now() + ttl }); return v; };
const isStaff = id => ADMINS.includes(id) ? true : cached('staff' + id, 60e3, async () => { const m = await D('GET', `/guilds/${E.GUILD_ID}/members/${id}`).catch(() => null); return !!m?.roles?.includes(E.STAFF_ROLE_ID); });
const discordUser = id => cached('user' + id, 36e5, async () => { const u = await D('GET', '/users/' + id).catch(() => null);
  return u ? { name: u.global_name || u.username, avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${id}/${u.avatar}.png?size=256` : null } : {}; });

// ---------- tickets: meta in t:<id>, messages in list m:<id> (atomic appends) ----------
const getT = async id => JSON.parse(await r('GET', 't:' + id) || 'null');
const putT = t => r('SET', 't:' + t.id, JSON.stringify(t));
const patch = async (id, o) => { const t = await getT(id); Object.assign(t, o); await putT(t); return t; };
const addMsg = (t, from, author, text) => { const ts = Date.now(); return rp([['RPUSH', 'm:' + t.id, JSON.stringify({ from, author, text, ts })], ['ZADD', 'tix', ts, t.id], ['ZADD', 'u:' + t.userId, ts, t.id]]); };
const msgs = async id => (await r('LRANGE', 'm:' + id, 0, -1)).map(JSON.parse);
const view = (t, messages, staff) => ({ id: t.id, subject: t.subject, status: t.status, kind: t.kind || null, userName: t.userName, messages, ...(staff ? { discordError: t.discordError || null } : {}) });

async function setStatus(t, status, by) {
  await patch(t.id, { status }); await addMsg(t, 'system', 'System', `Ticket ${status === 'closed' ? 'closed' : 'reopened'} by ${by}.`);
  if (t.threadId) { await say(t.threadId, `Ticket ${status} by ${by}.`).catch(() => {}); await D('PATCH', '/channels/' + t.threadId, { archived: status === 'closed' }).catch(() => {}); }
}
// Pull new Discord thread messages into the site (called whenever a ticket is viewed)
async function ingest(t) {
  if (!t.threadId || !(await r('SET', 'lock:' + t.id, '1', 'NX', 'EX', '4'))) return;
  const list = await D('GET', `/channels/${t.threadId}/messages?limit=50&after=${t.lastMsgId || t.threadId}`).catch(() => null);
  if (!list?.length) return;
  list.sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
  await patch(t.id, { lastMsgId: list.at(-1).id });
  for (const m of list) {
    if (m.author.bot || !(await isStaff(m.author.id))) continue;
    const name = m.member?.nick || m.author.global_name || m.author.username, c = (m.content || '').trim();
    if (c === '!close') await setStatus(t, 'closed', name);
    else if (c === '!reopen') await setStatus(t, 'open', name);
    else if (c) { await patch(t.id, { escalated: true }); await addMsg(t, 'staff', name, c.slice(0, 2000)); }
  }
}

// ---------- web ----------
const app = express();
app.set('trust proxy', 1);
const h = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(e => { console.error(e.message); req.path.startsWith('/auth/') ? page(res, 500, 'Something went wrong signing you in. Please try again.') : res.status(500).json({ error: 'Server error. Please try again.' }); });
app.get('/api/health', (req, res) => res.json({ loginMissing: AUTH_MISSING, ticketsMissing: MISSING, redirectUriToAddInDiscord: BASE + '/auth/callback', baseUrlAsSetInVercel: E.BASE_URL || null }));
app.use((req, res, next) => { const au = req.path.startsWith('/auth/'), miss = au ? AUTH_MISSING : MISSING;
  if (!miss.length || ['/api/content', '/api/me', '/api/health'].includes(req.path)) return next(); console.error('Missing env: ' + miss.join(', '));
  return au ? page(res, 500, 'Login is not set up yet. Missing settings in Vercel: ' + miss.join(', ') + '.') : res.status(500).json({ error: 'Server not configured' }); });
app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:', 'https://cdn.discordapp.com'], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], fontSrc: ['https://fonts.gstatic.com'], scriptSrc: ["'self'"], connectSrc: ["'self'"] } } }));
app.use(express.json({ limit: '50kb' })); app.use(cookieParser());
app.use('/api', h(async (req, res, next) => { // shared rate limit (works across serverless instances)
  const ip = (req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim(), k = 'rl:' + ip + ':' + Math.floor(Date.now() / 6e4);
  try { const [n] = await rp([['INCR', k], ['EXPIRE', k, 70]]); if (n > 150) return res.status(429).json({ error: 'Too many requests. Slow down.' }); } catch {} next(); }));
app.use((req, res, next) => { if (req.method === 'GET') return next(); let o = ''; try { o = new URL(req.get('origin') || '').host; } catch {} return o && o === (req.get('x-forwarded-host') || req.get('host')) ? next() : res.status(403).json({ error: 'Bad origin' }); });

const sign = v => crypto.createHmac('sha256', E.SESSION_SECRET).update(v).digest('base64url');
const setSession = (res, u) => { const p = Buffer.from(JSON.stringify({ ...u, exp: Date.now() + 7 * 864e5 })).toString('base64url'); res.cookie('pb_session', p + '.' + sign(p), { httpOnly: true, sameSite: 'lax', secure: true, maxAge: 7 * 864e5 }); };
const session = req => { const [p, s] = (req.cookies.pb_session || '').split('.'); if (!p || !s || sign(p) !== s) return null; try { const u = JSON.parse(Buffer.from(p, 'base64url')); return u.exp > Date.now() ? u : null; } catch { return null; } };
const auth = h(async (req, res, next) => { const u = session(req); if (!u) return res.status(401).json({ error: 'Log in with Discord first' }); req.user = { ...u, staff: await isStaff(u.id), admin: ADMINS.includes(u.id) }; next(); });

app.get('/auth/login', (req, res) => { const st = crypto.randomBytes(16).toString('hex'); res.cookie('pb_state', st, { httpOnly: true, sameSite: 'lax', secure: true, maxAge: 6e5 });
  res.redirect('https://discord.com/oauth2/authorize?' + new URLSearchParams({ client_id: E.DISCORD_CLIENT_ID, response_type: 'code', scope: 'identify', redirect_uri: BASE + '/auth/callback', state: st })); });
app.get('/auth/callback', h(async (req, res) => {
  if (req.query.error) return page(res, 400, 'Discord login was cancelled.');
  if (!req.query.code) return page(res, 400, 'Missing login code. Please try again.');
  if (req.query.state !== req.cookies.pb_state) return page(res, 400, 'Your login session expired or cookies are blocked. Start from the site\'s main address, allow cookies, and try again.');
  const tr = await fetch('https://discord.com/api/oauth2/token', { method: 'POST', body: new URLSearchParams({ client_id: E.DISCORD_CLIENT_ID, client_secret: E.DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code: req.query.code, redirect_uri: BASE + '/auth/callback' }) });
  const tk = await tr.json().catch(() => ({}));
  if (!tk.access_token) { console.error('token exchange failed:', tk.error, tk.error_description);
    return page(res, 400, `Discord rejected the login (${String(tk.error || tr.status).replace(/[^\w ]/g, '')}). The site owner should check the Client Secret and that the redirect URL matches exactly.`); }
  const u = await (await fetch('https://discord.com/api/users/@me', { headers: { authorization: 'Bearer ' + tk.access_token } })).json();
  if (!u.id) return page(res, 400, 'Could not read your Discord profile. Please try again.');
  setSession(res, { id: u.id, name: u.global_name || u.username, avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64` : null });
  res.redirect('/#support'); }));
app.post('/auth/logout', (req, res) => { res.clearCookie('pb_session'); res.json({ ok: true }); });
app.get('/api/me', h(async (req, res) => { const u = session(req); res.json(u ? { id: u.id, name: u.name, avatar: u.avatar, staff: await isStaff(u.id), admin: ADMINS.includes(u.id) } : null); }));
app.get('/api/content', h(async (req, res) => { const c = await getContent(); for (const s of c.staff) if (s.discordId) { const u = await discordUser(s.discordId); s.avatar = u.avatar; s.name = s.name || u.name; } res.set('Cache-Control', 'public, s-maxage=30').json(c); }));

const find = async (req, res) => { const t = await getT(req.params.id.replace(/\W/g, '')); if (!t || (t.userId !== req.user.id && !req.user.staff)) { res.status(404).json({ error: 'Ticket not found' }); return null; } return t; };
app.get('/api/tickets', auth, h(async (req, res) => {
  const ids = await r('ZREVRANGE', req.query.all && req.user.staff ? 'tix' : 'u:' + req.user.id, 0, 49); if (!ids.length) return res.json([]);
  res.json((await r('MGET', ...ids.map(i => 't:' + i))).map(JSON.parse).filter(Boolean).map(t => view(t, [], req.user.staff))); }));
app.get('/api/tickets/:id', auth, h(async (req, res) => { let t = await find(req, res); if (!t) return; await ingest(t); t = await getT(t.id); res.json(view(t, await msgs(t.id), req.user.staff)); }));
app.post('/api/tickets', auth, h(async (req, res) => {
  const subject = String(req.body.subject || '').trim().slice(0, 80), text = String(req.body.message || '').trim().slice(0, req.body.kind === 'application' ? 3800 : 2000), isApp = req.body.kind === 'application';
  if (!subject || !text) return res.status(400).json({ error: 'Add a subject and a message' });
  const mine = (await r('MGET', ...(await r('ZREVRANGE', 'u:' + req.user.id, 0, 49)).concat('x').map(i => 't:' + i))).map(JSON.parse).filter(x => x && x.status === 'open');
  if (mine.length >= 3) return res.status(429).json({ error: 'You already have 3 open tickets. Close one first.' });
  const t = { id: crypto.randomBytes(4).toString('hex'), userId: req.user.id, userName: req.user.name, subject, status: 'open', escalated: false, kind: isApp ? 'application' : undefined };
  await putT(t); await addMsg(t, 'user', req.user.name, text);
  const note = { content: `<@&${E.STAFF_ROLE_ID}> New ${isApp ? 'application' : 'ticket'}`, embeds: [{ color: 0xff2d7a, title: clean(subject).slice(0, 250), description: clean(text), fields: [{ name: 'User', value: `${clean(req.user.name)} (${req.user.id})` }, { name: 'Handling', value: 'Reply in this thread. Use !close or !reopen to manage it.' }] }], allowed_mentions: { roles: [E.STAFF_ROLE_ID] } };
  const tname = `ticket-${t.id}-${req.user.name}`.slice(0, 90);
  try { // text channel -> public thread; forum channel -> forum post; thread failure -> plain channel message
    const ch = await D('GET', '/channels/' + E.TICKET_CHANNEL_ID);
    if (ch.type === 15) { t.threadId = (await D('POST', `/channels/${E.TICKET_CHANNEL_ID}/threads`, { name: tname, auto_archive_duration: 10080, message: note })).id; }
    else { try { t.threadId = (await D('POST', `/channels/${E.TICKET_CHANNEL_ID}/threads`, { name: tname, auto_archive_duration: 10080, type: 11 })).id; await D('POST', `/channels/${t.threadId}/messages`, note); }
      catch (e) { await D('POST', `/channels/${E.TICKET_CHANNEL_ID}/messages`, note); t.discordError = 'Thread not created (' + e.message.slice(0, 140) + '). Posted in the channel instead; reply from the dashboard.'; } }
    await putT(t);
    if (t.threadId) for (let i = 1800; i < text.length; i += 1800) await say(t.threadId, text.slice(i, i + 1800));
  } catch (e) { console.error('ticket->discord failed', e.message); t.discordError = e.message.slice(0, 200); await putT(t); await addMsg(t, 'system', 'System', 'Staff could not be notified on Discord yet. Your ticket is saved and the team can see it in the dashboard.').catch(() => {}); }
  res.json(view(await getT(t.id), await msgs(t.id))); }));
app.post('/api/tickets/:id/messages', auth, h(async (req, res) => {
  const t = await find(req, res); if (!t) return; const text = String(req.body.text || '').trim().slice(0, 2000);
  if (!text) return res.status(400).json({ error: 'Message is empty' });
  if (t.status !== 'open') return res.status(409).json({ error: 'This ticket is closed' });
  const staff = req.user.staff && t.userId !== req.user.id;
  if (staff) await patch(t.id, { escalated: true });
  await addMsg(t, staff ? 'staff' : 'user', req.user.name, text);
  if (t.threadId) await say(t.threadId, `**${req.user.name}${staff ? ' (staff, via web)' : ''}:** ${text}`).catch(() => {});
  res.json(view(await getT(t.id), await msgs(t.id))); }));
app.post('/api/tickets/:id/status', auth, h(async (req, res) => {
  const t = await find(req, res); if (!t) return; const s = req.body.status;
  if (!(s === 'closed' || (s === 'open' && req.user.staff))) return res.status(403).json({ error: 'Only staff can reopen tickets' });
  await setStatus(t, s, req.user.name); res.json(view(await getT(t.id), await msgs(t.id))); }));
app.put('/api/admin/content', auth, h(async (req, res) => { if (!req.user.admin) return res.status(403).json({ error: 'Admins only' });
  const c = req.body; if (!c || !['announcements', 'media', 'departments', 'staff'].every(k => Array.isArray(c[k])) || typeof c.community !== 'object') return res.status(400).json({ error: 'Invalid content shape' });
  await r('SET', 'content', JSON.stringify(c)); res.json({ ok: true }); }));

app.post('/api/admin/discord-check', auth, h(async (req, res) => { if (!req.user.staff) return res.status(403).json({ error: 'Staff only' });
  try { const ch = await D('GET', '/channels/' + E.TICKET_CHANNEL_ID); if (ch.type !== 15) await say(E.TICKET_CHANNEL_ID, 'Connection test from the Palm Beach website. You can delete this message.'); res.json({ ok: true, channel: ch.name, type: ch.type === 15 ? 'forum' : 'text' }); }
  catch (e) { res.json({ ok: false, error: e.message.slice(0, 300) }); } }));

// ---------- memberships: manual CashApp payments, Discord DMs the buyer their due date ----------
const addMonth = ts => { const d = new Date(ts), day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.getTime(); };
const dmUser = async (id, content) => { const ch = await D('POST', '/users/@me/channels', { recipient_id: id }); await D('POST', `/channels/${ch.id}/messages`, { content: content.slice(0, 1900), allowed_mentions: { parse: [] } }); };
const payLine = (due, c) => { const u = Math.floor(due / 1000), tag = String(c.buyUrl || '').split('/').pop(); return `Your next ${c.name || 'Supporter'} payment is due <t:${u}:F> (<t:${u}:R>). Payments are not automatic, so please send ${c.price || '$15'} on CashApp${tag ? ' (' + tag + ')' : ''} by then to keep your membership.`; };
const getMem = async id => JSON.parse(await r('GET', 'mem:' + id) || 'null');
app.post('/api/membership/claim', auth, h(async (req, res) => {
  const id = req.user.id, now = Date.now(); let m = await getMem(id);
  if (m && ['pending', 'active'].includes(m.status) && m.dueAt - now > 5 * 864e5) return res.json({ already: true, dueAt: m.dueAt, status: m.status });
  m = { userId: id, name: req.user.name, status: 'pending', claimedAt: now, dueAt: addMonth(m && m.dueAt > now ? m.dueAt : now), r3: false, rd: false };
  await rp([['SET', 'mem:' + id, JSON.stringify(m)], ['ZADD', 'mem', m.dueAt, id]]);
  const c = (await getContent()).membership || {}; let dmSent = true;
  try { await dmUser(id, `Hi ${req.user.name}! Thanks for supporting Palm Beach, FL. A staff member will confirm your payment shortly.\n` + payLine(m.dueAt, c)); } catch (e) { dmSent = false; console.error('membership DM failed', e.message); }
  res.json({ ok: true, dueAt: m.dueAt, dmSent }); }));
app.get('/api/admin/memberships', auth, h(async (req, res) => { if (!req.user.staff) return res.status(403).json({ error: 'Staff only' });
  const ids = await r('ZRANGE', 'mem', 0, -1); res.json(ids.length ? (await r('MGET', ...ids.map(i => 'mem:' + i))).map(JSON.parse).filter(Boolean) : []); }));
app.post('/api/admin/memberships/:id', auth, h(async (req, res) => { if (!req.user.staff) return res.status(403).json({ error: 'Staff only' });
  const id = req.params.id.replace(/\W/g, ''), m = await getMem(id), st = req.body.status; if (!m) return res.status(404).json({ error: 'Not found' }); if (!['active', 'lapsed'].includes(st)) return res.status(400).json({ error: 'Bad status' });
  m.status = st; if (st === 'active') { m.r3 = false; m.rd = false; } await r('SET', 'mem:' + id, JSON.stringify(m));
  if (st === 'active') dmUser(id, 'Your Supporter payment was confirmed. Thank you!\n' + payLine(m.dueAt, (await getContent()).membership || {})).catch(() => {});
  res.json(m); }));
app.get('/api/cron/reminders', h(async (req, res) => { // called daily by Vercel Cron
  if (!E.CRON_SECRET || req.get('authorization') !== 'Bearer ' + E.CRON_SECRET) return res.status(401).json({ error: 'Unauthorized' });
  const now = Date.now(), c = (await getContent()).membership || {}; let sent = 0;
  for (const id of await r('ZRANGEBYSCORE', 'mem', '-inf', now + 3 * 864e5)) { const m = await getMem(id); if (!m || !['pending', 'active'].includes(m.status)) continue;
    const due = m.dueAt <= now; if (due ? m.rd : m.r3) continue;
    try { await dmUser(id, (due ? 'Your Supporter payment is due today. ' : 'Friendly reminder: your Supporter payment is coming up. ') + payLine(m.dueAt, c)); m[due ? 'rd' : 'r3'] = true; await r('SET', 'mem:' + id, JSON.stringify(m)); sent++; } catch (e) { console.error('reminder failed', e.message); } }
  res.json({ sent }); }));

export default app;
