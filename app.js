'use strict';
{
// ---------- helpers ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9.]/g, '');
const fnv = s => { let x = 0x811c9dc5; for (const c of norm(s)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619) >>> 0; } return x.toString(36); };
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = s => { const [, m, d] = s.split('-'); return `${+d} ${MONTHS[+m - 1]}`; };
const PCOL = ['var(--p0)', 'var(--p1)', 'var(--p2)'];
const MIS = Object.fromEntries(MISSIONS.map(m => [m.id, m]));
const CH = Object.fromEntries(CHAPTERS.map(c => [c.id, c]));
const seasonOf = m => CH[m.ch].s;
const KEY = 'thaiquest.v1';

// ---------- state ----------
let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.ev) return s; } catch (e) {}
  return { fam: null, me: null, seq: 0, ev: [], cnt: {}, journal: [], testDate: '' };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Could not save. Storage full?'); } }

function today() { return S.testDate || ymd(new Date()); }
function nowMin() {
  if (S.testDate) { const d = new Date(); const [y, m, dd] = S.testDate.split('-'); d.setFullYear(+y, +m - 1, +dd); return Math.floor(d.getTime() / 60000); }
  return Math.floor(Date.now() / 60000);
}
const dateOfMin = t => ymd(new Date(t * 60000));

// event: [id, player, timeMin, kind, target, value]
function add(k, m, v) {
  S.seq += 1;
  const e = [`${S.me}.${S.seq}`, S.me, nowMin(), k, m, v ?? null];
  S.ev.push(e); save(); return e;
}

// ---------- photos (IndexedDB) ----------
let dbp = null;
function idb() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open('thaiquest', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function putPhoto(id, data) { try { const db = await idb(); db.transaction('photos', 'readwrite').objectStore('photos').put(data, id); } catch (e) {} }
async function getPhoto(id) {
  try { const db = await idb(); return await new Promise(r => { const q = db.transaction('photos').objectStore('photos').get(id); q.onsuccess = () => r(q.result); q.onerror = () => r(null); }); } catch (e) { return null; }
}
function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1024 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = rej; img.src = url;
  });
}

// ---------- game rules ----------
const names = () => S.fam ? S.fam.names : ['P1', 'P2', 'P3'];
const isAdmin = () => S.fam && S.me === S.fam.admin;
const season = n => SEASONS[n - 1];
const seasonForDate = d => d <= SEASONS[0].end ? 1 : 2;

function chapterOpen(ch) { return (S.fam && S.fam.unlockAll) || today() >= CH[ch].open; }
const addDays = (d, n) => { const [y, mo, dd] = d.split('-').map(Number); return ymd(new Date(y, mo - 1, dd + n)); };
function closeOf(m) { const end = season(seasonOf(m)).end; if (m.keep) return end; const c = addDays(m.day, 2); return c < end ? c : end; }
const freeMode = () => !!(S.fam && S.fam.unlockAll);
function visible(m) { return today() >= m.day || freeMode(); }
function expired(m) { return !freeMode() && today() > closeOf(m); }
function isOpen(m) { return visible(m) && !expired(m); }
const inTime = (m, e) => freeMode() || dateOfMin(e[2]) <= closeOf(m);

function bountyFor(date) {
  const s = seasonForDate(date);
  const pool = MISSIONS.filter(m => seasonOf(m) === s && !m.secret && m.r !== 'S' && !['guess', 'vote'].includes(m.type) && !m.auto && m.day <= date && date <= closeOf(m));
  if (!pool.length) return null;
  return pool[parseInt(fnv('bounty' + date), 36) % pool.length].id;
}

function seasonOver(n) {
  return today() > season(n).end || (S.fam && S.fam.reveal && S.fam.reveal[n - 1]);
}

function compute() {
  const revoked = new Set(S.ev.filter(e => e[3] === 'x' && S.fam && e[1] === S.fam.admin).map(e => e[4]));
  const ev = S.ev.filter(e => !revoked.has(e[0]) && e[3] !== 'x').sort((a, b) => a[2] - b[2] || (a[0] < b[0] ? -1 : 1));
  const xp = [[0, 0, 0], [0, 0, 0]];
  const spent = [0, 0, 0];
  const log = [];
  const st = {}; // mission status
  const give = (p, n, s, why, t) => { xp[s - 1][p] += n; log.push({ p, n, why, t }); };

  for (const m of MISSIONS) {
    const s = seasonOf(m), base = XP[m.r];
    const claims = ev.filter(e => e[3] === 'c' && e[4] === m.id && inTime(m, e));
    const info = { claims, mine: claims.find(e => e[1] === S.me), winners: [] };
    const mult = e => (bountyFor(dateOfMin(e[2])) === m.id ? 2 : 1);
    if (m.type === 'race') {
      const w = claims[0];
      if (w) { info.winners = [w[1]]; give(w[1], base * mult(w), s, m.name, w[2]); }
    } else if (['solo', 'counter', 'puzzle'].includes(m.type)) {
      const seen = new Set();
      claims.forEach((e, i) => {
        if (seen.has(e[1])) return; seen.add(e[1]);
        let n = base * mult(e);
        if (m.type === 'puzzle' && seen.size === 1) n = Math.round(n * 1.5);
        give(e[1], n, s, m.name, e[2]); info.winners.push(e[1]);
      });
    } else if (m.type === 'guess') {
      const g = {}; ev.filter(e => e[3] === 'g' && e[4] === m.id && inTime(m, e)).forEach(e => g[e[1]] = e);
      info.guesses = g;
      const done = Object.keys(g).length >= 3 || expired(m) || seasonOver(s);
      if (done && Object.keys(g).length) {
        const d = p => Math.abs(g[p][5] - m.g);
        const best = Math.min(...Object.keys(g).map(d));
        info.winners = Object.keys(g).filter(p => d(p) === best).map(Number);
        info.winners.forEach(p => give(p, base, s, m.name, g[p][2]));
        info.resolved = true;
      }
    } else if (m.type === 'vote') {
      const v = {}; ev.filter(e => e[3] === 'v' && e[4] === m.id && inTime(m, e)).forEach(e => { if (e[5] !== e[1]) v[e[1]] = e; });
      info.votes = v;
      const done = Object.keys(v).length >= 3 || expired(m) || seasonOver(s);
      if (done && Object.keys(v).length) {
        const c = [0, 0, 0]; Object.values(v).forEach(e => c[e[5]]++);
        const top = Math.max(...c);
        info.winners = [0, 1, 2].filter(p => c[p] === top);
        const t = Math.max(...Object.values(v).map(e => e[2]));
        info.winners.forEach(p => give(p, base, s, m.name, t));
        info.resolved = true; info.count = c;
      }
    }
    st[m.id] = info;
  }
  const scrolls = {};
  ev.filter(e => e[3] === 's').forEach(e => {
    const k = e[1] + e[4]; if (scrolls[k]) return; scrolls[k] = 1;
    give(e[1], 10, seasonForDate(e[4]), 'Daily riddle', e[2]);
  });
  const buys = ev.filter(e => e[3] === 'b');
  buys.forEach(e => spent[e[1]] += e[5]);
  const total = [0, 1, 2].map(p => xp[0][p] + xp[1][p]);
  const ems = [0, 1, 2].map(p => Math.floor(total[p] / 10) - spent[p]);
  log.sort((a, b) => b.t - a.t);
  return { xp, total, ems, st, log, buys, scrolls, ev };
}

function oreOf(x) { let o = ORES[0]; for (const r of ORES) if (x >= r.xp) o = r; return o; }
function nextOre(x) { return ORES.find(r => r.xp > x); }

// ---------- UI ----------
let tab = 'missions', chap = null, R = null;
const ICON = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICONS2 = {
  missions: ICON('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>'),
  scores: ICON('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
  shop: ICON('<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>'),
  sync: ICON('<path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/>'),
  more: ICON('<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>'),
};
const COIN = '<svg class="coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f59e0b"/><circle cx="12" cy="12" r="7" fill="#fbbf24"/><path d="M12 8v8M9.5 10.5h4a1.5 1.5 0 0 1 0 3h-4" stroke="#92400e" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>';
const ICONS = {
  missions: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M2 13h2v1H2zM3 12h2v1H3zM4 11h2v1H4zM5 10h2v1H5zM6 9h1v1H6zM7 2h2v7H7zM11 9h2v1h-2zM12 12h1v1h-1zM10 10h2v2h-2zM4 7h8v2H4zM6 1h4v1H6z"/></svg>',
  scores: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M2 9h3v6H2zM6.5 4h3v11h-3zM11 7h3v8h-3zM7 1h2v2H7z"/></svg>',
  shop: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M7 1h2v2h2v2h2v2h2v2h-2v2h-2v2H9v2H7v-2H5v-2H3V9H1V7h2V5h2V3h2z"/></svg>',
  sync: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M1 1h6v6H1zM3 3v2h2V3zM9 1h6v6H9zM11 3v2h2V3zM1 9h6v6H1zM3 11v2h2v-2zM9 9h2v2H9zM13 9h2v2h-2zM11 11h2v2h-2zM9 13h2v2H9zM13 13h2v2h-2z"/></svg>',
  more: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M2 3h12v2H2zM2 7h12v2H2zM2 11h12v2H2z"/></svg>',
};
document.querySelectorAll('#tabs button').forEach(b => { b.querySelector('b').outerHTML = ICONS2[b.dataset.tab]; b.onclick = () => go(b.dataset.tab); });

function go(t) { tab = t; stopScan(); stopQr(); render(); scrollTo(0, 0); const v = $('#view'); v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2600); }
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
function confetti() {
  if (calm()) return;
  const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  const cols = ['#ea580c', '#0284c7', '#db2777', '#f59e0b', '#16a34a'];
  box.innerHTML = Array.from({ length: 28 }, (_, i) => `<i style="--x:${Math.round(Math.random() * 240 - 120)}px;--y:${Math.round(-140 - Math.random() * 160)}px;--r:${Math.round(Math.random() * 720 - 360)}deg;--d:${Math.round(Math.random() * 120)}ms;background:${cols[i % 5]}"></i>`).join('');
  document.body.appendChild(box); setTimeout(() => box.remove(), 1400);
}
// Big, short celebration after a claim
function celebrate(big, small) {
  const c = $('#cele');
  c.innerHTML = `<div class="cele-card"><div class="cele-xp num">${esc(big)}</div><div class="cele-sub">${esc(small)}</div></div>`;
  c.classList.add('show'); confetti(); buzz([25, 40, 25]);
  clearTimeout(celebrate.h); celebrate.h = setTimeout(() => c.classList.remove('show'), 1500);
}


function render() {
  if (!S.fam || S.me == null) { $('#top').innerHTML = ''; $('#tabs').style.display = 'none'; return renderSetup(); }
  $('#tabs').style.display = '';
  R = compute();
  autoClaims();
  $('#view').onclick = null;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  renderTop();
  checkLevel();
  ({ missions: renderMissions, scores: renderScores, shop: renderShop, sync: renderSync, more: renderMore })[tab]();
}

function autoClaims() {
  const js = MIS.js; const days = new Set(S.journal.map(j => j.d)).size;
  if (days >= js.n && !R.st.js.mine && isOpen(js)) { add('c', 'js', null); R = compute(); toast('Journal mission complete! +100 XP'); }
}


function checkLevel() {
  const lv = ORES.indexOf(oreOf(R.total[S.me]));
  if (S.lv == null) { S.lv = lv; save(); return; }
  if (lv > S.lv) {
    S.lv = lv; save();
    setTimeout(() => celebrate(`${ORES[lv].name}!`, 'New level reached'), 1600);
  }
}
function renderTop() {
  const me = S.me, x = R.total[me], o = oreOf(x), n = nextOre(x);
  const pct = n ? Math.round((x - o.xp) / (n.xp - o.xp) * 100) : 100;
  $('#top').innerHTML = `<div class="hd"><div class="avatar" style="background:${PCOL[me]}">${esc(names()[me][0] || '?')}</div>
    <div class="who"><div><span class="nm">${esc(names()[me])}</span> <span class="lv">· ${o.name}</span></div>
    <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progress to next level"><i style="transform:scaleX(${pct / 100})"></i></div>
    <div class="lv num">${x} XP${n ? ` · ${n.xp - x} to ${n.name}` : ' · top level'}</div></div>
    <div class="coins" aria-label="${R.ems[me]} coins">${COIN}${R.ems[me]}</div></div>`;
}

// ---------- setup ----------
function renderSetup() {
  $('#view').innerHTML = `
    <div class="hero">${heroSvg()}<div class="cap"><h1>Thai Quest</h1><p class="mute">Family missions in Thailand, 22 Dec to 8 Jan</p></div></div>
    <div class="card"><h3>New family</h3><p class="mute">Do this on ONE phone only (the game master's).</p>
      <label class="small">Player 1</label><input id="n0" autocomplete="off">
      <label class="small">Player 2</label><input id="n1" autocomplete="off">
      <label class="small">Player 3</label><input id="n2" autocomplete="off">
      <p class="small">Who is using this phone?</p><div class="pick" id="whoNew"></div>
      <button class="btn wide" id="create">Create family</button></div>
    <div class="card"><h3>Join family</h3><p class="mute">On the other phones: scan the code shown on the game master's Sync page.</p>
      <button class="btn alt wide" id="join">Scan to join</button>
      <details><summary class="small">No camera? Paste a code instead</summary><textarea id="paste" rows="3"></textarea><button class="btn alt" id="pasteGo">Use code</button></details>
      <div id="scanArea"></div></div>`;
  let who = 0;
  const drawWho = () => { $('#whoNew').innerHTML = [0, 1, 2].map(i => `<button data-i="${i}" class="${i === who ? 'on' : ''}">${esc($('#n' + i).value || 'Player ' + (i + 1))}</button>`).join(''); };
  drawWho();
  ['n0', 'n1', 'n2'].forEach(id => $('#' + id).addEventListener('input', drawWho));
  $('#whoNew').onclick = e => { const b = e.target.closest('button'); if (b) { who = +b.dataset.i; drawWho(); } };
  $('#create').onclick = () => {
    const n = [0, 1, 2].map(i => $('#n' + i).value.trim());
    if (n.some(x => !x)) return toast('Type all three names');
    S.fam = { id: Math.random().toString(36).slice(2, 8), names: n, admin: who, v: 1, unlockAll: false, rate: 38, reveal: [false, false] };
    S.me = who; save(); tab = 'missions'; render(); showIntro();
  };
  $('#join').onclick = () => startScan($('#scanArea'), joined);
  $('#pasteGo').onclick = async () => { try { joined(await decode($('#paste').value.trim())); } catch (e) { toast('That code did not work'); } };
}
function joined(data) {
  stopScan();
  S.fam = data.f; merge(data);
  $('#view').innerHTML = `<div class="card"><h3>Who are you?</h3><div class="pick">${data.f.names.map((n, i) => `<button data-i="${i}">${esc(n)}</button>`).join('')}</div></div>`;
  $('#view .pick').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    S.me = +b.dataset.i;
    const mine = S.ev.filter(x => x[1] === S.me).map(x => +x[0].split('.')[1]);
    S.seq = Math.max(S.seq, 0, ...mine);
    save(); tab = 'missions'; render(); showIntro();
  };
}

// ---------- missions ----------
function currentChapter() {
  let c = CHAPTERS[0].id; for (const ch of CHAPTERS) if (today() >= ch.open) c = ch.id; return c;
}
function statusOf(m) {
  const i = R.st[m.id], me = S.me, nm = names();
  if (!visible(m)) return { cls: 'locked', txt: `Opens ${nice(m.day)}` };
  const left = today() === closeOf(m) ? 'Last day!' : `Open until ${nice(closeOf(m))}`;
  const gone = expired(m);
  if (m.type === 'race') {
    if (i.winners.length) return i.winners[0] === me ? { cls: 'done', txt: 'You won it!' } : { cls: 'lost', txt: `Won by ${nm[i.winners[0]]}` };
    return gone ? { cls: 'locked', txt: 'Closed. Nobody got it' } : { cls: '', txt: `First one wins · ${left}` };
  }
  if (m.type === 'guess') {
    if (i.resolved) return { cls: i.winners.includes(me) ? 'done' : 'lost', txt: `Closest: ${i.winners.map(p => nm[p]).join(' & ')}` };
    if (gone) return { cls: 'locked', txt: 'Closed, no guesses' };
    return { cls: '', txt: i.guesses[me] ? `Your guess: ${i.guesses[me][5]} · waiting ${Object.keys(i.guesses).length}/3` : `Lock in your guess · ${left}` };
  }
  if (m.type === 'vote') {
    if (i.resolved) return { cls: i.winners.includes(me) ? 'done' : 'lost', txt: `Winner: ${i.winners.map(p => nm[p]).join(' & ')}` };
    if (gone) return { cls: 'locked', txt: 'Closed, no votes' };
    return { cls: '', txt: i.votes[me] ? `Voted · waiting ${Object.keys(i.votes).length}/3` : `Vote when ready · ${left}` };
  }
  if (i.mine) {
    const others = i.winners.filter(p => p !== me).map(p => nm[p]);
    return { cls: 'done', txt: 'Done' + (others.length ? ` · also ${others.join(', ')}` : '') };
  }
  if (gone) return { cls: 'locked', txt: `Closed on ${nice(closeOf(m))}` };
  if (m.type === 'counter') return { cls: '', txt: `${S.cnt[m.id] || 0}/${m.n} · ${left}` };
  return { cls: '', txt: (i.winners.length ? `Done by ${i.winners.map(p => nm[p]).join(', ')} · ` : '') + left };
}

const TYPE = { solo: 'Solo', race: 'Race', counter: 'Count', puzzle: 'Puzzle', guess: 'Guess', vote: 'Vote' };
function renderMissions() {
  const t = today(), b = bountyFor(t), bm = b && MIS[b];
  if (!chap) chap = 'today';
  const start = SEASONS[0].start, end = SEASONS[1].end;
  const days = Math.round((new Date(start) - new Date(t)) / 864e5);
  const scroll = SCROLLS[t];
  const solved = scroll && R.scrolls[S.me + t];
  let h = '';
  if (t < start) h += `<div class="hero">${heroSvg()}<div class="cap"><h1>Starts in ${days} day${days === 1 ? '' : 's'}</h1><p class="mute">Missions unlock on ${nice(start)}. Until then, sync your phones and learn a few Thai words.</p></div></div>`;
  else {
    const dayN = Math.round((new Date(t) - new Date(start)) / 864e5) + 1, total = Math.round((new Date(end) - new Date(start)) / 864e5) + 1;
    const openNow = MISSIONS.filter(m => visible(m) && (isOpen(m) || (R.st[m.id].mine && closeOf(m) >= t)));
    const doneNow = openNow.filter(m => statusOf(m).cls === 'done').length;
    const pct = openNow.length ? doneNow / openNow.length : 0;
    const C = 2 * Math.PI * 26;
    h += `<section class="today"><div><div class="eyebrow">${t > end ? 'Trip over' : `Day ${Math.min(dayN, total)} of ${total}`} · ${esc(CH[currentChapter()].name)}</div><h1>${t > end ? 'Well played!' : 'Today'}</h1><p class="mute">${doneNow} of ${openNow.length} open missions done</p></div>
      <svg class="ring" viewBox="0 0 64 64" role="img" aria-label="${doneNow} of ${openNow.length} done"><circle cx="32" cy="32" r="26" class="ring-bg"/><circle cx="32" cy="32" r="26" class="ring-fg" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/><text x="32" y="37" text-anchor="middle">${Math.round(pct * 100)}%</text></svg></section>`;
  }
  if (bm && isOpen(bm)) {
    const st = statusOf(bm);
    h += `<button class="bounty" data-m="${bm.id}"><span class="lbl">Bonus mission · double XP</span><span class="bt">${esc(bm.name)}</span><span class="bs">${st.cls === 'done' ? 'Done today' : `${XP[bm.r] * 2} XP today instead of ${XP[bm.r]}`}</span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`;
  }
  if (scroll) h += `<div class="scroll"><div class="lbl">Daily riddle · 10 XP</div><p class="q">${esc(scroll[0])}</p>${solved ? '<p class="ok">Solved. New riddle tomorrow.</p>' : `<form class="row" id="scrollF" autocomplete="off"><input id="scrollIn" name="riddle" placeholder="Your answer…" spellcheck="false" aria-label="Riddle answer"><button class="btn" style="flex:0 0 auto">Check</button></form><p class="err" id="scrollErr" aria-live="polite"></p>`}</div>`;
  h += `<div class="chips" role="tablist"><button role="tab" aria-selected="${chap === 'today'}" data-c="today" class="${chap === 'today' ? 'on' : ''}">Open now</button>${CHAPTERS.filter(c => t >= c.open || freeMode()).map(c => `<button role="tab" aria-selected="${c.id === chap}" data-c="${c.id}" class="${c.id === chap ? 'on' : ''}">${esc(c.name)}</button>`).join('')}</div>`;
  const row = m => {
    const s = statusOf(m), isNew = m.day === t && !s.cls, last = !s.cls && closeOf(m) === t && !freeMode();
    const icon = s.cls === 'done' ? '<svg class="tick" viewBox="0 0 24 24" aria-label="Done"><path d="M5 12l5 5 9-10"/></svg>' : `<span class="rk ${m.r}" aria-label="Rank ${m.r}">${m.r}</span>`;
    return `<button class="ms ${s.cls}" data-m="${m.id}">${icon}<span class="mid"><span class="nm">${esc(m.name)}</span><span class="st">${isNew ? '<span class="pill new">New</span>' : ''}${last ? '<span class="pill last">Last day</span>' : ''}<span class="tag">${TYPE[m.type]}</span>${esc(s.txt.replace(/(^| · )(Open until .*|Last day!)$/, '') || (m.type === 'solo' ? 'Everyone can do it' : ''))}</span></span><span class="xp">${bountyFor(t) === m.id && !s.cls ? XP[m.r] * 2 : XP[m.r]}<small>XP</small></span></button>`;
  };
  const sect = (title, arr, note) => arr.length ? `<h2 class="sec">${title} <span class="cnt">${arr.length}</span></h2>${note ? `<p class="mute small">${note}</p>` : ''}${arr.map(row).join('')}` : '';
  if (chap === 'today') {
    const vis = MISSIONS.filter(m => visible(m));
    const cls = m => statusOf(m).cls;
    const open = vis.filter(m => isOpen(m) && !cls(m));
    const fresh = open.filter(m => m.day === t);
    const older = open.filter(m => m.day !== t).sort((x, y) => closeOf(x) < closeOf(y) ? -1 : 1);
    const done = vis.filter(m => (cls(m) === 'done' || cls(m) === 'lost') && closeOf(m) >= t);
    h += sect('New today', fresh) + sect('Still open', older, 'Closing soon at the top.') + sect('Done', done);
    if (!fresh.length && !older.length) {
      const next = MISSIONS.filter(m => !visible(m)).map(m => m.day).sort()[0];
      h += `<div class="empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg><p><b>All caught up.</b>${next ? ` New missions arrive on ${nice(next)}.` : ''}</p>${scroll && !solved ? '<p class="mute">Try the daily riddle above.</p>' : ''}</div>`;
    }
  } else {
    const list = MISSIONS.filter(m => m.ch === chap && visible(m));
    const rankOf = m => { const c = statusOf(m).cls; return c === 'locked' ? 2 : c ? 1 : 0; };
    list.sort((x, y) => rankOf(x) - rankOf(y));
    h += list.map(row).join('');
    const hidden = MISSIONS.filter(m => m.ch === chap && !visible(m));
    if (hidden.length) h += `<p class="mute small">${hidden.length} more mission${hidden.length > 1 ? 's' : ''} will drop here. Next on ${nice(hidden.map(m => m.day).sort()[0])}.</p>`;
  }
  $('#view').innerHTML = h;
  $('#view').onclick = e => {
    const c = e.target.closest('[data-c]'); if (c) { chap = c.dataset.c; renderMissions(); c.scrollIntoView?.({ inline: 'center', block: 'nearest' }); return; }
    const m = e.target.closest('[data-m]'); if (m) openMission(MIS[m.dataset.m]);
  };
  if (scroll && !solved) {
    $('#scrollF').onsubmit = e => {
      e.preventDefault();
      const v = $('#scrollIn').value; if (!v.trim()) return;
      if (scroll[1].split(',').includes(fnv(v))) { add('s', t, null); render(); celebrate('+10 XP', 'Riddle solved'); }
      else { $('#scrollErr').textContent = 'Not quite. Try again.'; buzz(60); }
    };
  }
}

function sheet(html) { $('#sheetBody').innerHTML = `<div class="grab" aria-hidden="true"></div><button class="x" aria-label="Close" id="xx"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>` + html; $('#xx').onclick = closeSheet; if (!$('#sheet').open) $('#sheet').showModal(); }
$('#sheet').addEventListener('click', e => { if (e.target === $('#sheet')) closeSheet(); });
function closeSheet() { stopScan(); stopQr(); $('#sheet').close(); }
$('#sheet').addEventListener('close', () => { stopScan(); stopQr(); });
function confirmBox(msg, yes, onYes) {
  sheet(`<h2 style="margin-top:0">Are you sure?</h2><p>${esc(msg)}</p><div class="row"><button class="btn alt" id="cNo">Cancel</button><button class="btn red" id="cYes">${esc(yes)}</button></div>`);
  $('#cNo').onclick = closeSheet; $('#cYes').onclick = () => { closeSheet(); onYes(); };
}

async function openMission(m) {
  R = compute();
  const i = R.st[m.id], me = S.me, nm = names(), s = statusOf(m);
  const bonus = bountyFor(today()) === m.id;
  const typeHelp = { solo: 'Everyone can earn this once.', race: 'Only the first player to claim it gets the XP.', counter: 'Count your progress. Earn it when you hit the target.', puzzle: 'Everyone who answers right earns it. First right answer gets +50%.', guess: 'Everyone locks in a guess. Closest wins when all three have guessed.', vote: 'Everyone votes for the best entry that is not their own. Most votes wins.' }[m.type];
  let h = `<div class="mhead"><span class="rk ${m.r}">${m.r}</span><div><h2 style="margin:0">${esc(m.name)}</h2><div class="meta num">${bonus ? `<b style="color:var(--accent)">${XP[m.r] * 2} XP today (bounty)</b>` : `${XP[m.r]} XP`} · ${TYPE[m.type]}</div></div></div><p class="task">${esc(m.task.replace(/^SECRET: /, ''))}</p><p class="help">${typeHelp}</p>`;
  const open = isOpen(m);
  if (open && !i.mine && !i.resolved && !(m.type === 'race' && i.winners.length)) h += `<p class="mute small">${today() === closeOf(m) ? 'Last day for this one.' : `Open until ${nice(closeOf(m))}.`}</p>`;
  if (!open) h += `<p><b>${esc(s.txt)}.</b></p>`;
  else if (m.type === 'guess') {
    const g = i.guesses[me];
    if (i.resolved) h += `<div class="result"><p>Answer: <b>${m.g} ${esc(m.unit)}</b></p>${Object.entries(i.guesses).map(([p, e]) => `<p><span class="dot" style="background:${PCOL[p]}"></span>${esc(nm[p])}: ${e[5]}</p>`).join('')}<p><b>Winner: ${i.winners.map(p => esc(nm[p])).join(' & ')}</b></p></div>`;
    else if (g) h += `<p>Your guess: <b>${g[5]} ${esc(m.unit)}</b>. Waiting for the others (${Object.keys(i.guesses).length}/3). Sync phones to see the result.</p>`;
    else h += `<div class="row"><input id="gIn" name="guess" type="number" inputmode="decimal" step="any" placeholder="Your guess${m.unit ? ' in ' + esc(m.unit) : ''}…" aria-label="Your guess"><button class="btn" id="gGo" style="flex:0 0 auto">Lock it</button></div>`;
  } else if (m.type === 'vote') {
    if (i.resolved) h += `<div class="result">${[0, 1, 2].map(p => `<p><span class="dot" style="background:${PCOL[p]}"></span>${esc(nm[p])}: ${i.count[p]} vote${i.count[p] === 1 ? '' : 's'}</p>`).join('')}<p><b>Winner: ${i.winners.map(p => esc(nm[p])).join(' & ')}</b></p></div>`;
    else if (i.votes[me]) h += `<p>You voted for <b>${esc(nm[i.votes[me][5]])}</b>. Waiting for the others (${Object.keys(i.votes).length}/3).</p>`;
    else h += `<p>Whose entry is best?</p><div class="pick" id="vote">${[0, 1, 2].filter(p => p !== me).map(p => `<button data-p="${p}">${esc(nm[p])}</button>`).join('')}</div>`;
  } else if (i.mine) {
    h += `<p><b>Completed ${nice(dateOfMin(i.mine[2]))}.</b>${i.mine[5] != null && m.proof === 'witness' ? ` Witness: ${esc(nm[i.mine[5]])}.` : ''}</p><div id="ph"></div>`;
  } else if (m.type === 'race' && i.winners.length) {
    h += `<p><b>Won by ${esc(nm[i.winners[0]])}</b> on ${nice(dateOfMin(R.st[m.id].claims[0][2]))}.</p>`;
  } else if (m.type === 'puzzle') {
    h += `<div class="row"><input id="pIn" name="answer" autocomplete="off" spellcheck="false" placeholder="Your answer…" aria-label="Your answer"><button class="btn" id="pGo" style="flex:0 0 auto">Check</button></div><p class="err" id="pErr" aria-live="polite"></p>`;
  } else if (m.auto) {
    h += `<p>Journal days so far: <b>${new Set(S.journal.map(j => j.d)).size}/${m.n}</b>. Write in the Journal on the More page.</p>`;
  } else {
    const cnt = S.cnt[m.id] || 0;
    if (m.type === 'counter' && cnt < m.n) h += `<div class="cbar"><i style="transform:scaleX(${cnt / m.n})"></i></div>` + `<div class="counter"><button class="btn alt" id="cm" aria-label="minus one">−</button><span class="n num" aria-live="polite">${cnt}/${m.n}</span><button class="btn" id="cp" aria-label="plus one">+</button></div>`;
    else h += proofUI(m);
  }
  if (isAdmin() && i.claims.length) h += `<details style="margin-top:14px"><summary class="small">Game master: remove a claim</summary>${i.claims.map(e => `<div class="row" style="margin:6px 0"><span>${esc(nm[e[1]])} · ${nice(dateOfMin(e[2]))}</span><button class="btn red" data-rv="${e[0]}" style="flex:0 0 auto">Remove</button></div>`).join('')}</details>`;
  sheet(h);
  if (i.mine && m.proof === 'photo') { const p = await getPhoto(i.mine[0]); if (p && $('#ph')) $('#ph').innerHTML = `<img class="photo" src="${p}" alt="Proof photo">`; }
  const body = $('#sheetBody');
  body.querySelectorAll('[data-rv]').forEach(b => b.onclick = () => confirmBox('Remove this claim for everyone (after the next sync)?', 'Remove', () => { add('x', b.dataset.rv, null); render(); toast('Claim removed'); }));
  if ($('#gGo')) $('#gGo').onclick = () => { const v = parseFloat($('#gIn').value); if (isNaN(v)) return toast('Type a number'); add('g', m.id, v); closeSheet(); render(); toast('Guess locked in. Wait for the others'); };
  if ($('#vote')) $('#vote').onclick = e => { const b = e.target.closest('button'); if (!b) return; add('v', m.id, +b.dataset.p); closeSheet(); render(); toast('Vote counted'); };
  if ($('#pGo')) $('#pGo').onclick = () => {
    const v = $('#pIn').value.trim(); if (!v) return;
    const ok = m.calc ? Math.abs(parseFloat(v.replace(',', '.')) - m.calc / (S.fam.rate || 38)) <= 0.06 : m.h.split(',').includes(fnv(v));
    if (ok) { claim(m, null); } else { $('#pErr').textContent = 'Not quite. Think again.'; buzz(60); }
  };
  if ($('#cp')) {
    const step = d => {
      S.cnt[m.id] = Math.max(0, Math.min(m.n, (S.cnt[m.id] || 0) + d)); save(); buzz(15);
      if (S.cnt[m.id] >= m.n) { openMission(m); return; }
      $('.cbar i').style.transform = `scaleX(${S.cnt[m.id] / m.n})`; const n = $('.counter .n'); n.textContent = `${S.cnt[m.id]}/${m.n}`; n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump');
    };
    $('#cp').onclick = () => step(1); $('#cm').onclick = () => step(-1);
  }
  wireProof(m);
}

function proofUI(m) {
  const nm = names();
  if (m.proof === 'photo') return `<label class="btn wide" for="photoIn" style="margin-top:8px"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>Take proof photo</label><input id="photoIn" type="file" accept="image/*" capture="environment" hidden><p class="mute small">The photo stays on your phone.</p>`;
  return `<p>Who saw you do it?</p><div class="pick" id="wit">${[0, 1, 2].filter(p => p !== S.me).map(p => `<button data-p="${p}">${esc(nm[p])}</button>`).join('')}</div>`;
}
function wireProof(m) {
  if ($('#photoIn')) $('#photoIn').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = await shrink(f); const ev = claim(m, null); if (ev) await putPhoto(ev[0], d); } catch (err) { toast('Could not read that photo'); }
  };
  if ($('#wit')) $('#wit').onclick = e => { const b = e.target.closest('button'); if (b) claim(m, +b.dataset.p); };
}
function claim(m, v) {
  R = compute();
  const i = R.st[m.id];
  if (m.type === 'race' && i.winners.length) { toast('Too late, already won!'); openMission(m); return null; }
  if (i.mine) return null;
  const e = add('c', m.id, v);
  const mult = bountyFor(today()) === m.id ? 2 : 1;
  closeSheet(); render();
  celebrate(`+${XP[m.r] * mult} XP`, m.type === 'race' ? `${m.name}. Sync to make it official` : `${m.name} done`);
  return e;
}

// ---------- scores ----------
function renderScores() {
  const nm = names(), t = today();
  let h = '';
  for (const s of SEASONS) {
    if (t < s.start && s.n === 2 && t < SEASONS[0].start) continue;
    const fog = t >= s.fog && t <= s.end && !seasonOver(s.n);
    const over = seasonOver(s.n);
    const xs = R.xp[s.n - 1];
    const max = Math.max(100, ...xs);
    const hide = p => p !== S.me && (fog || smoke(p));
    h += `<h2>Round ${s.n}: ${esc(s.name)}</h2><p class="mute small">${nice(s.start)} to ${nice(s.end)}${fog ? ' · Fog of war: scores hidden until the end' : ''}</p>`;
    if (over) {
      const top = Math.max(...xs), w = [0, 1, 2].filter(p => xs[p] === top);
      h += `<div class="winner"><div class="mute">Round ${s.n} champion</div><h2>${w.map(p => esc(nm[p])).join(' & ')}</h2><p class="num">${top} XP. Pick your prize: airport shopping (up to 100 EUR) or a butler day.</p></div>`;
    }
    h += [0, 1, 2].map(p => `<div class="sbar"><span class="who2"><span class="dot" style="background:${PCOL[p]}"></span>${esc(nm[p])}</span><span class="trk"><i style="transform:scaleX(${hide(p) ? 0 : (xs[p] / max).toFixed(3)});background:${PCOL[p]}"></i></span><b>${hide(p) ? '???' : xs[p]}</b></div>`).join('');
  }
  const fogNow = SEASONS.some(s => t >= s.fog && t <= s.end && !seasonOver(s.n));
  const logs = R.log.filter(l => l.p === S.me || !(fogNow || smoke(l.p)));
  h += `<h2>Latest</h2><div class="card log">${logs.slice(0, 25).map(l => `<div><span class="dot" style="background:${PCOL[l.p]}"></span><b>${esc(nm[l.p])}</b> · ${esc(l.why)} <span class="mute">+${l.n} · ${nice(dateOfMin(l.t))}</span></div>`).join('') || '<p class="mute">No missions done yet.</p>'}</div>`;
  h += `<p class="mute small">Scores update when phones sync.</p>`;
  $('#view').innerHTML = h;
}
function smoke(p) { return R.buys.some(e => e[1] === p && e[4] === 'sm' && nowMin() - e[2] < 1440); }

// ---------- shop ----------
function renderShop() {
  const nm = names(), me = S.me, em = R.ems[me];
  let h = `<h2>Reward shop</h2><p class="mute">You get 1 coin for every 10 XP. Spending coins never lowers your XP. You have <b class="num">${em}</b> coins.</p>`;
  h += SHOP.map(it => `<div class="card row"><span>${esc(it.name)}</span><button class="btn alt" data-b="${it.id}" style="flex:0 0 auto" ${em < it.cost ? 'disabled' : ''} aria-label="Buy for ${it.cost} coins">${COIN}<span class="num">${it.cost}</span></button></div>`).join('');
  h += `<h2>Bought</h2><div class="card log">${R.buys.slice().reverse().map(e => { const it = SHOP.find(x => x.id === e[4]); return `<div><span class="dot" style="background:${PCOL[e[1]]}"></span><b>${esc(nm[e[1]])}</b> · ${esc(it ? it.name : e[4])} <span class="mute">${nice(dateOfMin(e[2]))}</span></div>`; }).join('') || '<p class="mute">Nothing yet.</p>'}</div>`;
  $('#view').innerHTML = h;
  $('#view').onclick = e => {
    const b = e.target.closest('[data-b]'); if (!b) return;
    const it = SHOP.find(x => x.id === b.dataset.b);
    if (it.id === 've') { const s = seasonForDate(today()); if (R.buys.some(x => x[1] === me && x[4] === 've' && seasonForDate(dateOfMin(x[2])) === s)) return toast('Only one veto per round'); }
    confirmBox(`Spend ${it.cost} coins on "${it.name}"? Show this to your family to cash it in.`, 'Buy', () => { add('b', it.id, it.cost); render(); toast('Bought! Show your family.'); });
  };
}

// ---------- sync ----------
async function encode() {
  const json = JSON.stringify({ f: S.fam, e: S.ev });
  let bytes = new TextEncoder().encode(json), z = 'J';
  if (self.CompressionStream) {
    bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); z = 'Z';
  }
  let bin = ''; bytes.forEach(b => bin += String.fromCharCode(b));
  return z + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function decode(s) {
  s = s.replace(/\s/g, '');
  const z = s[0], b = atob(s.slice(1).replace(/-/g, '+').replace(/_/g, '/'));
  let bytes = Uint8Array.from(b, c => c.charCodeAt(0));
  if (z === 'Z') bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const d = JSON.parse(new TextDecoder().decode(bytes));
  if (!d.f || !Array.isArray(d.e)) throw new Error('bad');
  return d;
}
function merge(d) {
  if (S.fam && d.f.id !== S.fam.id) { toast('That phone is in a different family'); return 0; }
  if (!S.fam || (d.f.v || 0) > (S.fam.v || 0)) S.fam = d.f;
  const have = new Set(S.ev.map(e => e[0])); let n = 0;
  for (const e of d.e) if (Array.isArray(e) && !have.has(e[0])) { S.ev.push(e); n++; }
  if (S.me != null) { const mine = S.ev.filter(x => x[1] === S.me).map(x => +String(x[0]).split('.')[1] || 0); S.seq = Math.max(S.seq, ...mine, 0); }
  save(); return n;
}

let qrTimer = null, stream = null, scanTimer = null;
function stopQr() { clearInterval(qrTimer); qrTimer = null; }
function stopScan() { clearTimeout(scanTimer); scanTimer = null; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }

async function showQr(el) {
  const code = await encode();
  const size = 700, parts = [];
  for (let i = 0; i < code.length; i += size) parts.push(code.slice(i, i + size));
  const frames = parts.map((p, i) => {
    const q = qrcode(0, 'L'); q.addData(`TQ${i + 1}/${parts.length}:${p}`); q.make();
    return q.createDataURL(6, 4);
  });
  let k = 0;
  el.innerHTML = `<img alt="Sync code" src="${frames[0]}"><p class="small mute" style="margin:8px 0 0">${parts.length > 1 ? `Part <b id="qk">1</b> of ${parts.length} (keeps cycling)` : 'Hold steady for the other phone'}</p>`;
  stopQr();
  if (frames.length > 1) qrTimer = setInterval(() => { k = (k + 1) % frames.length; const img = el.querySelector('img'); if (img) img.src = frames[k]; const q = el.querySelector('#qk'); if (q) q.textContent = k + 1; }, 900);
  return code;
}

async function startScan(area, done) {
  stopScan();
  area.innerHTML = `<video id="vid" playsinline muted></video><p class="mute small" id="scanMsg">Point the camera at the other phone's code…</p><button class="btn alt wide" id="scanStop">Stop camera</button>`;
  $('#scanStop').onclick = () => { stopScan(); area.innerHTML = ''; };
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); }
  catch (e) { area.innerHTML = '<p class="mute">Camera not available. Use "Paste a code" instead.</p>'; return; }
  const v = $('#vid'); v.srcObject = stream; await v.play().catch(() => {});
  const det = ('BarcodeDetector' in self) ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  const got = {}; let total = 0;
  const tick = async () => {
    if (!stream) return;
    let txt = null;
    try {
      if (v.videoWidth) {
        if (det) { const r = await det.detect(v); if (r[0]) txt = r[0].rawValue; }
        else { cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0); const r = jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height); if (r) txt = r.data; }
      }
    } catch (e) {}
    const mm = txt && txt.match(/^TQ(\d+)\/(\d+):(.*)$/s);
    if (mm) {
      total = +mm[2]; got[mm[1]] = mm[3];
      const n = Object.keys(got).length;
      const msg = $('#scanMsg'); if (msg) msg.textContent = `Got part ${n} of ${total}…`;
      if (n === total) {
        stopScan();
        try { done(await decode(Array.from({ length: total }, (_, i) => got[i + 1]).join(''))); }
        catch (e) { area.innerHTML = '<p class="mute">That code did not work. Try again.</p>'; }
        return;
      }
    }
    scanTimer = setTimeout(tick, 150);
  };
  tick();
}

function renderSync() {
  const nm = names();
  const last = [0, 1, 2].map(p => { const t = Math.max(0, ...S.ev.filter(e => e[1] === p).map(e => e[2])); return t ? nice(dateOfMin(t)) : 'nothing yet'; });
  $('#view').innerHTML = `<h2>Sync phones</h2>
    <p>No internet needed. One phone shows its code, the other scans it. Then swap. Do it every evening, or before checking scores.</p>
    <div class="row"><button class="btn" id="show">Show my code</button><button class="btn alt" id="scan">Scan a code</button></div>
    <div id="qr" hidden></div><div id="scanArea"></div>
    <div class="card"><h3>This phone knows</h3>${[0, 1, 2].map(p => `<p><span class="dot" style="background:${PCOL[p]}"></span>${esc(nm[p])}: latest activity ${last[p]}</p>`).join('')}</div>
    <details class="card"><summary>Sync by message instead</summary><p class="mute small">On Wi-Fi you can send the code as text (WhatsApp) and paste it on the other phone.</p>
      <button class="btn alt" id="copy">Copy my code</button><textarea id="paste" rows="3" placeholder="Paste a code here" style="margin-top:8px"></textarea><button class="btn alt" id="pasteGo" style="margin-top:8px">Use pasted code</button></details>`;
  const done = d => { const n = merge(d); $('#scanArea').innerHTML = ''; render(); if (n) celebrate('Synced', `${n} new update${n === 1 ? '' : 's'}`); else toast('Already up to date'); };
  $('#show').onclick = async () => { stopScan(); $('#scanArea').innerHTML = ''; const q = $('#qr'); q.hidden = false; await showQr(q); };
  $('#scan').onclick = () => { stopQr(); $('#qr').hidden = true; startScan($('#scanArea'), done); };
  $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(await encode()); toast('Code copied'); } catch (e) { $('#paste').value = await encode(); toast('Select and copy the text below'); } };
  $('#pasteGo').onclick = async () => { try { done(await decode($('#paste').value.trim())); } catch (e) { toast('That code did not work'); } };
}

// ---------- intro ----------
const INTRO = [
  ['New missions every morning', 'They follow our trip. Temples in Bangkok, beaches on the islands.'],
  ['3 days to do each one', 'The day it shows up, plus 2 more days. Then it closes.'],
  ['Prove it', 'Take a photo, or pick who saw you do it.'],
  ['Collect XP', 'Bigger missions give more XP. Race missions: only the first one to do it gets the points.'],
  ['Daily bonus', 'Every day one mission is worth double, and there is a riddle worth 10 XP.'],
  ['Coins', 'Every 10 XP gives you 1 coin. Spend coins in the Shop, for example to pick where we eat tonight.'],
  ['Two rounds, two prizes', 'Round 1 is 22 to 28 Dec, round 2 is 28 Dec to 8 Jan. Most XP wins the round. The winner picks: shopping at the airport (up to 100 EUR) or the other two are your butlers for a day.'],
  ['Sync every evening', 'Open Sync and scan each other\'s phones, so everyone sees the scores. In the last 2 days of each round the scores are hidden.'],
];
function introHtml() { return `<ol class="intro">${INTRO.map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ol>`; }
function showIntro() {
  sheet(`<h2 style="margin-top:0">How Thai Quest works</h2>${introHtml()}<button class="btn wide" id="introGo">Let's go</button>`);
  $('#introGo').onclick = () => { S.intro = 1; save(); closeSheet(); };
}

// ---------- more ----------
function renderMore() {
  const t = today(), mine = S.journal.slice().reverse();
  let h = `<h2>Journal</h2><div class="card"><p class="mute small">One line a day. 7 days completes the Journal Scroll mission (100 XP). Stays on your phone.</p>
    <textarea id="jIn" rows="2" placeholder="Today was…"></textarea><button class="btn" id="jGo" style="margin-top:8px">Save today's line</button>
    ${mine.map(j => `<p><b>${nice(j.d)}</b> · ${esc(j.text)}</p>`).join('')}</div>
    <h2>Thai words</h2><div class="card">${PHRASES.map(p => `<div class="phrase"><b>${esc(p[0])}</b><span>${esc(p[1])}</span></div>`).join('')}</div>
    <h2>How it works</h2><div class="card">${introHtml()}<p class="mute small">Swim missions only with an adult watching. Never feed monkeys, never touch coral.</p></div>`;
  h += `<h2>Settings</h2><div class="card"><p>Baht per euro: <b>${S.fam.rate}</b></p>`;
  if (isAdmin()) h += `<p class="mute small">You are the game master. Changes reach other phones at the next sync.</p>
      <div class="row"><input id="rate" type="number" step="0.1" inputmode="decimal" value="${S.fam.rate}"><button class="btn alt" id="rateGo" style="flex:0 0 auto">Set rate</button></div>
      <p><label class="chk"><input type="checkbox" id="ua" ${S.fam.unlockAll ? 'checked' : ''}> Open all missions, ignore dates (if plans change)</label></p>
      <p><label class="chk"><input type="checkbox" id="rv1" ${S.fam.reveal?.[0] ? 'checked' : ''}> Reveal Season 1 winner now</label></p>
      <p><label class="chk"><input type="checkbox" id="rv2" ${S.fam.reveal?.[1] ? 'checked' : ''}> Reveal Season 2 winner now</label></p>
      <details><summary class="small">Test date (this phone only)</summary><div class="row"><input id="td" type="date" value="${S.testDate}"><button class="btn alt" id="tdGo" style="flex:0 0 auto">Set</button></div><p class="mute small">Leave empty to use the real date. Remember to clear it before the trip.</p></details>`;
  h += `<p class="mute small">You are ${esc(names()[S.me])} on this phone.</p><button class="btn red" id="reset">Reset this phone</button></div>`;
  $('#view').innerHTML = h;
  $('#jGo').onclick = () => {
    const v = $('#jIn').value.trim(); if (!v) return;
    const ex = S.journal.find(j => j.d === t); if (ex) ex.text = v; else S.journal.push({ d: t, text: v });
    save(); render(); toast('Saved');
  };
  const bump = () => { S.fam.v = (S.fam.v || 1) + 1; save(); render(); };
  if (isAdmin()) {
    $('#rateGo').onclick = () => { const v = parseFloat($('#rate').value); if (v > 0) { S.fam.rate = v; bump(); toast('Rate saved'); } };
    $('#ua').onchange = e => { S.fam.unlockAll = e.target.checked; bump(); };
    $('#rv1').onchange = e => { S.fam.reveal = S.fam.reveal || [false, false]; S.fam.reveal[0] = e.target.checked; bump(); };
    $('#rv2').onchange = e => { S.fam.reveal = S.fam.reveal || [false, false]; S.fam.reveal[1] = e.target.checked; bump(); };
    $('#tdGo').onclick = () => { S.testDate = $('#td').value; save(); chap = null; render(); toast(S.testDate ? 'Test date ' + S.testDate : 'Using real date'); };
  }
  $('#reset').onclick = () => confirmBox('This deletes everything on this phone. Other phones keep their copy, so you can rejoin and sync to get it back.', 'Reset', () => { localStorage.removeItem(KEY); S = load(); chap = null; render(); });
}

// ---------- art ----------
function heroSvg() {
  return `<svg viewBox="0 0 400 170" role="img" aria-label="Temple and sea at sunset">
  <rect width="400" height="170" fill="#fde7cf"/>
  <circle cx="300" cy="96" r="34" fill="#fb923c"/>
  <rect y="108" width="400" height="62" fill="#0e7490"/>
  <rect y="108" width="400" height="6" fill="#155e75" opacity=".5"/>
  <path d="M262 124h76M276 136h48M288 148h24" stroke="#fdba74" stroke-width="4" stroke-linecap="round" opacity=".8"/>
  <g fill="#7c2d12">
    <path d="M70 108V82l-8-4 8-6 6-20 6 20 8 6-8 4v26z"/>
    <path d="M100 108V70h8l6-24 4-28 4 28 6 24h8v38z"/>
    <path d="M150 108V82l-8-4 8-6 6-20 6 20 8 6-8 4v26z"/>
    <rect x="58" y="104" width="120" height="6" rx="2"/>
  </g>
  <rect x="114" y="84" width="12" height="24" rx="6" fill="#fdba74"/>
  <g stroke="#7c2d12" stroke-width="5" stroke-linecap="round" fill="none">
    <path d="M362 110c-4-26-2-44 6-60"/>
    <path d="M368 52c-12-6-26-4-34 4M368 52c10-10 24-10 30-4M368 52c-4-12-14-18-24-18M368 52c8-8 10-18 6-24"/>
  </g></svg>`;
}

// ---------- boot ----------
addEventListener('visibilitychange', () => { if (!document.hidden && S.fam && S.me != null && tab !== 'sync' && !$('#sheet').open) render(); });
render();
if (S.fam && S.me != null && !S.intro) showIntro();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
