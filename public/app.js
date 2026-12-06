const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = async (p, o = {}) => { const r = await fetch('/api' + p, { headers: { 'content-type': 'application/json' }, ...o, body: o.body && JSON.stringify(o.body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) { if (j.error === 'Server not configured') { const h = await fetch('/api/health').then(x => x.json()).catch(() => ({})); throw new Error('Setup incomplete. Missing in Vercel: ' + ((h.ticketsMissing || []).join(', ') || 'unknown') + '. Add them, then redeploy.'); } throw new Error(j.error || `Request failed (${r.status})`); } return j; };
let C, ME, timer;
const GROUPS = [['Palm Beach', ['home', 'about', 'departments', 'media']], ['Studio', ['news', 'careers', 'staff']], ['Community', ['community']], ['Help & safety', ['support', 'legal']]];
const NAV = GROUPS.flatMap(g => g[1]);
const label = { home: 'Home', about: 'About', departments: 'Departments', media: 'Media', news: 'News & updates', community: 'Community', staff: 'Staff', careers: 'Careers', support: 'Support', legal: 'Legal' };

// ----- tropical scene: layered SVG + CSS (transform/opacity only), no ASCII -----
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WAVE = 'M0 60Q75 20 150 60T300 60T450 60T600 60T750 60T900 60T1050 60T1200 60V120H0Z';
const wave = c => `<svg class="wave ${c}" viewBox="0 0 1200 120" preserveAspectRatio="none"><path d="${WAVE}"/></svg>`;
const ANG = [-50, -22, 8, 38, 66], LEAF = 'M120 120C100 70 40 55 -25 98C40 80 90 98 120 120Z';
const fronds = () => ANG.map((a, i) => `<g transform="rotate(${a} 120 120)"><path class="fr" style="animation-delay:${-i * .7}s" fill="${i % 2 ? '#34d98f' : '#139468'}" d="${LEAF}"/></g>`).join('');
const palm = c => `<svg class="palm ${c}" viewBox="-60 0 360 330"><path d="M110 330C104 262 112 192 120 124" stroke="#0a3a2c" stroke-width="10" stroke-linecap="round" fill="none"/>${fronds()}<g transform="translate(240 0) scale(-1 1)">${fronds()}</g><circle cx="115" cy="128" r="5" fill="#06271d"/><circle cx="126" cy="130" r="5" fill="#06271d"/></svg>`;
const heroScene = () => `<div class="scene" aria-hidden="true"><div class="layer" style="--k:-18"><div class="sun"></div></div>${Array.from({ length: 16 }, (_, i) => `<i class="fly" style="--x:${(i * 61) % 100}%;--d:${8 + i % 6 * 2}s;--s:${-i * 1.7}s;--z:${3 + i % 3}px"></i>`).join('')}${wave('w3')}<div class="layer" style="--k:22">${palm('pl')}${palm('pm')}${palm('pr')}</div>${wave('w2')}${wave('w1')}</div>`;
function reveal(el) { // headings rise in word by word
  if (!el || reduce) return; const t = el.textContent; el.setAttribute('aria-label', t);
  el.innerHTML = t.split(' ').map((w, i) => `<span class="w" style="animation-delay:${i * 70}ms" aria-hidden="true">${esc(w)}</span>`).join(' ');
}
function parallax() {
  const h = $('.hero'); if (!h || reduce) return; let raf;
  h.onpointermove = e => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const r = h.getBoundingClientRect(); h.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5) * 2); h.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5) * 2); }); };
}

const legalDraft = '<div class="note">Draft for legal review. These documents describe how this site actually works, but they are not legal advice. Have a qualified attorney review them, and fill in the bracketed details, before launch.</div>';
const LEGAL = {
  privacy: `<h2>Privacy policy</h2>${legalDraft}<p>Controller: Summit Interactive, [registered address], contact [privacy email]. Last updated: [date].</p>
<h2>What we collect</h2><ul><li><b>Discord login:</b> when you log in to use Support, we receive your Discord user ID, display name and avatar. We do not receive your email or password.</li><li><b>Tickets:</b> the subject and messages you send, timestamps, and the replies from staff.</li><li><b>Session cookie:</b> one strictly necessary cookie that keeps you logged in (7 days).</li><li><b>Server logs:</b> IP address and request data kept by our host for security and abuse prevention for [retention period].</li></ul>
<h2>How tickets work</h2><p>Each ticket is copied into a thread in our private Discord server so staff can answer it, and replies there sync back to the website. Discord processes this data under its own privacy policy. The site is hosted on Vercel and ticket data is stored in an Upstash Redis database ([region]), both acting as our service providers. Only people with our configured staff role can see ticket threads.</p>
<h2>Why we use it</h2><p>To run support (performance of a service you asked for) and to keep the community safe (legitimate interests). We do not sell personal data or use it for advertising.</p>
<h2>Retention and your rights</h2><p>Tickets are kept for [retention period] after closing, then deleted. Depending on where you live (for example under GDPR/UK GDPR or US state laws such as CCPA), you may request access, correction, deletion or a copy of your data, and object to processing. Contact [privacy email]. You may also complain to your local data protection authority.</p>
<h2>Children</h2><p>Roblox has many young players. You must be 13 or older (or the minimum age in your country) to create a support ticket. We do not knowingly collect data from younger children; if you believe we have, contact us and we will delete it. [Counsel: confirm COPPA/age-gating approach.]</p>
<h2>International transfers</h2><p>Discord and our hosting providers may process data in the United States. [Counsel: confirm transfer mechanism, e.g. SCCs.]</p>`,
  terms: `<h2>Terms of service</h2>${legalDraft}<p>By using this website you agree to these terms. Last updated: [date].</p>
<h2>Use of the site</h2><ul><li>Use Support honestly. Do not spam, harass staff, or upload unlawful content.</li><li>You are responsible for activity on your Discord account.</li><li>We may close tickets, remove content or restrict access for misuse.</li></ul>
<h2>Support decisions</h2><p>Staff decisions on moderation and appeals are final unless stated otherwise.</p>
<h2>Intellectual property and affiliation</h2><p>Palm Beach, FL and Summit Interactive branding belong to Summit Interactive. Roblox is a trademark of Roblox Corporation. Real agency names, vehicles and liveries shown (such as FHP or West Palm Beach Police) are used for fictional roleplay and imply no affiliation or endorsement. [Counsel: review trademark use.]</p>
<h2>Liability</h2><p>The site is provided "as is" to the extent permitted by law. Nothing here limits rights you have under mandatory consumer law. [Counsel: governing law and venue.]</p>`,
  cookies: `<h2>Cookie policy</h2>${legalDraft}
<ul><li><b>pb_session</b> (strictly necessary): keeps you logged in after Discord login. 7 days. First-party, HTTP-only.</li><li><b>pb_state</b> (strictly necessary): protects the login flow against forgery. 10 minutes.</li><li><b>Local storage "pb_notice"</b>: remembers that you dismissed the cookie notice.</li></ul>
<p>We do not use advertising, analytics or tracking cookies. If we add any later, we will ask for your consent first and update this page. Fonts load from Google Fonts, which receives your IP address; [Counsel: consider self-hosting fonts for GDPR].</p>`
};

const pages = {
  home: () => `<section class="hero"><div class="stage"><div class="art" aria-hidden="true"><div class="world"><div class="sunwrap"><div class="sun"></div></div><div class="ground"><div class="grid3d"></div></div>${palm('pl')}${palm('pr')}<i class="beam red"></i><i class="beam blue"></i></div><img class="mark" src="/img/logo.png" alt=""></div><div class="copy"><small>Summit Interactive presents</small><h1>Live the Florida roleplay life</h1><p>Patrol the highway, answer the call, or just cruise South Florida. Palm Beach, FL is a community-driven roleplay game on Roblox.</p><div class="row"><a class="btn pri" href="${esc(C.community.roblox)}" rel="noopener">Play on Roblox</a><a class="btn" href="#about">About the game</a></div></div></div></section>
<div class="wrap"><div class="page-h"><h1>Departments</h1></div><div class="grid">${C.departments.slice(0, 4).map(dep).join('')}</div></div>
<div class="wrap"><div class="page-h"><h1>Latest</h1></div><div class="stack">${C.announcements.slice(0, 2).map(ann).join('')}</div></div>`,
  about: () => head('About', 'A game by Summit Interactive') + `<div class="card"><p>Palm Beach, FL puts you in a sun-bleached slice of South Florida: sunset boulevards, causeways, and neighborhoods that never quite sleep. Choose a career, join a department, and build your own story.</p></div>`,
  departments: () => head('Departments', 'Pick a career and apply through Discord.') + `<div class="grid">${C.departments.map(dep).join('')}</div>`,
  media: () => head('Media', 'Screenshots from the game.') + `<div class="grid">${C.media.map(m => `<figure class="card shot"><img loading="lazy" src="${esc(m.src)}" alt="${esc(m.caption)}"><p>${esc(m.caption)}</p></figure>`).join('')}</div>`,
  news: () => head('News & updates', 'Announcements from the team.') + `<div class="stack">${C.announcements.map(ann).join('') || '<p>No posts yet.</p>'}</div>`,
  community: () => head('Community', C.community.blurb) + `<a class="btn pri" href="${esc(C.community.discord)}" rel="noopener">Join the Discord</a> <a class="btn" href="${esc(C.community.roblox)}" rel="noopener">Play on Roblox</a>`,
  staff: sub => teamPage(sub),
  careers: () => head('Careers', 'Help build Palm Beach, FL.') + `<div class="grid">
<div class="card"><small>Now hiring</small><h3>Developers</h3><p>We're looking for developers to build maps and builds for Palm Beach, FL. Work is paid per project, so you take on what fits your schedule.</p></div>
<div class="card"><small>Pay</small><div class="price">$20</div><p><b>per map or build.</b> Pay can fluctuate depending on the size, complexity and quality of the work. The amount is agreed with you before you start each project.</p></div>
<div class="card"><small>How to apply</small><h3>Three steps</h3><p>1. Open a support ticket titled "Developer application".<br>2. Include examples of your work.<br>3. Our team replies in the ticket.</p><div class="row" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px"><a class="btn pri" href="#support">Apply with a ticket</a><a class="btn" href="${esc(C.community.discord)}" rel="noopener">Join the Discord</a></div></div></div>`,
  legal: (sub = 'privacy') => head('Legal', 'How we handle your data and what the rules are.') + `<div class="tabs">${['privacy', 'terms', 'cookies'].map(k => `<a href="#legal/${k}" class="${k === sub ? 'on' : ''}">${{ privacy: 'Privacy', terms: 'Terms', cookies: 'Cookies' }[k]}</a>`).join('')}</div><div class="legal">${LEGAL[sub] || LEGAL.privacy}</div>`,
};
const head = (t, s) => `<div class="page-h"><h1>${t}</h1><p>${esc(s)}</p></div>`;
const dep = d => `<div class="card"><h3>${esc(d.name)}</h3><p>${esc(d.blurb)}</p></div>`;
const ann = a => `<article class="card"><small>${esc(a.tag)} · ${esc(a.date)}</small><h3>${esc(a.title)}</h3><p>${esc(a.body)}</p></article>`;

const slug = d => String(d).toLowerCase().replace(/[^a-z0-9]+/g, '-');
const DEPT_BLURB = { Management: "Summit Interactive's leaders", Developers: 'The people who build maps, builds and systems', Moderation: 'Keeping Palm Beach, FL safe and fair' };
const tenure = since => { const m = /^(\d{4})-(\d{2})/.exec(since || ''), now = new Date(); if (!m) return ''; const n = (now.getFullYear() - +m[1]) * 12 + now.getMonth() + 1 - +m[2]; if (n < 0) return ''; const y = Math.floor(n / 12), mo = n % 12, pl = (v, u) => `${v} ${u}${v === 1 ? '' : 's'}`; return 'On the team for ' + (y ? pl(y, 'year') + (mo ? ', ' + pl(mo, 'month') : '') : pl(mo || 1, 'month')); };
const member = s => `<article class="card member"><div class="top">${s.avatar ? `<img src="${esc(s.avatar)}" alt="">` : `<div class="av">${esc((s.name || '?')[0])}</div>`}<div><h3>${esc(s.name || s.discordId)}</h3><b class="role">${esc(s.role)}</b>${tenure(s.since) ? `<span class="ten">${tenure(s.since)}</span>` : ''}</div></div>${s.desc ? `<p>${esc(s.desc)}</p>` : ''}</article>`;
function teamPage(sub) {
  const by = {}; C.staff.forEach(m => (by[m.dept || 'Team'] ??= []).push(m)); const ds = Object.keys(by), pick = ds.filter(d => !sub || slug(d) === sub), n = C.staff.length, ppl = k => `${k} ${k === 1 ? 'person' : 'people'}`;
  return `<div class="page-h"><small class="eyebrow">Summit Interactive</small><h1>Meet the team</h1><p>The people who build, run and look after Palm Beach, FL. ${ppl(n)} across ${ds.length} ${ds.length === 1 ? 'department' : 'departments'}.</p></div>
<div class="tabs"><a href="#staff" class="${!sub ? 'on' : ''}">All <span>${n}</span></a>${ds.map(d => `<a href="#staff/${slug(d)}" class="${sub === slug(d) ? 'on' : ''}">${esc(d)} <span>${by[d].length}</span></a>`).join('')}</div>
${pick.map(d => `<section class="dept"><div class="dh"><div><h2>${esc(d)}</h2><p>${esc((C.teamDepts || {})[d] || DEPT_BLURB[d] || '')}</p></div><span>${ppl(by[d].length)}</span></div><div class="grid2">${by[d].map(member).join('')}</div></section>`).join('')}`;
}

// ----- support + admin -----
async function support(el) {
  if (!ME) return el.innerHTML = `<div class="wrap">${head('Support', 'Log in with Discord so only you can see your tickets.')}<a class="btn pri" href="/auth/login">Log in with Discord</a><p class="note">We only receive your Discord ID, name and avatar. See the <a href="#legal/privacy">privacy policy</a>. Tickets are answered by our staff.</p></div>`;
  el.innerHTML = `<div class="wrap">${head('Support', 'Open a ticket and our staff team will reply.')}<div class="card"><form id="nt"><label>Subject<input name="subject" maxlength="80" required></label><label>What do you need help with?<textarea name="message" maxlength="2000" required></textarea></label><p class="note">Do not include passwords or payment details. Messages are shared with our staff through Discord.</p><button class="pri">Open ticket</button> <span id="err"></span></form></div><h2 style="margin:36px 0 14px;font-size:34px">Your tickets</h2><div id="list" class="stack"></div><div id="open"></div></div>`;
  $('#nt').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target), b = e.target.querySelector('button'); b.disabled = true; $('#err').textContent = 'Sending…'; try { const t = await api('/tickets', { method: 'POST', body: Object.fromEntries(f) }); e.target.reset(); list(t.id); } catch (x) { $('#err').textContent = x.message; } b.disabled = false; };
  list(); 
}
async function list(openId, all) {
  const L = $('#list'); if (!L) return; let ts;
  try { ts = await api('/tickets' + (all ? '?all=1' : '')); } catch (x) { L.innerHTML = `<p class="note">${esc(x.message)}</p>`; return; }
  L.innerHTML = ts.map(t => `<div class="tk" data-id="${t.id}"><span>${esc(t.subject)}${all ? ' · ' + esc(t.userName) : ''}</span><span class="st ${t.status}">${t.status}</span></div>`).join('') || '<p>No tickets yet.</p>';
  L.querySelectorAll('.tk').forEach(n => n.onclick = () => openTicket(n.dataset.id));
  if (openId) openTicket(openId);
}
async function openTicket(id) {
  clearInterval(timer);
  const draw = async () => { const t = await api('/tickets/' + id), box = $('#open'); if (!box) return clearInterval(timer);
    const typing = $('#reply') && document.activeElement === $('#reply'), keep = $('#reply')?.value || '';
    box.innerHTML = `<div class="card rise" style="margin-top:22px"><h3>${esc(t.subject)} <span class="st ${t.status}">${t.status}</span></h3><div class="msgs">${t.messages.map(m => `<div class="m ${m.from}"><b>${esc(m.author)}</b>${esc(m.text)}</div>`).join('')}</div>
    ${t.status === 'open' ? `<textarea id="reply" placeholder="Write a message"></textarea><button class="pri" id="send">Send</button> ` : '<p>This ticket is closed.</p>'}
    ${t.status === 'open' ? '<button id="close">Mark as resolved</button>' : ME.staff ? '<button id="reo">Reopen</button>' : ''}<span id="err2"></span></div>`;
    if ($('#reply')) { $('#reply').value = keep; if (typing) $('#reply').focus(); }
    const m = box.querySelector('.msgs'); m.scrollTop = m.scrollHeight;
    const act = (sel, fn) => { if ($(sel)) $(sel).onclick = async () => { $(sel).disabled = true; try { await fn(); await draw(); list(); } catch (x) { $('#err2').textContent = x.message; $(sel).disabled = false; } }; };
    act('#send', () => api(`/tickets/${id}/messages`, { method: 'POST', body: { text: $('#reply').value } }));
    act('#close', () => api(`/tickets/${id}/status`, { method: 'POST', body: { status: 'closed' } }));
    act('#reo', () => api(`/tickets/${id}/status`, { method: 'POST', body: { status: 'open' } })); };
  await draw(); timer = setInterval(() => document.hidden || draw().catch(() => {}), 4000);
}
async function admin(el) {
  if (!ME?.staff) return el.innerHTML = `<div class="wrap">${head('Admin', 'Staff only.')}<a class="btn" href="/auth/login">Log in with Discord</a></div>`;
  el.innerHTML = `<div class="wrap">${head('Admin dashboard', 'Manage tickets and site content.')}<h2 style="font-size:34px;margin-bottom:12px">All tickets</h2><div id="list" class="stack"></div><div id="open"></div>
  ${ME.admin ? `<h2 style="font-size:34px;margin:40px 0 8px">Site content</h2><p class="note">Edit announcements, media, departments, staff (use Discord IDs) and community links. Keep valid JSON, then save.</p><textarea id="cj" style="min-height:420px;font-family:ui-monospace,monospace;font-size:13px"></textarea><button class="pri" id="sv">Save content</button> <span id="msg"></span>` : ''}</div>`;
  list(null, true);
  if (ME.admin) { const c = await api('/content'); c.staff.forEach(s => { delete s.avatar; }); $('#cj').value = JSON.stringify(c, null, 2);
    $('#sv').onclick = async () => { try { await api('/admin/content', { method: 'PUT', body: JSON.parse($('#cj').value) }); C = await api('/content'); $('#msg').textContent = 'Saved'; } catch (x) { $('#msg').textContent = x.message; } }; }
}

// ----- router -----
async function route() {
  clearInterval(timer);
  const [p0, sub] = (location.hash.slice(1) || 'home').split('/'); const p = p0 === 'admin' ? 'admin' : NAV.includes(p0) ? p0 : 'home';
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.p === p));
  const v = $('#view'); $('#side').classList.remove('open');
  if (p === 'support') await support(v); else if (p === 'admin') await admin(v);
  else v.innerHTML = p === 'home' ? pages.home() : `<div class="wrap">${pages[p](sub)}</div>`;
  scrollTo(0, 0); if (p !== 'home') v.focus({ preventScroll: true });
  reveal(v.querySelector('h1'));
  if (p === 'home') parallax();
  if (!reduce && 'IntersectionObserver' in window) { // cards rise into view as you scroll
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const t = e.target; t.classList.add('in'); io.unobserve(t); t.addEventListener('transitionend', () => { t.style.transitionDelay = ''; }, { once: true }); } }), { threshold: .12 });
    v.querySelectorAll('.card,.dept').forEach((el, i) => { el.style.transitionDelay = (i % 3) * 80 + 'ms'; el.classList.add('rv'); io.observe(el); });
  }
}

(async () => {
  C = { announcements: [], media: [], departments: [], staff: [], community: { discord: '#', roblox: '#', blurb: '' } }; let bad = false;
  try { C = await api('/content'); } catch { bad = true; }
  try { ME = await api('/me'); } catch { ME = null; }
  const link = p => `<a href="#${p}" data-p="${p}">${label[p] || 'Admin'}</a>`;
  $('#nav').innerHTML = GROUPS.concat(ME?.staff ? [['Staff only', ['admin']]] : []).map(([g, ps]) => `<p class="grp">${g}</p>${ps.map(link).join('')}`).join('');
  $('#who').innerHTML = ME ? `${esc(ME.name)} <button id="lo">Log out</button>` : '<a class="btn" href="/auth/login">Log in</a>';
  if (ME) $('#lo').onclick = async () => { await fetch('/auth/logout', { method: 'POST' }); location.reload(); };
  $('#burger').onclick = () => $('#side').classList.toggle('open');
  
  if (!localStorage.getItem('pb_notice')) { $('#cookie').hidden = false; $('#ck-ok').onclick = () => { localStorage.setItem('pb_notice', '1'); $('#cookie').hidden = true; }; }
  addEventListener('hashchange', route); await route();
  if (bad) $('#view').insertAdjacentHTML('afterbegin', '<div class="note" style="margin:16px 32px">Some content could not be loaded. Please refresh in a moment.</div>');
})();
