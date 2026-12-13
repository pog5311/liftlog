'use strict';
/* Lift Log — gym, food and body tracker. Data lives in this browser and syncs to a JSON file in a private GitHub repo. */
{
/* ================= utilities ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ds = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ds(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ds(d); };
const nice = s => parse(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const short = s => parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(n) ? null : n; };
const r1 = n => Math.round(n * 10) / 10;
const sum = a => a.reduce((x, y) => x + y, 0);
const avg = a => a.length ? sum(a) / a.length : null;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const mmss = s => Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));
const hhmm = ms => { const m = Math.round(ms / 60000); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; };
const e1rm = (kg, reps) => kg && reps ? kg * (1 + reps / 30) : 0; // Epley estimate
const mondayOf = s => { const d = parse(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return ds(d); };
function canon(o) {
  if (Array.isArray(o)) return '[' + o.map(canon).join(',') + ']';
  if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}';
  return JSON.stringify(o);
}

/* ================= exercise library & programme ================= */
// inc = suggested weight step (kg). wt = uses external weight. unit = what the second number means.
const EX = {
  gs:  { n:'Goblet squat', m:'Legs', inc:2, wt:1, alt:['leg','ss','hs'], how:'Hold one dumbbell upright against your chest, feet a bit wider than shoulders, toes slightly out. Sit down between your heels until your thighs are at least parallel, then stand up.', cue:'Knees follow your toes; whole foot stays on the floor.', err:'Knees caving in or heels lifting.' },
  leg: { n:'Leg press', m:'Legs', inc:5, wt:1, alt:['gs','hs','ss'], how:'Back flat on the pad, feet shoulder-width mid-platform. Lower until knees are about 90°, then push up without locking your knees.', cue:'Lower back stays on the pad.', err:'Going so deep your hips curl up.' },
  hs:  { n:'Hack squat (machine)', m:'Legs', inc:5, wt:1, alt:['leg','gs'], how:'Shoulders under the pads, feet shoulder-width. Lower under control until thighs are about parallel, then drive up.', cue:'Push through the whole foot.', err:'Heels lifting or bouncing at the bottom.' },
  ss:  { n:'Dumbbell split squat', m:'Legs', inc:2, wt:1, unit:'reps/leg', alt:['gs','leg'], how:'Long stride stance, back heel up, dumbbells at your sides. Lower your back knee towards the floor, then push up through the front foot. Do all reps, then switch legs.', cue:'Torso tall, front knee over the middle of the foot.', err:'Stance too short, so the front heel lifts.' },
  rdl: { n:'Dumbbell Romanian deadlift', m:'Hamstrings', inc:2, wt:1, alt:['lc','be','ht'], how:'Hold dumbbells in front of your thighs, knees slightly bent. Push hips back and slide the weights down your legs until you feel a strong hamstring stretch, then drive hips forward.', cue:'Flat back; it is a hip hinge, not a squat.', err:'Rounding the lower back to reach further.' },
  lc:  { n:'Leg curl', m:'Hamstrings', inc:5, wt:1, alt:['rdl','be'], how:'Knees in line with the machine pivot, pad just above your heels. Curl heels towards glutes, pause, lower slowly.', cue:'Control the way down.', err:'Letting the weight drop.' },
  ht:  { n:'Hip thrust (machine or barbell)', m:'Glutes', inc:5, wt:1, alt:['rdl','be'], how:'Upper back on a bench, feet flat. Drive hips up until your body is straight from knees to shoulders, squeeze, lower.', cue:'Chin tucked, ribs down.', err:'Arching the lower back at the top.' },
  be:  { n:'Back extension', m:'Hamstrings', inc:2, wt:0, alt:['rdl','ht'], how:'Hips on the pad, ankles hooked. Hinge forward with a flat back, then raise until your body is straight. Hold a plate to make it harder.', cue:'Move from the hips.', err:'Over-arching at the top.' },
  bp:  { n:'Dumbbell bench press', m:'Chest', inc:2, wt:1, alt:['mcp','ip','pu'], how:'Lie on a flat bench, dumbbells above your chest, feet flat. Lower slowly to the sides of your chest with elbows about 45° from your body, then press up.', cue:'Squeeze your shoulder blades together.', err:'Bouncing the weights or flaring the elbows.' },
  ip:  { n:'Incline dumbbell press', m:'Chest', inc:2, wt:1, alt:['bp','mcp'], how:'Like the bench press, on a bench set to about 30°. Press up and slightly back over your upper chest.', cue:'Shoulder blades squeezed.', err:'Bench too steep (turns it into a shoulder press).' },
  mcp: { n:'Machine chest press', m:'Chest', inc:5, wt:1, alt:['bp','ip','pu'], how:'Handles at mid-chest height. Press forward until arms are nearly straight, return slowly.', cue:'Back flat against the pad.', err:'Shoulders rolling forward.' },
  pu:  { n:'Push-up', m:'Chest', inc:0, wt:0, alt:['bp','mcp'], how:'Hands slightly wider than shoulders, body straight. Lower your chest to just above the floor, push up. Use a bench under your hands to make it easier.', cue:'Body moves as one plank.', err:'Hips sagging.' },
  sp:  { n:'Seated dumbbell shoulder press', m:'Shoulders', inc:2, wt:1, alt:['msp'], how:'Upright bench, dumbbells at shoulder height, palms forward. Press overhead until arms are nearly straight, lower to shoulder height.', cue:'Ribs down, back against the pad.', err:'Arching your lower back.' },
  msp: { n:'Machine shoulder press', m:'Shoulders', inc:5, wt:1, alt:['sp'], how:'Handles at shoulder height. Press up until arms are nearly straight, lower under control.', cue:'Back against the pad.', err:'Shrugging the shoulders up.' },
  lr:  { n:'Dumbbell lateral raise', m:'Shoulders', inc:1, wt:1, alt:['fp'], how:'Light dumbbells at your sides. Raise them out to the side to shoulder height with a slight elbow bend, lower slowly.', cue:'Lead with the elbows.', err:'Swinging or going too heavy.' },
  lp:  { n:'Lat pulldown', m:'Back', inc:5, wt:1, alt:['apu','row'], how:'Thighs under the pad, grip a bit wider than shoulders. Lean back slightly and pull the bar to your upper chest, then let it rise slowly.', cue:'Think "elbows to back pockets".', err:'Swinging your body back to move the weight.' },
  apu: { n:'Assisted pull-up', m:'Back', inc:5, wt:1, alt:['lp'], how:'Knees on the pad, grip just wider than shoulders. Pull until your chin passes the bar, lower fully. More assistance weight makes it easier.', cue:'Chest up towards the bar.', err:'Half reps.' },
  row: { n:'Seated cable row', m:'Back', inc:5, wt:1, alt:['csr','lp'], how:'Feet on the platform, knees slightly bent, chest up. Pull the handle to your lower ribs, squeezing your shoulder blades, then extend slowly.', cue:'Torso stays mostly still.', err:'Rocking back and forth.' },
  csr: { n:'Chest-supported dumbbell row', m:'Back', inc:2, wt:1, alt:['row'], how:'Lie face down on an incline bench, dumbbells hanging. Row them to your hips, squeeze, lower.', cue:'Elbows close to your sides.', err:'Lifting your chest off the pad.' },
  fp:  { n:'Cable face pull', m:'Shoulders', inc:2.5, wt:1, alt:['lr'], how:'Rope at face height. Pull towards your face, separating the ends, finishing with hands beside your ears and elbows high.', cue:'Slow and light.', err:'Going too heavy and leaning back.' },
  cu:  { n:'Dumbbell curl', m:'Arms', inc:1, wt:1, alt:[], how:'Dumbbells at your sides, palms forward. Curl up without moving your elbows, lower slowly.', cue:'Elbows pinned to your sides.', err:'Swinging the body.' },
  tp:  { n:'Cable triceps pushdown', m:'Arms', inc:2.5, wt:1, alt:[], how:'Rope or bar at the top of a cable. Elbows by your sides, push down until arms are straight, return slowly.', cue:'Only the forearms move.', err:'Elbows drifting forward.' },
  pl:  { n:'Plank', m:'Core', inc:0, wt:0, unit:'sec', alt:['db'], how:'Forearms on the floor, elbows under shoulders, body straight from head to heels. Squeeze glutes and brace your stomach.', cue:'Stop the set when your form breaks.', err:'Hips sagging or pushed up high.' },
  db:  { n:'Dead bug', m:'Core', inc:0, wt:0, unit:'reps/side', alt:['pl'], how:'On your back, arms to the ceiling, knees bent 90° above hips. Lower opposite arm and leg towards the floor while pressing your lower back down, return, switch.', cue:'Exhale as you reach out.', err:'Lower back lifting; shorten the reach if it does.' }
};
// [exercise id, sets, low, high]
const PROGRAM = {
  A: [['gs',3,8,12],['bp',3,8,12],['lp',3,10,12],['rdl',3,10,12],['fp',2,12,15],['pl',3,20,40]],
  B: [['leg',3,10,12],['row',3,10,12],['sp',3,8,12],['lc',3,10,15],['ip',2,10,12],['db',3,8,8]]
};
const unitOf = id => EX[id]?.unit || 'reps';

const BUILTIN_FOODS = [
  ['Skyr, 250 g',150,25,10,0],['Magere kwark, 250 g',150,25,10,0],['Greek yoghurt 0%, 200 g',115,20,8,0],['Chicken breast, 150 g cooked',240,45,0,5],
  ['Eggs, 3 large',220,19,1,15],['Tuna, 1 can drained',110,25,0,1],['Whey protein, 1 scoop',120,24,3,2],['Lean beef mince 5%, 150 g raw',190,31,0,7],
  ['Salmon, 150 g',310,30,0,20],['Turkey slices, 100 g',105,22,1,2],['Cottage cheese, 200 g',180,24,6,8],['Tofu, 150 g',190,20,3,11],
  ['Oats, 40 g',150,5,24,3],['Rice, 75 g dry',270,5,59,1],['Pasta, 80 g dry',285,10,57,1],['Potatoes, 250 g',190,5,42,0],
  ['Wholegrain bread, 2 slices',200,8,34,3],['Wrap, 1 large',190,6,32,4],['Banana',100,1,23,0],['Apple',80,0,19,0],
  ['Berries, 100 g',45,1,10,0],['Mixed nuts, 30 g',180,6,5,16],['Peanut butter, 1 tbsp',95,4,3,8],['Olive oil, 1 tbsp',120,0,0,14],
  ['Cheese, 30 g',120,8,0,10],['Hummus, 2 tbsp',70,2,4,5],['Milk semi-skimmed, 250 ml',115,9,12,4],['Avocado, half',120,1,6,11],
  ['Protein bar',200,20,20,7],['Beer, 330 ml',140,1,11,0],['Wine, 175 ml',150,0,4,0],['Latte, medium',150,9,14,6]
];
const MEALS = [['b','Breakfast'],['l','Lunch'],['d','Dinner'],['s','Snacks']];

/* ================= data store ================= */
const DEF_SETTINGS = { kcal:2300, p:170, c:250, f:70, water:8, days:3, rest:90, u:0 };
const COLS = ['sessions','food','weight','runs','foods'];
const blank = () => ({ v:1, sessions:{}, food:{}, weight:{}, runs:{}, foods:{}, settings:{ ...DEF_SETTINGS }, del:{} });
function normalize(x) { const b = blank(); if (!x || typeof x !== 'object') return b; for (const c of COLS) b[c] = (x[c] && typeof x[c] === 'object') ? x[c] : {}; b.settings = { ...DEF_SETTINGS, ...(x.settings || {}) }; b.del = x.del || {}; return b; }
let D = blank();
const LS = { get(k, d) { try { const v = localStorage.getItem('liftlog_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('liftlog_' + k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem('liftlog_' + k); } catch (e) {} } };
const saveLocal = () => LS.set('data', D);
function put(col, id, obj) { obj.u = Date.now(); D[col][id] = obj; delete D.del[col + '/' + id]; saveLocal(); queueSync(); }
function remove(col, id) { delete D[col][id]; D.del[col + '/' + id] = Date.now(); saveLocal(); queueSync(); }
function setSettings(o) { D.settings = { ...D.settings, ...o, u: Date.now() }; saveLocal(); queueSync(); }
function merge(a, b) {
  const r = blank();
  r.del = { ...(a.del || {}) };
  for (const [k, t] of Object.entries(b.del || {})) if (!r.del[k] || r.del[k] < t) r.del[k] = t;
  const cutoff = Date.now() - 120 * 864e5;
  for (const k of Object.keys(r.del)) if (r.del[k] < cutoff) delete r.del[k];
  for (const c of COLS) {
    const A = a[c] || {}, B = b[c] || {};
    for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
      const x = A[k], y = B[k];
      const v = !x ? y : !y ? x : ((y.u || 0) > (x.u || 0) ? y : x);
      const t = r.del[c + '/' + k];
      if (v && !(t && t >= (v.u || 0))) r[c][k] = v;
    }
  }
  const sa = a.settings || {}, sb = b.settings || {};
  r.settings = { ...DEF_SETTINGS, ...((sb.u || 0) > (sa.u || 0) ? sb : sa) };
  return r;
}

/* ================= GitHub sync ================= */
const ghCfg = () => { const c = LS.get('gh', null); return c && c.owner && c.repo && c.token ? { branch:'main', path:'data.json', ...c } : null; };
const b64e = s => btoa(unescape(encodeURIComponent(s)));
const b64d = s => decodeURIComponent(escape(atob(String(s).replace(/\s/g, ''))));
const sync$ = { status:'local', msg:'', at:LS.get('syncedAt', null), busy:false, again:false, timer:null };
function ghUrl(c) { return 'https://api.github.com/repos/' + encodeURIComponent(c.owner) + '/' + encodeURIComponent(c.repo) + '/contents/' + c.path.split('/').map(encodeURIComponent).join('/'); }
function ghFetch(c, method, body, accept = 'application/vnd.github+json') {
  const url = ghUrl(c) + (method === 'GET' ? '?ref=' + encodeURIComponent(c.branch) : '');
  const h = { Authorization: 'Bearer ' + c.token, Accept: accept };
  if (body) h['Content-Type'] = 'application/json';
  return fetch(url, { method, headers: h, cache: 'no-store', body: body ? JSON.stringify(body) : undefined });
}
function ghError(status) {
  if (status === 401) return 'GitHub rejected the token. Check it or create a new one.';
  if (status === 403) return 'The token can’t write to this repo. It needs Contents: Read and write.';
  if (status === 404) return 'Repo or branch not found, or the token can’t see it. Check owner, repo and branch.';
  if (status === 409 || status === 422) return 'Someone else saved at the same time. Try syncing again.';
  return 'GitHub error ' + status + '. Try again later.';
}
function queueSync(ms = 1500) { clearTimeout(sync$.timer); if (!ghCfg()) { setSync('local'); return; } setSync('pending'); sync$.timer = setTimeout(() => sync(), ms); }
async function sync() {
  const c = ghCfg();
  if (!c) { setSync('local'); return false; }
  if (!navigator.onLine) { setSync('offline'); return false; }
  if (sync$.busy) { sync$.again = true; return false; }
  sync$.busy = true; setSync('busy');
  const before = canon(D);
  let ok = false;
  try {
    for (let i = 0; i < 3; i++) {
      const g = await ghFetch(c, 'GET');
      let remote = blank(), sha, remoteCanon = null;
      if (g.status === 200) {
        const j = await g.json();
        sha = j.sha;
        let text;
        if (j.content || !j.size) text = b64d(j.content || '');
        else {
          // Files over 1 MB come back without content: fetch the raw file instead (works up to 100 MB).
          const r = await ghFetch(c, 'GET', null, 'application/vnd.github.raw+json');
          if (!r.ok) throw new Error(ghError(r.status));
          text = await r.text();
        }
        try { remote = normalize(JSON.parse(text || '{}')); } catch (e) { throw new Error('The data file in your repo isn’t valid JSON. Fix or delete it on GitHub.'); }
        remoteCanon = canon(remote);
      } else if (g.status !== 404) throw new Error(ghError(g.status));
      D = merge(D, remote); saveLocal();
      if (remoteCanon !== null && canon(D) === remoteCanon) { ok = true; break; }
      const body = { message: 'Lift Log update ' + new Date().toISOString().slice(0, 16).replace('T', ' '), content: b64e(JSON.stringify(D)), branch: c.branch };
      if (sha) body.sha = sha;
      const p = await ghFetch(c, 'PUT', body);
      if (p.ok) { ok = true; break; }
      if ((p.status === 409 || p.status === 422) && i < 2) continue;
      throw new Error(ghError(p.status));
    }
    sync$.at = Date.now(); LS.set('syncedAt', sync$.at); setSync('ok');
  } catch (e) {
    setSync(navigator.onLine ? 'error' : 'offline', e && e.message ? (e.message === 'Failed to fetch' ? 'Couldn’t reach GitHub.' : e.message) : 'Sync failed.');
  } finally {
    sync$.busy = false;
    if (sync$.again) { sync$.again = false; queueSync(300); }
  }
  if (canon(D) !== before) softRender();
  return ok;
}
function setSync(s, msg = '') {
  sync$.status = s; sync$.msg = msg;
  const p = $('#syncPill'); if (!p) return;
  p.className = 'pill' + (s === 'ok' ? ' ok' : s === 'busy' || s === 'pending' ? ' busy' : s === 'error' ? ' err' : '');
  p.textContent = s === 'local' ? 'Saved on this device' : s === 'busy' ? 'Syncing…' : s === 'pending' ? 'Saving…' : s === 'offline' ? 'Offline: will sync' : s === 'error' ? 'Sync problem' : 'Synced';
  p.title = msg;
  if (curView === 'more') { const el = $('#syncStatus'); if (el) el.innerHTML = syncStatusHtml(); }
}
function syncStatusHtml() {
  const c = ghCfg();
  if (!c) return 'Not connected. Your data is saved in this browser only.';
  const when = sync$.at ? 'Last synced ' + new Date(sync$.at).toLocaleString('en-GB', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }) + '.' : 'Not synced yet.';
  return 'Connected to <code>' + esc(c.owner + '/' + c.repo) + '</code> (' + esc(c.path) + '). ' + when + (sync$.status === 'error' || sync$.status === 'offline' ? ' <strong class="up">' + esc(sync$.msg || 'Offline: changes will sync when you’re back online.') + '</strong>' : '');
}

/* ================= UI helpers ================= */
let tt;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2400); }
let sheetClose = null;
function openSheet(title, html, mount, onClose) {
  $('#sheetTitle').textContent = title; $('#sheetBody').innerHTML = html; $('#sheet').hidden = false; sheetClose = onClose || null;
  document.body.style.overflow = 'hidden';
  if (mount) mount($('#sheetBody'));
}
function closeSheet() { $('#sheet').hidden = true; $('#sheetBody').innerHTML = ''; document.body.style.overflow = ''; const f = sheetClose; sheetClose = null; if (f) f(); }
$('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
function meter(label, v, t, unit, cls = '') {
  const over = v > t * 1.05;
  return `<div class="meter"><div class="between"><span>${label}</span><span><strong>${Math.round(v)}</strong> / ${t} ${unit}</span></div>
  <div class="bar ${over ? 'over' : ''}"><i class="${cls}" style="width:${Math.min(100, t ? v / t * 100 : 0)}%"></i></div>
  <p class="mut small" style="margin:3px 0 0">${v <= t ? Math.round(t - v) + ' ' + unit + ' left' : Math.round(v - t) + ' ' + unit + ' over'}</p></div>`;
}

/* ================= derived data ================= */
const sessionsSorted = () => Object.values(D.sessions).sort((a, b) => (b.date + (b.start || 0)).localeCompare(a.date + (a.start || 0)));
const firstDate = () => { const s = Object.values(D.sessions).map(x => x.date).sort()[0]; return s || today(); };
const weekNo = () => Math.floor((parse(today()) - parse(mondayOf(firstDate()))) / (7 * 864e5)) + 1;
function phase() {
  const w = weekNo(), n = Object.keys(D.sessions).length;
  if (n === 0 || w <= 2) return { sets: 2, label: 'Learning phase (weeks 1–2): 2 sets per exercise, comfortable weights. Focus on technique.' };
  if (w % 9 === 0) return { sets: 'half', label: 'Easier week (week ' + w + '): about half the sets, slightly lighter. Recovery helps you progress.' };
  return { sets: null, label: 'Week ' + w + ': full programme. Beat last session by a rep or a little weight.' };
}
function nextWorkout() { const s = sessionsSorted(); const t = s.find(x => x.date === today()); if (t) return t.w === 'A' ? 'B' : 'A'; return s.length ? (s[0].w === 'A' ? 'B' : 'A') : 'A'; }
function lastOf(exId, beforeDate = '9999') { return sessionsSorted().find(s => s.date <= beforeDate && s.ex && s.ex.some(e => e.id === exId && e.sets.some(x => x.done))); }
function lastSets(exId) { const s = lastOf(exId); if (!s) return null; const e = s.ex.find(e => e.id === exId); return { date: s.date, sets: e.sets.filter(x => x.done) }; }
function suggest(exId, lo, hi) {
  const L = lastSets(exId); const ex = EX[exId];
  if (!L || !L.sets.length) return null;
  const best = L.sets.reduce((a, b) => ((b.kg || 0) > (a.kg || 0) ? b : a), L.sets[0]);
  const allTop = L.sets.every(x => (x.reps || 0) >= hi);
  if (ex.wt && allTop && ex.inc) return { kg: r1((best.kg || 0) + ex.inc), reps: lo, up: true };
  return { kg: best.kg ?? null, reps: Math.min(hi, (Math.min(...L.sets.map(x => x.reps || 0)) || lo) + 1), up: false };
}
function bestE1(exId, excludeId) {
  let b = 0;
  for (const s of Object.values(D.sessions)) { if (s.id === excludeId || !s.ex) continue; for (const e of s.ex) if (e.id === exId) for (const x of e.sets) if (x.done) b = Math.max(b, EX[exId]?.wt ? e1rm(x.kg, x.reps) : (x.reps || 0)); }
  return b;
}
const sessionVolume = s => sum((s.ex || []).flatMap(e => e.sets.filter(x => x.done).map(x => (x.kg || 0) * (x.reps || 0))));
const doneSets = s => sum((s.ex || []).map(e => e.sets.filter(x => x.done).length));
const dayItems = d => (D.food[d] && D.food[d].items) || [];
const dayTotals = d => { const it = dayItems(d); const t = k => sum(it.map(x => (+x[k] || 0) * (x.q || 1))); return { k: t('k'), p: t('p'), c: t('c'), f: t('f') }; };
const weights = () => Object.entries(D.weight).map(([d, v]) => ({ d, kg: +v.kg, waist: v.waist != null ? +v.waist : null })).filter(x => !isNaN(x.kg)).sort((a, b) => a.d.localeCompare(b.d));
function weekAvg(endDate) { const from = addDays(endDate, -7); return avg(weights().filter(x => x.d > from && x.d <= endDate).map(x => x.kg)); }
function activityByDay() { const m = {}; for (const s of Object.values(D.sessions)) (m[s.date] = m[s.date] || {}).gym = 1; for (const r of Object.values(D.runs)) (m[r.date] = m[r.date] || {}).run = 1; return m; }
function weekStreak() {
  const goal = D.settings.days || 3; const per = {};
  for (const s of Object.values(D.sessions)) { const m = mondayOf(s.date); per[m] = (per[m] || 0) + 1; }
  let w = mondayOf(today()), n = 0;
  if ((per[w] || 0) >= goal) n++;
  w = addDays(w, -7);
  while ((per[w] || 0) >= goal) { n++; w = addDays(w, -7); }
  return n;
}

/* ================= active workout ================= */
let A = LS.get('active', null); // { w, start, ex:[{id,lo,hi,sets:[{kg,reps,done}]}], notes }
const saveActive = () => { if (A) LS.set('active', A); else LS.del('active'); };
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) {}
}
function startWorkout(w) {
  const ph = phase();
  A = { w, start: Date.now(), notes: '', ex: PROGRAM[w].map(([id, sets, lo, hi]) => {
    const n = ph.sets === 2 ? Math.min(2, sets) : ph.sets === 'half' ? Math.max(1, Math.ceil(sets / 2)) : sets;
    return { id, lo, hi, sets: Array.from({ length: n }, () => ({ kg: null, reps: null, done: false })) };
  }) };
  saveActive(); keepAwake(true); renderWorkout(); window.scrollTo(0, 0);
}
function exCard(e, i) {
  const ex = EX[e.id], L = lastSets(e.id), sg = suggest(e.id, e.lo, e.hi), u = unitOf(e.id);
  const lastTxt = L ? 'Last ' + short(L.date) + ': ' + L.sets.map(x => (ex.wt && x.kg != null ? x.kg + '×' : '') + (x.reps ?? '–')).join(', ') : 'First time: pick a weight you could lift about 12 times.';
  const hint = sg ? (sg.up ? `<span class="hint">↑ Top of range last time: try ${sg.kg} kg</span>` : (ex.wt && sg.kg != null ? `<span class="hint">Aim: ${sg.kg} kg × ${sg.reps}</span>` : `<span class="hint">Aim: ${sg.reps} ${esc(u)}</span>`)) : '';
  const rows = e.sets.map((s, j) => `<div class="set ${s.done ? 'done' : ''}" data-ex="${i}" data-set="${j}">
    <span class="n">${j + 1}</span>
    ${ex.wt ? `<input type="number" inputmode="decimal" step="0.5" min="0" data-k="kg" value="${s.kg ?? ''}" placeholder="${sg && sg.kg != null ? sg.kg : 'kg'}" aria-label="${esc(ex.n)} set ${j + 1} weight">` : `<input type="number" inputmode="decimal" step="0.5" min="0" data-k="kg" value="${s.kg ?? ''}" placeholder="+kg" aria-label="${esc(ex.n)} set ${j + 1} added weight (optional)">`}
    <input type="number" inputmode="numeric" min="0" data-k="reps" value="${s.reps ?? ''}" placeholder="${sg ? sg.reps : e.lo}" aria-label="${esc(ex.n)} set ${j + 1} ${esc(u)}">
    <button type="button" class="tick" data-act="tick" aria-label="Mark set ${j + 1} done" aria-pressed="${s.done}">✓</button></div>`).join('');
  return `<article class="card ex" id="ex-${i}">
    <div class="between"><h3>${esc(ex.n)}</h3><span class="tag">${e.sets.length} × ${e.lo === e.hi ? e.lo : e.lo + '–' + e.hi} ${esc(u)}</span></div>
    <p class="last">${esc(lastTxt)}</p>${hint}
    <div class="set-head" style="margin-top:10px"><span>Set</span><span>${ex.wt ? 'kg' : '+kg'}</span><span>${esc(u)}</span><span>Done</span></div>
    <div class="sets">${rows}</div>
    <div class="ex-actions">
      <button type="button" class="chip" data-act="addset" data-ex="${i}">+ Set</button>
      <button type="button" class="chip" data-act="swap" data-ex="${i}">Swap</button>
      <button type="button" class="chip" data-act="guide" data-id="${e.id}">How to</button>
      <button type="button" class="chip" data-act="rmex" data-ex="${i}" aria-label="Remove ${esc(ex.n)}">Remove</button>
    </div></article>`;
}
function renderWorkout() {
  const v = $('#v-workout');
  if (!A) {
    const w = wState.pick || nextWorkout(), ph = phase();
    const recent = sessionsSorted().slice(0, 5);
    v.innerHTML = `<div class="banner">${esc(ph.label)}</div>
    <div class="card"><p class="kicker">Choose workout</p>
      <div class="seg" role="group" aria-label="Workout">${['A','B'].map(x => `<button type="button" data-pick="${x}" aria-pressed="${x === w}">Workout ${x}${x === nextWorkout() ? ' · next' : ''}</button>`).join('')}</div>
      <table class="t" style="margin-top:12px"><tbody>${PROGRAM[w].map(([id, s, lo, hi]) => `<tr><td>${esc(EX[id].n)}</td><td class="mut">${s} × ${lo === hi ? lo : lo + '–' + hi}</td></tr>`).join('')}</tbody></table>
      <button type="button" class="btn block" data-act="start" data-w="${w}" style="margin-top:14px">Start Workout ${w}</button>
    </div>
    <div class="card"><div class="between"><h3>Cardio</h3><button type="button" class="btn sm dark" data-act="logrun">Log a run</button></div>
      <p class="mut small">Keep runs easy, at a pace where you can hold a conversation.</p></div>
    <div class="card"><h3>Recent workouts</h3><div class="list" style="margin-top:6px">${recent.length ? recent.map(sessionRow).join('') : '<p class="empty">No workouts yet. Your first one is a tap away.</p>'}</div></div>`;
    return;
  }
  v.innerHTML = `<div class="wk-head between"><div><p class="kicker" style="margin:0">Workout ${A.w} · in progress</p><span class="clock" id="clock">0:00</span></div>
    <button type="button" class="btn" data-act="finish">Finish</button></div>
    ${A.ex.map(exCard).join('')}
    <div class="card"><button type="button" class="btn ghost block" data-act="addex">+ Add an exercise</button>
    <label class="f" for="wnotes">Notes</label><textarea id="wnotes" placeholder="How did it feel? Anything to change next time?">${esc(A.notes || '')}</textarea></div>
    <button type="button" class="btn ghost block" data-act="discard" style="margin-bottom:20px">Discard workout</button>`;
  tickClock();
}
const wState = { pick: null };
function sessionRow(s) {
  const dur = s.end && s.start ? ' · ' + hhmm(s.end - s.start) : '';
  return `<div class="between"><div><strong>${esc(nice(s.date))}</strong> · Workout ${esc(s.w)}<br><span class="mut small">${doneSets(s)} sets · ${Math.round(sessionVolume(s)).toLocaleString('en-GB')} kg volume${dur}</span></div>
    <button type="button" class="chip" data-act="viewsession" data-id="${esc(s.id)}">View</button></div>`;
}
function tickClock() { const c = $('#clock'); if (c && A) c.textContent = mmss((Date.now() - A.start) / 1000); }
setInterval(tickClock, 1000);

function finishSummary() {
  const done = A.ex.filter(e => e.sets.some(s => s.done));
  if (!done.length) { toast('Tick off at least one set first'); return; }
  const id = today() + '-' + A.start.toString(36);
  const sess = { id, date: today(), w: A.w, start: A.start, end: Date.now(), notes: A.notes || '', ex: A.ex.map(e => ({ id: e.id, lo: e.lo, hi: e.hi, sets: e.sets.filter(s => s.done).map(s => ({ kg: s.kg, reps: s.reps, done: true })) })).filter(e => e.sets.length) };
  const prs = [];
  for (const e of sess.ex) {
    const prev = bestE1(e.id, null); if (!prev) continue;
    const wt = EX[e.id].wt;
    const now = Math.max(...e.sets.map(s => wt ? e1rm(s.kg, s.reps) : (s.reps || 0)));
    if (now > prev + 0.01) { const b = e.sets.reduce((a, s) => ((wt ? e1rm(s.kg, s.reps) : s.reps) > (wt ? e1rm(a.kg, a.reps) : a.reps) ? s : a)); prs.push(EX[e.id].n + ': ' + (wt ? b.kg + ' kg × ' + b.reps : b.reps + ' ' + unitOf(e.id))); }
  }
  const skipped = A.ex.reduce((n, e) => n + e.sets.filter(s => !s.done).length, 0);
  openSheet('Workout complete', `
    <div class="grid2" style="margin:8px 0 12px">
      <div class="stat"><span class="big">${hhmm(sess.end - sess.start)}</span><span>duration</span></div>
      <div class="stat"><span class="big">${doneSets(sess)}</span><span>sets done</span></div>
      <div class="stat"><span class="big">${Math.round(sessionVolume(sess)).toLocaleString('en-GB')}</span><span>kg total volume</span></div>
      <div class="stat"><span class="big">${prs.length}</span><span>personal records</span></div>
    </div>
    ${prs.map(p => `<div class="pr">🏆 New best: ${esc(p)}</div>`).join('')}
    ${skipped ? `<p class="mut small">${skipped} unticked set${skipped > 1 ? 's' : ''} won't be saved.</p>` : ''}
    <button type="button" class="btn block" id="saveSess" style="margin-top:10px">Save workout</button>
    <button type="button" class="btn ghost block" data-close style="margin-top:8px">Keep training</button>`,
    b => b.querySelector('#saveSess').addEventListener('click', () => {
      put('sessions', id, sess); A = null; saveActive(); keepAwake(false); stopRest(); closeSheet(); renderAll(); location.hash = '#home'; toast(prs.length ? 'Saved, with ' + prs.length + ' new PR' + (prs.length > 1 ? 's' : '') + ' 🏆' : 'Workout saved 💪');
    }));
}
function swapSheet(i) {
  const cur = A.ex[i], ex = EX[cur.id];
  const alts = [...(ex.alt || []), ...Object.keys(EX).filter(k => EX[k].m === ex.m && k !== cur.id && !(ex.alt || []).includes(k))];
  openSheet('Swap ' + ex.n, `<p class="mut small">Pick a replacement for today, for example if the machine is busy. Sets and reps stay the same.</p>
    <div class="results">${alts.map(k => `<button type="button" data-k="${k}"><span>${esc(EX[k].n)}</span><small>${esc(EX[k].m)}</small></button>`).join('') || '<p class="empty">No alternatives listed.</p>'}</div>`,
    b => b.addEventListener('click', e => { const t = e.target.closest('[data-k]'); if (!t) return; A.ex[i] = { ...cur, id: t.dataset.k, sets: cur.sets.map(() => ({ kg: null, reps: null, done: false })) }; saveActive(); closeSheet(); renderWorkout(); }));
}
function addExSheet() {
  const groups = {}; for (const [k, e] of Object.entries(EX)) (groups[e.m] = groups[e.m] || []).push(k);
  openSheet('Add an exercise', Object.entries(groups).map(([m, ks]) => `<p class="kicker" style="margin-top:10px">${esc(m)}</p><div class="results">${ks.map(k => `<button type="button" data-k="${k}"><span>${esc(EX[k].n)}</span><small>3 × 10–12</small></button>`).join('')}</div>`).join(''),
    b => b.addEventListener('click', e => { const t = e.target.closest('[data-k]'); if (!t) return; const k = t.dataset.k; const lo = EX[k].unit === 'sec' ? 20 : 10, hi = EX[k].unit === 'sec' ? 40 : 12; A.ex.push({ id: k, lo, hi, sets: [0, 1, 2].map(() => ({ kg: null, reps: null, done: false })) }); saveActive(); closeSheet(); renderWorkout(); setTimeout(() => $('#ex-' + (A.ex.length - 1))?.scrollIntoView({ behavior: 'smooth' }), 50); }));
}
function guideSheet(id) { const e = EX[id]; openSheet(e.n, `<p class="kicker">${esc(e.m)}</p><p>${esc(e.how)}</p><p><strong>Cue:</strong> ${esc(e.cue)}</p><p><strong>Avoid:</strong> ${esc(e.err)}</p><p><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(e.n + ' proper form')}" target="_blank" rel="noopener">Watch a form video on YouTube ↗</a></p>`); }
function viewSession(id) {
  const s = D.sessions[id]; if (!s) return;
  openSheet(nice(s.date) + ' · Workout ' + s.w, `<p class="mut small">${doneSets(s)} sets · ${Math.round(sessionVolume(s)).toLocaleString('en-GB')} kg volume${s.end ? ' · ' + hhmm(s.end - s.start) : ''}</p>
    <table class="t"><tbody>${(s.ex || []).map(e => `<tr><td>${esc(EX[e.id]?.n || e.id)}</td><td>${e.sets.map(x => (EX[e.id]?.wt && x.kg != null ? x.kg + '×' : (x.kg ? '+' + x.kg + 'kg ' : '')) + (x.reps ?? '–')).join(', ')}</td></tr>`).join('')}</tbody></table>
    ${s.notes ? `<p><strong>Notes:</strong> ${esc(s.notes)}</p>` : ''}
    <button type="button" class="btn block" id="editSess" style="margin-top:12px">Edit sets</button>
    <button type="button" class="btn ghost block" id="delSess" style="margin-top:8px">Delete this workout</button>`,
    b => {
      b.querySelector('#editSess').addEventListener('click', () => { closeSheet(); editSession(id); });
      b.querySelector('#delSess').addEventListener('click', () => { if (confirm('Delete this workout? This can’t be undone.')) { remove('sessions', id); closeSheet(); renderAll(); toast('Workout deleted'); } });
    });
}
function editSession(id) {
  const s = D.sessions[id]; if (!s) return;
  const ex = (s.ex || []).map(e => ({ ...e, sets: e.sets.map(x => ({ ...x })) }));
  const html = ex.map((e, i) => {
    const def = EX[e.id], wt = def?.wt, u = unitOf(e.id), name = def?.n || e.id;
    return `<div class="es"><p class="kicker" style="margin-top:14px">${esc(name)}</p>
    <div class="set-head"><span>Set</span><span>${wt ? 'kg' : '+kg'}</span><span>${esc(u)}</span><span>Remove</span></div>
    <div class="sets">${e.sets.map((x, j) => `<div class="set" data-ex="${i}" data-set="${j}"><span class="n">${j + 1}</span>
      <input type="number" inputmode="decimal" step="0.5" min="0" data-k="kg" value="${x.kg ?? ''}" placeholder="${wt ? 'kg' : '+kg'}" aria-label="${esc(name)} set ${j + 1} weight">
      <input type="number" inputmode="numeric" min="0" data-k="reps" value="${x.reps ?? ''}" aria-label="${esc(name)} set ${j + 1} ${esc(u)}">
      <button type="button" class="tick" data-rm aria-label="Remove ${esc(name)} set ${j + 1}">×</button></div>`).join('')}</div></div>`;
  }).join('');
  openSheet('Edit ' + nice(s.date), `<p class="mut small">Fix a mistyped weight or rep count. Changes update your PRs and next suggestions.</p>${html}
    <label class="f" for="esNotes">Notes</label><textarea id="esNotes">${esc(s.notes || '')}</textarea>
    <button type="button" class="btn block" id="esSave" style="margin-top:12px">Save changes</button>
    <button type="button" class="btn ghost block" data-close style="margin-top:8px">Cancel</button>`,
    b => {
      b.addEventListener('input', e => { const row = e.target.closest('.set'); if (!row) return; ex[+row.dataset.ex].sets[+row.dataset.set][e.target.dataset.k] = num(e.target.value); });
      b.addEventListener('click', e => { const t = e.target.closest('[data-rm]'); if (!t) return; const row = t.closest('.set'); ex[+row.dataset.ex].sets[+row.dataset.set].gone = true; row.hidden = true; const box = row.closest('.es'); if (![...box.querySelectorAll('.set')].some(r => !r.hidden)) box.hidden = true; });
      b.querySelector('#esSave').addEventListener('click', () => {
        const out = ex.map(e => ({ ...e, sets: e.sets.filter(x => !x.gone && x.reps != null).map(({ gone, ...x }) => ({ ...x, done: true })) })).filter(e => e.sets.length);
        if (!out.length) { toast('Keep at least one set, or delete the workout instead'); return; }
        put('sessions', id, { ...s, ex: out, notes: $('#esNotes').value.trim() }); closeSheet(); renderAll(); toast('Workout updated');
      });
    });
}
function runSheet() {
  openSheet('Log a run', `<div class="form-grid">
    <div><label class="f" for="rd">Date</label><input type="date" id="rd" value="${today()}" max="${today()}"></div>
    <div><label class="f" for="rk">Distance (km)</label><input type="number" id="rk" inputmode="decimal" step="0.01" min="0" placeholder="5"></div>
    <div><label class="f" for="rm">Time (minutes)</label><input type="number" id="rm" inputmode="decimal" step="0.1" min="0" placeholder="30"></div>
    <div><label class="f" for="rt">Type</label><select id="rt"><option>Easy</option><option>Run-walk</option><option>Long</option><option>Intervals</option></select></div></div>
    <label class="f" for="rn">Notes</label><input type="text" id="rn" placeholder="Optional">
    <p class="mut small" id="rpace"></p>
    <button type="button" class="btn block" id="rsave">Save run</button>`,
    b => {
      const pace = () => { const k = num($('#rk').value), m = num($('#rm').value); $('#rpace').textContent = k && m ? 'Pace: ' + mmss(m * 60 / k) + ' per km' : ''; };
      b.addEventListener('input', pace);
      $('#rsave').addEventListener('click', () => { const k = num($('#rk').value), m = num($('#rm').value); if (!k || !m) { toast('Enter distance and time'); return; } const id = uid(); put('runs', id, { id, date: $('#rd').value || today(), km: k, min: m, type: $('#rt').value, note: $('#rn').value.trim() }); closeSheet(); renderAll(); toast('Run saved 🏃'); });
    });
}
$('#v-workout').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const act = b.dataset.act;
  if (b.dataset.pick) { wState.pick = b.dataset.pick; renderWorkout(); return; }
  if (act === 'start') return startWorkout(b.dataset.w);
  if (act === 'logrun') return runSheet();
  if (act === 'viewsession') return viewSession(b.dataset.id);
  if (!A) return;
  if (act === 'tick') {
    const row = b.closest('.set'), i = +row.dataset.ex, j = +row.dataset.set, s = A.ex[i].sets[j];
    if (!s.done) {
      const ins = row.querySelectorAll('input');
      if (s.kg == null && ins[0].placeholder && !isNaN(+ins[0].placeholder) && EX[A.ex[i].id].wt) s.kg = +ins[0].placeholder;
      if (s.reps == null && !isNaN(+ins[1].placeholder)) s.reps = +ins[1].placeholder;
      s.done = true; startRest(D.settings.rest || 90);
    } else s.done = false;
    saveActive();
    row.classList.toggle('done', s.done); b.setAttribute('aria-pressed', s.done);
    const ins = row.querySelectorAll('input'); ins[0].value = s.kg ?? ''; ins[1].value = s.reps ?? '';
    return;
  }
  if (act === 'addset') { const ex = A.ex[+b.dataset.ex], last = ex.sets[ex.sets.length - 1] || {}; ex.sets.push({ kg: last.kg ?? null, reps: null, done: false }); saveActive(); renderWorkoutKeepScroll(); return; }
  if (act === 'swap') return swapSheet(+b.dataset.ex);
  if (act === 'guide') return guideSheet(b.dataset.id);
  if (act === 'rmex') { if (confirm('Remove ' + EX[A.ex[+b.dataset.ex].id].n + ' from today’s workout?')) { A.ex.splice(+b.dataset.ex, 1); saveActive(); renderWorkoutKeepScroll(); } return; }
  if (act === 'addex') return addExSheet();
  if (act === 'finish') return finishSummary();
  if (act === 'discard') { if (confirm('Discard this workout? Nothing from it will be saved.')) { A = null; saveActive(); keepAwake(false); stopRest(); renderWorkout(); } }
});
function renderWorkoutKeepScroll() { const y = window.scrollY; renderWorkout(); window.scrollTo(0, y); }
$('#v-workout').addEventListener('input', e => {
  if (!A) return;
  if (e.target.id === 'wnotes') { A.notes = e.target.value; saveActive(); return; }
  const row = e.target.closest('.set'); if (!row) return;
  A.ex[+row.dataset.ex].sets[+row.dataset.set][e.target.dataset.k] = num(e.target.value); saveActive();
});

/* ================= rest timer ================= */
let restEnd = 0, restTotal = 90, restInt = null, audioCtx = null;
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25].forEach(t => { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.25, audioCtx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + t + 0.2); o.connect(g).connect(audioCtx.destination); o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.2); });
  } catch (e) {}
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
}
function startRest(sec) {
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume && audioCtx.resume(); } catch (e) {}
  restTotal = sec; restEnd = Date.now() + sec * 1000; $('#rest').hidden = false; clearInterval(restInt); restInt = setInterval(restTick, 250); restTick();
}
function restTick() {
  const left = Math.max(0, (restEnd - Date.now()) / 1000);
  $('#restTime').textContent = mmss(Math.ceil(left));
  $('#restBar').style.width = (restTotal ? left / restTotal * 100 : 0) + '%';
  if (left <= 0) { stopRest(); beep(); toast('Rest over: next set'); }
}
function stopRest() { clearInterval(restInt); restInt = null; $('#rest').hidden = true; }
$('#restPlus').addEventListener('click', () => { restEnd += 15000; restTotal += 15; restTick(); });
$('#restMinus').addEventListener('click', () => { restEnd -= 15000; restTick(); });
$('#restSkip').addEventListener('click', stopRest);

/* placeholders for views defined in part 2 */
let curView = 'home';
const R = {};
function renderAll() { for (const k of Object.keys(R)) R[k](); }
function softRender() { const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return; if (!$('#sheet').hidden) return; renderAll(); }
R.workout = renderWorkout;

/* ================= home ================= */
R.home = function () {
  const t = today(), s = D.settings, tot = dayTotals(t), h = new Date().getHours();
  const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const mon = mondayOf(t), act = activityByDay();
  const days = Array.from({ length: 7 }, (_, i) => { const d = addDays(mon, i), a = act[d] || {}; return `<div class="day ${a.gym && a.run ? 'both' : a.gym ? 'gym' : a.run ? 'run' : ''} ${d === t ? 'today' : ''}">${'MTWTFSS'[i]}<b>${parse(d).getDate()}</b></div>`; }).join('');
  const wkSessions = Object.values(D.sessions).filter(x => x.date >= mon).length;
  const wkRuns = Object.values(D.runs).filter(x => x.date >= mon);
  const streak = weekStreak();
  const w = weights(), latest = w[w.length - 1], a1 = weekAvg(t), a0 = weekAvg(addDays(t, -7)), diff = a1 != null && a0 != null ? a1 - a0 : null;
  const todayDone = sessionsSorted().find(x => x.date === t);
  const nw = nextWorkout();
  let next;
  if (A) next = `<p class="mut">Workout in progress</p><h2>Workout ${A.w}</h2><p class="mut">${A.ex.reduce((n, e) => n + e.sets.filter(x => x.done).length, 0)} of ${A.ex.reduce((n, e) => n + e.sets.length, 0)} sets done</p><a class="btn" href="#workout" style="margin-top:10px">Resume workout</a>`;
  else if (todayDone) next = `<p class="mut">Done today ✓</p><h2>Workout ${esc(todayDone.w)}</h2><p class="mut">${doneSets(todayDone)} sets · ${Math.round(sessionVolume(todayDone)).toLocaleString('en-GB')} kg moved. Next time: Workout ${nw}. Rest up, eat your protein.</p>`;
  else next = `<p class="mut">Up next</p><h2>Workout ${nw}</h2><ol>${PROGRAM[nw].map(([id]) => `<li>${esc(EX[id].n)}</li>`).join('')}</ol><button type="button" class="btn" data-act="start" data-w="${nw}">Start workout</button>`;
  $('#v-home').innerHTML = `<div class="hello" style="margin-bottom:12px"><p class="kicker">${esc(parse(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))}</p><h2>${greet}</h2></div>
  <div class="card next">${next}</div>
  <div class="card"><div class="between"><h3>This week</h3><span class="mut small">${streak ? '🔥 ' + streak + '-week streak' : 'Goal: ' + s.days + ' gym sessions'}</span></div>
    <div class="week">${days}</div>
    <p class="small" style="margin-top:10px"><strong>${wkSessions}/${s.days}</strong> gym sessions · <strong>${wkRuns.length}</strong> run${wkRuns.length === 1 ? '' : 's'}${wkRuns.length ? ' (' + r1(sum(wkRuns.map(x => +x.km || 0))) + ' km)' : ''}</p></div>
  <div class="card"><div class="between"><h3>Today's food</h3><a href="#food" class="chip" style="display:inline-flex;align-items:center;text-decoration:none">Log food</a></div>
    ${meter('Calories', tot.k, s.kcal, 'kcal')}${meter('Protein', tot.p, s.p, 'g', 'ink')}
    <p class="small mut">Water: ${(D.food[t]?.water) || 0} of ${s.water} glasses</p></div>
  <div class="grid2">
    <div class="stat"><span class="big">${a1 != null ? a1.toFixed(1) : (latest ? latest.kg.toFixed(1) : '–')}</span><span>kg, 7-day average</span></div>
    <div class="stat"><span class="big ${diff == null ? '' : diff <= 0 ? 'down' : 'up'}">${diff == null ? '–' : (diff > 0 ? '+' : '') + diff.toFixed(1)}</span><span>kg vs last week</span></div>
  </div>
  <div class="card" style="margin-top:12px"><h3>Morning weigh-in</h3>
    <form class="row" id="homeW" style="margin-top:8px"><input type="number" id="homeKg" inputmode="decimal" step="0.1" min="30" max="300" placeholder="kg" aria-label="Today's weight in kg" value="${D.weight[t] ? esc(D.weight[t].kg) : ''}" style="flex:1"><button class="btn dark" type="submit">${D.weight[t] ? 'Update' : 'Save'}</button></form>
    <p class="mut small">After the toilet, before eating. Daily numbers jump around; the weekly average is what counts.</p></div>
  <div class="banner">${esc(phase().label)}</div>`;
};
$('#v-home').addEventListener('click', e => { const b = e.target.closest('[data-act=start]'); if (b) { startWorkout(b.dataset.w); location.hash = '#workout'; } });
$('#v-home').addEventListener('submit', e => { e.preventDefault(); const v = num($('#homeKg').value); if (v == null) return; const old = D.weight[today()] || {}; put('weight', today(), { ...old, date: today(), kg: v }); renderAll(); toast('Weight saved'); });

/* ================= food ================= */
const F = { day: null };
R.food = function () {
  const d = F.day || today(), s = D.settings, it = dayItems(d), tot = dayTotals(d), water = D.food[d]?.water || 0;
  const y = dayItems(addDays(d, -1));
  $('#v-food').innerHTML = `<div class="daynav"><button type="button" data-nav="-1" aria-label="Previous day">‹</button><h2>${d === today() ? 'Today' : esc(nice(d))}</h2><button type="button" data-nav="1" aria-label="Next day" ${d >= today() ? 'disabled' : ''}>›</button></div>
  <div class="card">${meter('Calories', tot.k, s.kcal, 'kcal')}${meter('Protein', tot.p, s.p, 'g', 'ink')}
    <div class="grid2">${meter('Carbs', tot.c, s.c, 'g', 'c')}${meter('Fat', tot.f, s.f, 'g', 'fat')}</div>
    <p class="kicker" style="margin-top:10px">Water (glasses of 250 ml)</p>
    <div class="water">${Array.from({ length: s.water }, (_, i) => `<button type="button" data-water="${i + 1}" class="${i < water ? 'on' : ''}" aria-label="${i + 1} glasses">💧</button>`).join('')}</div></div>
  ${!it.length && y.length ? `<button type="button" class="btn ghost block" data-act="copy" style="margin-bottom:12px">Copy ${d === today() ? 'yesterday' : 'the day before'} (${y.length} items)</button>` : ''}
  ${MEALS.map(([m, name]) => {
    const mi = it.map((x, i) => ({ ...x, i })).filter(x => (x.m || 's') === m);
    const mk = sum(mi.map(x => (+x.k || 0) * (x.q || 1))), mp = sum(mi.map(x => (+x.p || 0) * (x.q || 1)));
    return `<div class="card meal"><div class="between"><h3>${name}</h3><span class="mut small">${Math.round(mk)} kcal · ${Math.round(mp)} g protein</span></div>
      ${mi.length ? `<ul class="items">${mi.map(x => `<li><span>${esc(x.n)}<br><span class="mut small">${Math.round((+x.k || 0) * (x.q || 1))} kcal · ${r1((+x.p || 0) * (x.q || 1))} g protein</span></span>
        <span class="qty"><button type="button" data-q="-1" data-i="${x.i}" aria-label="Less ${esc(x.n)}">−</button><span>×${x.q || 1}</span><button type="button" data-q="1" data-i="${x.i}" aria-label="More ${esc(x.n)}">+</button></span></li>`).join('')}</ul>` : ''}
      <button type="button" class="chip" data-add="${m}" style="margin-top:8px">+ Add to ${name.toLowerCase()}</button></div>`;
  }).join('')}
  <p class="mut small" style="text-align:center">Tip: weigh calorie-dense foods (oil, nuts, rice, pasta, oats) on a kitchen scale.</p>`;
};
function setDay(d, patch) { const cur = D.food[d] || { date: d, items: [], water: 0 }; put('food', d, { date: d, items: cur.items || [], water: cur.water || 0, ...patch }); R.food(); R.home(); }
function addFoodSheet(meal) {
  const d = F.day || today();
  const mine = Object.values(D.foods).sort((a, b) => (b.used || 0) - (a.used || 0)).map(f => ({ n: f.n, k: f.k, p: f.p, c: f.c, f: f.f, mine: f.id }));
  const all = [...mine, ...BUILTIN_FOODS.map(([n, k, p, c, f]) => ({ n, k, p, c, f }))];
  const list = q => all.filter(x => !q || x.n.toLowerCase().includes(q.toLowerCase())).slice(0, 60);
  const rows = q => list(q).map((x, i) => `<button type="button" data-fi="${all.indexOf(x)}"><span>${x.mine ? '★ ' : ''}${esc(x.n)}</span><small>${esc(x.k)} kcal · ${esc(x.p)} g P</small></button>`).join('') || '<p class="empty">No match. Add it as a custom food below.</p>';
  const mealName = MEALS.find(x => x[0] === meal)[1];
  openSheet('Add to ' + mealName.toLowerCase(), `<input type="search" id="fq" placeholder="Search foods" aria-label="Search foods">
    <div class="results" id="fres">${rows('')}</div>
    <p class="kicker" style="margin-top:16px">Custom food (check the label)</p>
    <input type="text" id="cn" placeholder="Name, e.g. Lasagne, 1 portion" aria-label="Food name">
    <div class="form-grid">
      <div><label class="f" for="ck">Calories</label><input type="number" id="ck" inputmode="decimal" min="0" placeholder="kcal"></div>
      <div><label class="f" for="cp">Protein (g)</label><input type="number" id="cp" inputmode="decimal" min="0" placeholder="g"></div>
      <div><label class="f" for="cc">Carbs (g)</label><input type="number" id="cc" inputmode="decimal" min="0" placeholder="optional"></div>
      <div><label class="f" for="cf">Fat (g)</label><input type="number" id="cf" inputmode="decimal" min="0" placeholder="optional"></div></div>
    <label class="row small" style="margin:12px 0"><input type="checkbox" id="csave" checked style="width:22px;height:22px"> Save to My foods for next time</label>
    <button type="button" class="btn block" id="cadd">Add custom food</button>`,
    b => {
      const add = x => { const cur = D.food[d] || { items: [] }; setDay(d, { items: [...(cur.items || []), { id: uid(), m: meal, n: x.n, k: +x.k || 0, p: +x.p || 0, c: +x.c || 0, f: +x.f || 0, q: 1 }] }); if (x.mine && D.foods[x.mine]) put('foods', x.mine, { ...D.foods[x.mine], used: (D.foods[x.mine].used || 0) + 1 }); toast('Added ' + x.n); };
      $('#fq').addEventListener('input', e => { $('#fres').innerHTML = rows(e.target.value.trim()); });
      $('#fres').addEventListener('click', e => { const t = e.target.closest('[data-fi]'); if (!t) return; add(all[+t.dataset.fi]); closeSheet(); });
      $('#cadd').addEventListener('click', () => {
        const x = { n: $('#cn').value.trim(), k: num($('#ck').value), p: num($('#cp').value) || 0, c: num($('#cc').value) || 0, f: num($('#cf').value) || 0 };
        if (!x.n || x.k == null) { toast('Add a name and calories'); return; }
        if ($('#csave').checked) { const id = uid(); put('foods', id, { id, ...x, used: 1 }); }
        add(x); closeSheet();
      });
    });
}
$('#v-food').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = F.day || today();
  if (b.dataset.nav) { F.day = addDays(d, +b.dataset.nav); if (F.day > today()) F.day = today(); R.food(); return; }
  if (b.dataset.water) { const n = +b.dataset.water, cur = D.food[d]?.water || 0; setDay(d, { water: cur === n ? n - 1 : n }); return; }
  if (b.dataset.add) return addFoodSheet(b.dataset.add);
  if (b.dataset.q) { const items = [...dayItems(d)], i = +b.dataset.i, x = { ...items[i] }; const q = r1((x.q || 1) + (+b.dataset.q) * 0.5); if (q <= 0) items.splice(i, 1); else { x.q = q; items[i] = x; } setDay(d, { items }); return; }
  if (b.dataset.act === 'copy') { const y = dayItems(addDays(d, -1)); setDay(d, { items: y.map(x => ({ ...x, id: uid() })) }); toast('Copied ' + y.length + ' items'); }
});

/* ================= progress ================= */
const P = { tab: 'body', ex: null };
function drawChart(svg, series, opts = {}) {
  const W = svg.clientWidth || 320, H = svg.clientHeight || 200, L = 40, Rr = 10, T = 10, B = 24;
  const pts = series.flatMap(s => s.pts); if (!pts.length) { svg.innerHTML = ''; return; }
  let x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x)); if (x0 === x1) { x0 -= 864e5; x1 += 864e5; }
  let y0 = Math.min(...pts.map(p => p.y)), y1 = Math.max(...pts.map(p => p.y)); const padY = Math.max((y1 - y0) * 0.15, opts.minPad || 0.5); y0 -= padY; y1 += padY;
  const X = x => L + (x - x0) / (x1 - x0) * (W - L - Rr), Y = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  let g = '';
  for (let i = 0; i <= 3; i++) { const v = y0 + (y1 - y0) * i / 3; g += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" stroke-opacity=".12"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(opts.dec ?? ((y1 - y0) < 6 ? 1 : 0))}</text>`; }
  const fd = x => new Date(x).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  g += `<text x="${L}" y="${H - 6}">${fd(x0)}</text><text x="${W - Rr}" y="${H - 6}" text-anchor="end">${fd(x1)}</text>`;
  for (const s of series) {
    if (s.type === 'line' && s.pts.length > 1) g += `<polyline fill="none" stroke="${s.color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${s.pts.map(p => X(p.x).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ')}"/>`;
    if (s.type === 'dots' || s.pts.length === 1) g += s.pts.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${s.r || 3.5}" fill="${s.color}" fill-opacity="${s.op || 1}"/>`).join('');
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = g;
}
const ms = s => parse(s).getTime();
R.progress = function () {
  const tabs = [['body', 'Body'], ['lifts', 'Lifts'], ['runs', 'Runs'], ['cal', 'Calendar']];
  let html = `<h2 style="margin-bottom:10px">Progress</h2><div class="seg" role="group" aria-label="Progress section" style="margin-bottom:12px">${tabs.map(([k, n]) => `<button type="button" data-ptab="${k}" aria-pressed="${P.tab === k}">${n}</button>`).join('')}</div>`;
  const t = today();
  if (P.tab === 'body') {
    const w = weights(), a1 = weekAvg(t), a0 = weekAvg(addDays(t, -7)), a3 = weekAvg(addDays(t, -21));
    const first = w.length ? avg(w.filter(x => x.d <= addDays(w[0].d, 6)).map(x => x.kg)) : null;
    const rate = a1 != null && a3 != null ? (a1 - a3) / 3 : null;
    const waists = w.filter(x => x.waist != null);
    let advice = 'Log your weight most mornings for 2–3 weeks to get a trend.';
    if (rate != null) advice = rate > -0.2 ? 'Losing less than 0.2 kg a week over the last 3 weeks. If your waist isn’t shrinking either, check your tracking, then cut 150–200 kcal a day.' : rate < -1 ? 'Losing more than 1 kg a week. Consider adding 150–200 kcal a day to protect muscle.' : 'Losing ' + Math.abs(rate).toFixed(2) + ' kg a week: right on target. Change nothing.';
    html += `<div class="grid2" style="margin-bottom:12px">
      <div class="stat"><span class="big">${a1 != null ? a1.toFixed(1) : '–'}</span><span>kg, 7-day average</span></div>
      <div class="stat"><span class="big ${a1 != null && a0 != null ? (a1 - a0 <= 0 ? 'down' : 'up') : ''}">${a1 != null && a0 != null ? ((a1 - a0 > 0 ? '+' : '') + (a1 - a0).toFixed(1)) : '–'}</span><span>kg vs last week</span></div>
      <div class="stat"><span class="big ${first != null && a1 != null ? (a1 - first <= 0 ? 'down' : 'up') : ''}">${first != null && a1 != null ? ((a1 - first > 0 ? '+' : '') + (a1 - first).toFixed(1)) : '–'}</span><span>kg since you started</span></div>
      <div class="stat"><span class="big">${waists.length ? waists[waists.length - 1].waist : '–'}</span><span>cm waist${waists.length > 1 ? ' (' + ((waists[waists.length - 1].waist - waists[0].waist) > 0 ? '+' : '') + r1(waists[waists.length - 1].waist - waists[0].waist) + ' since start)' : ''}</span></div></div>
    <div class="banner">${esc(advice)}</div>
    <div class="card"><h3>Weight trend</h3>${w.length ? `<svg class="chart" id="wChart" role="img" aria-label="Weight over time"></svg><div class="legend"><span><i style="background:var(--mut)"></i>Daily weigh-ins</span><span><i style="background:var(--acc)"></i>7-day average</span></div>` : '<p class="empty">No weigh-ins yet.</p>'}</div>
    <div class="card"><h3>Log body stats</h3><form id="bForm"><div class="form-grid">
      <div><label class="f" for="bd">Date</label><input type="date" id="bd" value="${t}" max="${t}"></div>
      <div><label class="f" for="bk">Weight (kg)</label><input type="number" id="bk" inputmode="decimal" step="0.1" min="30" max="300" value="${D.weight[t] ? esc(D.weight[t].kg) : ''}"></div>
      <div><label class="f" for="bw">Waist (cm)</label><input type="number" id="bw" inputmode="decimal" step="0.5" min="40" max="200" placeholder="every 2 weeks" value="${D.weight[t]?.waist != null ? esc(D.weight[t].waist) : ''}"></div>
      <div style="display:flex;align-items:flex-end"><button class="btn dark block" type="submit">Save</button></div></div></form>
      <p class="mut small">Measure your waist at belly-button level. If it shrinks while your weight holds steady, you're swapping fat for muscle.</p></div>
    <div class="card"><h3>Recent entries</h3><div class="list">${w.slice(-14).reverse().map(x => `<div class="between"><span>${esc(nice(x.d))}</span><span><strong>${x.kg.toFixed(1)} kg</strong>${x.waist != null ? ' · ' + x.waist + ' cm' : ''} <button type="button" class="x" data-delw="${esc(x.d)}" aria-label="Delete entry ${esc(nice(x.d))}">×</button></span></div>`).join('') || '<p class="empty">Nothing yet.</p>'}</div></div>`;
  }
  if (P.tab === 'lifts') {
    const done = [...new Set(Object.values(D.sessions).flatMap(s => (s.ex || []).map(e => e.id)))].filter(id => EX[id]);
    if (!P.ex || !done.includes(P.ex)) P.ex = done[0] || null;
    if (!P.ex) html += `<div class="card"><p class="empty">Finish a workout to see your lift progress here.</p></div>`;
    else {
      const wt = EX[P.ex].wt;
      const hist = sessionsSorted().filter(s => s.ex?.some(e => e.id === P.ex)).map(s => { const e = s.ex.find(e => e.id === P.ex); const best = e.sets.reduce((a, x) => ((wt ? e1rm(x.kg, x.reps) : x.reps || 0) > (wt ? e1rm(a.kg, a.reps) : a.reps || 0) ? x : a), e.sets[0]); return { date: s.date, best, v: wt ? e1rm(best.kg, best.reps) : best.reps || 0, vol: sum(e.sets.map(x => (x.kg || 0) * (x.reps || 0))) }; });
      const pr = Math.max(...hist.map(h => h.v)), first = hist[hist.length - 1];
      html += `<label class="f" for="exSel">Exercise</label><select id="exSel">${done.map(id => `<option value="${id}" ${id === P.ex ? 'selected' : ''}>${esc(EX[id].n)}</option>`).join('')}</select>
      <div class="grid2" style="margin:12px 0">
        <div class="stat"><span class="big">${wt ? r1(pr) : pr}</span><span>${wt ? 'best estimated 1-rep max (kg)' : 'best ' + esc(unitOf(P.ex))}</span></div>
        <div class="stat"><span class="big ${hist.length < 2 ? '' : hist[0].v >= first.v ? 'down' : 'up'}">${hist.length > 1 ? (hist[0].v - first.v >= 0 ? '+' : '') + r1(hist[0].v - first.v) : '–'}</span><span>since first session</span></div></div>
      <div class="card"><h3>${wt ? 'Strength trend' : 'Trend'}</h3><svg class="chart" id="lChart" role="img" aria-label="Lift progress"></svg>
        <p class="mut small">${wt ? 'Estimated 1-rep max from your best set each session (weight × (1 + reps ÷ 30)). It lets you compare sets with different reps.' : 'Best set each session.'}</p></div>
      <div class="card"><h3>History</h3><table class="t"><thead><tr><th>Date</th><th>Best set</th><th>${wt ? 'e1RM' : ''}</th></tr></thead><tbody>${hist.slice(0, 20).map(h => `<tr><td>${esc(short(h.date))}</td><td>${wt ? esc(h.best.kg) + ' kg × ' + esc(h.best.reps) : esc(h.best.reps) + ' ' + esc(unitOf(P.ex))}${h.v === pr ? ' 🏆' : ''}</td><td>${wt ? r1(h.v) : ''}</td></tr>`).join('')}</tbody></table></div>`;
    }
  }
  if (P.tab === 'runs') {
    const runs = Object.values(D.runs).sort((a, b) => b.date.localeCompare(a.date));
    const mon = mondayOf(t), wk = runs.filter(r => r.date >= mon), m30 = runs.filter(r => r.date > addDays(t, -30));
    const bestPace = runs.length ? Math.min(...runs.filter(r => r.km >= 1).map(r => r.min / r.km)) : null;
    html += `<div class="grid2" style="margin-bottom:12px">
      <div class="stat"><span class="big">${r1(sum(wk.map(r => +r.km || 0)))}</span><span>km this week</span></div>
      <div class="stat"><span class="big">${r1(sum(m30.map(r => +r.km || 0)))}</span><span>km in 30 days</span></div>
      <div class="stat"><span class="big">${runs.length}</span><span>runs logged</span></div>
      <div class="stat"><span class="big">${bestPace && isFinite(bestPace) ? mmss(bestPace * 60) : '–'}</span><span>best pace per km</span></div></div>
    <button type="button" class="btn block" data-act="logrun" style="margin-bottom:12px">Log a run</button>
    ${runs.length > 1 ? `<div class="card"><h3>Distance per run</h3><svg class="chart" id="rChart" role="img" aria-label="Run distances"></svg></div>` : ''}
    <div class="card"><h3>Runs</h3><div class="list">${runs.slice(0, 30).map(r => `<div class="between"><div><strong>${esc(nice(r.date))}</strong> · ${esc(r.type || 'Run')}<br><span class="mut small">${esc(r.km)} km · ${esc(r.min)} min · ${r.km ? mmss(r.min * 60 / r.km) + '/km' : ''}${r.note ? ' · ' + esc(r.note) : ''}</span></div><button type="button" class="x" data-delr="${esc(r.id)}" aria-label="Delete run ${esc(nice(r.date))}">×</button></div>`).join('') || '<p class="empty">No runs yet. Start with 20–25 minutes, run-walk if you need to.</p>'}</div></div>`;
  }
  if (P.tab === 'cal') {
    const act = activityByDay(), start = addDays(mondayOf(t), -7 * 11);
    const cells = Array.from({ length: 84 }, (_, i) => { const d = addDays(start, i), a = act[d] || {}; return `<div class="${a.gym && a.run ? 'both' : a.gym ? 'gym' : a.run ? 'run' : ''} ${d > t ? 'future' : ''}" title="${esc(nice(d))}">${parse(d).getDate()}</div>`; }).join('');
    const total = Object.keys(D.sessions).length;
    html += `<div class="grid2" style="margin-bottom:12px">
      <div class="stat"><span class="big">${weekStreak()}</span><span>week streak (≥${D.settings.days} sessions)</span></div>
      <div class="stat"><span class="big">${total}</span><span>workouts in total</span></div></div>
    <div class="card"><h3>Last 12 weeks</h3><div class="cal" style="margin-top:10px">${'MTWTFSS'.split('').map(x => `<span class="mut small" style="text-align:center">${x}</span>`).join('')}${cells}</div>
      <div class="legend"><span><i style="background:var(--acc)"></i>Gym</span><span><i style="background:var(--run)"></i>Run</span></div></div>
    <div class="card"><h3>All workouts</h3><div class="list">${sessionsSorted().slice(0, 40).map(sessionRow).join('') || '<p class="empty">No workouts yet.</p>'}</div></div>`;
  }
  $('#v-progress').innerHTML = html;
  drawProgressCharts();
};
function drawProgressCharts() {
  if (curView !== 'progress') return;
  const t = today();
  const wc = $('#wChart');
  if (wc) {
    const w = weights().filter(x => x.d > addDays(t, -90));
    const rolling = w.map(x => ({ x: ms(x.d), y: avg(w.filter(y => y.d > addDays(x.d, -7) && y.d <= x.d).map(y => y.kg)) }));
    drawChart(wc, [{ type: 'dots', pts: w.map(x => ({ x: ms(x.d), y: x.kg })), color: 'var(--mut)', op: .6 }, { type: 'line', pts: rolling, color: 'var(--acc)' }]);
  }
  const lc = $('#lChart');
  if (lc && P.ex) {
    const wt = EX[P.ex].wt;
    const pts = sessionsSorted().filter(s => s.ex?.some(e => e.id === P.ex)).map(s => { const e = s.ex.find(e => e.id === P.ex); return { x: ms(s.date) + (s.start || 0) % 864e5, y: Math.max(...e.sets.map(x => wt ? e1rm(x.kg, x.reps) : x.reps || 0)) }; }).reverse();
    drawChart(lc, [{ type: 'line', pts, color: 'var(--acc)' }, { type: 'dots', pts, color: 'var(--acc)', r: 4 }], { minPad: 1 });
  }
  const rc = $('#rChart');
  if (rc) { const pts = Object.values(D.runs).map(r => ({ x: ms(r.date), y: +r.km || 0 })).sort((a, b) => a.x - b.x); drawChart(rc, [{ type: 'line', pts, color: 'var(--run)' }, { type: 'dots', pts, color: 'var(--run)', r: 4 }], { minPad: 0.5 }); }
}
let rsz; window.addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(drawProgressCharts, 150); });
$('#v-progress').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ptab) { P.tab = b.dataset.ptab; R.progress(); return; }
  if (b.dataset.delw) { if (confirm('Delete this entry?')) { remove('weight', b.dataset.delw); renderAll(); } return; }
  if (b.dataset.delr) { if (confirm('Delete this run?')) { remove('runs', b.dataset.delr); renderAll(); } return; }
  if (b.dataset.act === 'logrun') return runSheet();
  if (b.dataset.act === 'viewsession') return viewSession(b.dataset.id);
});
$('#v-progress').addEventListener('change', e => { if (e.target.id === 'exSel') { P.ex = e.target.value; R.progress(); } });
$('#v-progress').addEventListener('submit', e => {
  e.preventDefault(); const d = $('#bd').value || today(), kg = num($('#bk').value), waist = num($('#bw').value);
  if (kg == null && waist == null) { toast('Enter a weight or waist'); return; }
  const old = D.weight[d] || {}; const o = { ...old, date: d }; if (kg != null) o.kg = kg; if (waist != null) o.waist = waist;
  if (o.kg == null) { toast('Add a weight for that day too'); return; }
  put('weight', d, o); renderAll(); toast('Saved');
});

/* ================= more: plan, settings, sync, backup ================= */
R.more = function () {
  const s = D.settings, c = LS.get('gh', {}) || {};
  const foods = Object.values(D.foods).sort((a, b) => a.n.localeCompare(b.n));
  $('#v-more').innerHTML = `<h2 style="margin-bottom:12px">Plan & settings</h2>
  <div class="card"><h3>Your plan</h3>
    <p>Gym ${s.days}× a week, alternating Workout A and B, never on back-to-back days (e.g. Mon / Wed / Fri). Easy runs on 1–2 other days.</p>
    <div class="grid2"><div><p class="kicker">Workout A</p><ol class="small" style="padding-left:18px;margin:0">${PROGRAM.A.map(([id, n, lo, hi]) => `<li>${esc(EX[id].n)} <span class="mut">${n}×${lo === hi ? lo : lo + '–' + hi}</span></li>`).join('')}</ol></div>
    <div><p class="kicker">Workout B</p><ol class="small" style="padding-left:18px;margin:0">${PROGRAM.B.map(([id, n, lo, hi]) => `<li>${esc(EX[id].n)} <span class="mut">${n}×${lo === hi ? lo : lo + '–' + hi}</span></li>`).join('')}</ol></div></div>
    <p class="kicker" style="margin-top:12px">How to progress</p>
    <ul class="small" style="padding-left:18px;margin:0"><li>Weeks 1–2: 2 sets, light weights, learn the moves.</li><li>Finish sets with 2–3 reps left in the tank.</li><li>When every set hits the top of the rep range, add the smallest weight step. The app suggests it for you.</li><li>Every 9th week is an easier week (about half the sets). The app adjusts it for you.</li></ul>
    <p class="kicker" style="margin-top:12px">Every meal</p>
    <p class="small" style="margin:0">A palm of protein, half a plate of veg, a fist of carbs, a thumb of fat.</p></div>

  <div class="card"><h3>Targets</h3><form id="tForm"><div class="form-grid">
    <div><label class="f" for="s-kcal">Calories (kcal)</label><input type="number" id="s-kcal" inputmode="numeric" value="${s.kcal}"></div>
    <div><label class="f" for="s-p">Protein (g)</label><input type="number" id="s-p" inputmode="numeric" value="${s.p}"></div>
    <div><label class="f" for="s-c">Carbs (g)</label><input type="number" id="s-c" inputmode="numeric" value="${s.c}"></div>
    <div><label class="f" for="s-f">Fat (g)</label><input type="number" id="s-f" inputmode="numeric" value="${s.f}"></div>
    <div><label class="f" for="s-water">Water (glasses)</label><input type="number" id="s-water" inputmode="numeric" min="1" max="16" value="${s.water}"></div>
    <div><label class="f" for="s-days">Gym days per week</label><input type="number" id="s-days" inputmode="numeric" min="1" max="6" value="${s.days}"></div>
    <div><label class="f" for="s-rest">Rest timer (seconds)</label><input type="number" id="s-rest" inputmode="numeric" min="15" max="600" step="15" value="${s.rest}"></div>
    <div style="display:flex;align-items:flex-end"><button class="btn dark block" type="submit">Save targets</button></div></div></form></div>

  <div class="card"><h3>Sync with GitHub</h3><p class="small" id="syncStatus">${syncStatusHtml()}</p>
    <form id="ghForm"><div class="form-grid">
      <div><label class="f" for="gh-owner">GitHub username</label><input type="text" id="gh-owner" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(c.owner || '')}" placeholder="your-username"></div>
      <div><label class="f" for="gh-repo">Private data repo</label><input type="text" id="gh-repo" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(c.repo || '')}" placeholder="liftlog-data"></div>
      <div><label class="f" for="gh-branch">Branch</label><input type="text" id="gh-branch" autocapitalize="none" spellcheck="false" value="${esc(c.branch || 'main')}"></div>
      <div><label class="f" for="gh-path">File</label><input type="text" id="gh-path" autocapitalize="none" spellcheck="false" value="${esc(c.path || 'data.json')}"></div></div>
      <label class="f" for="gh-token">Access token</label><input type="password" id="gh-token" autocomplete="off" value="${esc(c.token || '')}" placeholder="github_pat_…">
      <p class="mut small">Use a fine-grained token limited to your data repo only, with <em>Contents: Read and write</em>. It's stored only in this browser. Revoke it on GitHub any time.</p>
      <div class="row"><button class="btn" type="submit">Save & sync</button>${c.token ? '<button type="button" class="btn ghost" data-act="syncnow">Sync now</button><button type="button" class="btn ghost" data-act="disconnect">Disconnect</button>' : ''}</div></form></div>

  <div class="card"><h3>My foods</h3>${foods.length ? `<div class="list">${foods.map(f => `<div class="between"><span>${esc(f.n)}<br><span class="mut small">${esc(f.k)} kcal · ${esc(f.p)} g protein</span></span><button type="button" class="x" data-delf="${esc(f.id)}" aria-label="Delete ${esc(f.n)}">×</button></div>`).join('')}</div>` : '<p class="mut small">Custom foods you save while logging appear here.</p>'}</div>

  <div class="card"><h3>Exercise guide</h3>${Object.entries(EX).map(([id, e]) => `<details class="g"><summary>${esc(e.n)} <span class="mut small" style="margin-left:6px">${esc(e.m)}</span></summary><p>${esc(e.how)}</p><p><strong>Cue:</strong> ${esc(e.cue)}</p><p><strong>Avoid:</strong> ${esc(e.err)}</p><p><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(e.n + ' proper form')}" target="_blank" rel="noopener">Form video ↗</a></p></details>`).join('')}</div>

  <div class="card"><h3>Backup</h3><p class="small mut">Your GitHub repo already keeps a full history. You can also copy everything as text, or paste a backup to merge it in.</p>
    <div class="row"><button type="button" class="btn ghost sm" data-act="export">Copy all data</button><button type="button" class="btn ghost sm" data-act="import">Import backup</button></div></div>

  <div class="card"><h3>Install on your phone</h3><p class="small">iPhone: open this page in Safari → Share → <strong>Add to Home Screen</strong>. Android: Chrome menu ⋮ → <strong>Install app</strong> or <strong>Add to Home screen</strong>. It then opens full-screen and works offline; changes sync when you're back online.</p></div>
  <p class="mut small" style="text-align:center;margin-bottom:20px">Lift Log · targets and plan are general guidance, not medical advice.</p>`;
};
$('#v-more').addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'tForm') {
    const g = k => num($('#s-' + k).value);
    const o = {}; for (const k of ['kcal', 'p', 'c', 'f', 'water', 'days', 'rest']) { const v = g(k); if (v != null && v >= 0) o[k] = Math.round(v); }
    setSettings(o); renderAll(); toast('Targets saved'); return;
  }
  if (e.target.id === 'ghForm') {
    const c = { owner: $('#gh-owner').value.trim(), repo: $('#gh-repo').value.trim(), branch: $('#gh-branch').value.trim() || 'main', path: $('#gh-path').value.trim() || 'data.json', token: $('#gh-token').value.trim() };
    if (!c.owner || !c.repo || !c.token) { toast('Fill in username, repo and token'); return; }
    LS.set('gh', c); toast('Connecting to GitHub…');
    const ok = await sync(); R.more(); toast(ok ? 'Connected and synced ✓' : (sync$.msg || 'Couldn’t sync'));
  }
});
$('#v-more').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.delf) { remove('foods', b.dataset.delf); R.more(); return; }
  const a = b.dataset.act;
  if (a === 'syncnow') { const ok = await sync(); toast(ok ? 'Synced ✓' : (sync$.msg || 'Couldn’t sync')); return; }
  if (a === 'disconnect') { if (confirm('Disconnect GitHub on this device? Your data stays in this browser and in your repo.')) { LS.del('gh'); setSync('local'); R.more(); } return; }
  if (a === 'export') { try { await navigator.clipboard.writeText(JSON.stringify(D)); toast('All data copied to the clipboard'); } catch (err) { openSheet('Your data', `<p class="small mut">Copy this text and keep it somewhere safe.</p><textarea readonly style="min-height:240px">${esc(JSON.stringify(D))}</textarea>`); } return; }
  if (a === 'import') {
    openSheet('Import backup', `<p class="small mut">Paste data copied from Lift Log. It's merged with what's here; newer entries win.</p><textarea id="imp" style="min-height:200px"></textarea><button type="button" class="btn block" id="impGo" style="margin-top:10px">Merge backup</button>`,
      bd => bd.querySelector('#impGo').addEventListener('click', () => { try { const x = normalize(JSON.parse($('#imp').value)); D = merge(D, x); saveLocal(); queueSync(); closeSheet(); renderAll(); toast('Backup merged'); } catch (err) { toast('That doesn’t look like Lift Log data'); } }));
  }
});
$('#syncPill').addEventListener('click', () => { location.hash = '#more'; setTimeout(() => $('#syncStatus')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); });

/* ================= routing & start-up ================= */
const VIEWS = ['home', 'workout', 'food', 'progress', 'more'];
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  const changed = v !== curView; curView = v;
  for (const x of VIEWS) $('#v-' + x).hidden = x !== v;
  $$('.tabs a').forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + v ? 'page' : 'false'));
  R[v]();
  if (changed) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
window.addEventListener('online', () => queueSync(200));
window.addEventListener('offline', () => setSync('offline'));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (A) keepAwake(true); if (ghCfg()) sync(); if (curView !== 'workout' || !A) softRender(); } });

D = normalize(LS.get('data', null));
renderAll = function () { R[curView] && R[curView](); };
setSync(ghCfg() ? 'pending' : 'local');
route();
if (A) keepAwake(true);
if (ghCfg()) sync();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
