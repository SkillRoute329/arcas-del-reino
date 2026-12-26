// Guardado: siempre en el dispositivo. Si la app corre dentro de Claude, además en el espacio privado de la persona.
const KEY = 'arcas/v1';
let seen = null; // lo último que esta ventana leyó o escribió: con eso se sabe si otra ventana anotó algo mientras tanto
export function loadLocal() { try { seen = localStorage.getItem(KEY); return JSON.parse(seen); } catch { return null; } }
function saveLocal(st) { try { const j = JSON.stringify(st); localStorage.setItem(KEY, j); seen = j; return true; } catch { return false; } }
// El juego puede estar abierto dos veces (navegador e ícono de inicio). Antes de guardar se junta lo que anotó la otra ventana; si no, una pisaría a la otra.
export function absorb(st) {
  try {
    const j = localStorage.getItem(KEY); if (!j || !seen || j === seen) return false;
    const theirs = JSON.parse(j), base = JSON.parse(seen); if (theirs?.ready && theirs.createdAt !== st.createdAt) setAside(theirs); // otro reino, traído en otra ventana
    if (!theirs?.ready || !base?.ready || theirs.createdAt !== base.createdAt || st.createdAt !== base.createdAt) return false;
    const out = merge(base, JSON.parse(JSON.stringify(st)), theirs, true); seen = j;
    for (const k of Object.keys(st)) if (!(k in out)) delete st[k]; Object.assign(st, out); return true;
  } catch { return false; }
}
// Pide al navegador que no borre lo guardado cuando falte lugar. Firefox preguntaría con un cartel, así que ahí no se pide.
export const keepSafe = () => { try { if (!/firefox/i.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {}); } catch { /* sin permiso igual se guarda */ } };

// Resumen mínimo para que el aviso diario se escriba en el propio teléfono, sin mandar cuentas a ningún servidor.
export function saveBrief(brief) {
  if (!self.indexedDB) return;
  try {
    const rq = indexedDB.open('arcas', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
    rq.onsuccess = () => { const db = rq.result; db.transaction('kv', 'readwrite').objectStore('kv').put(brief, 'brief'); db.close(); };
  } catch { /* sin IndexedDB no hay frases propias, el aviso usa una genérica */ }
}

// Cada cuenta de Claude tiene lo suyo aunque compartan navegador: lo de otra persona se aparta sin mostrarlo ni subirlo.
const WHO = 'arcas/dueno';
export function claim(id) {
  let swapped = false; try {
  const prev = localStorage.getItem(WHO);
  if (prev && prev !== id) {
    const theirs = localStorage.getItem(KEY), mine = localStorage.getItem(`${KEY}/${id}`);
    if (theirs) localStorage.setItem(`${KEY}/${prev}`, theirs);
    if (mine) localStorage.setItem(KEY, mine); else localStorage.removeItem(KEY);
    localStorage.removeItem(`${KEY}/${id}`); swapped = true;
  }
  localStorage.setItem(WHO, id); } catch { /* el navegador no deja guardar: con la cuenta alcanza */ }
  return swapped;
}
let who;
export const identify = () => who ||= (async () => { try { const id = await (await self.claude?.use?.('user'))?.id(); if (id) return { id, swapped: claim(id) }; } catch { /* se prueba de nuevo */ } who = null; return null; })();
// Antes de mostrar cuentas ya guardadas se espera a saber de quién es la visita. Sin conexión no se espera para siempre.
export const settle = () => { try { return self.claude?.use && localStorage.getItem(WHO) ? Promise.race([identify(), new Promise(r => setTimeout(r, 6000))]) : null; } catch { return null; } };

// ---------- varios aparatos ----------
// `sent` es lo último que se supo de la nube, por documento. Con eso se distingue qué cambió acá y qué cambió en otro aparato.
let safe = false, onSafe = () => {}; // `safe`: lo último anotado ya está en la cuenta. Quien no puede guardar ahí tiene que seguir viendo el aviso.
export const inCloud = () => safe;
const mark = v => { if (v !== safe) { safe = v; onSafe(v); } };
// Dos reinos distintos nunca se mezclan ni se pisan: el que no queda en uso se aparta y se puede recuperar.
const ASIDE = 'arcas/apartado';
export const aside = () => { try { return JSON.parse(localStorage.getItem(ASIDE)); } catch { return null; } };
const twins = (a, b) => a.createdAt === b.createdAt && !!a.tx?.some(t => b.tx?.some(x => x.id === t.id));
const setAside = k => { if (!k?.ready || !(k.tx?.length || k.projects?.length || k.opening)) return; try { const old = aside(); if (!old || twins(old, k) || (k.tx?.length || 0) >= (old.tx?.length || 0)) localStorage.setItem(ASIDE, JSON.stringify(k)); } catch { /* sin lugar */ } };
let cloud = null, me = null, sent = {}, running = null, again = false, turns = 0, retry = false, notify = () => {}, current = () => null;
const BASE = id => `arcas/nube/${id}`;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), plain = o => o && typeof o === 'object' && !Array.isArray(o), listed = l => Array.isArray(l) && l.every(x => x?.id);
// Junta tres versiones: la de partida, la de acá y la de la nube. Si las dos tocaron lo mismo, vale la más nueva; lo borrado no vuelve.
export function merge(base, mine, theirs, mineWins) {
  if (eq(mine, base)) return theirs; if (eq(theirs, base) || eq(mine, theirs)) return mine;
  if (listed(mine) && listed(theirs)) {
    const by = l => new Map((listed(l) ? l : []).map(x => [x.id, x])), b = by(base), m = by(mine), t = by(theirs);
    return [...new Set([...t.keys(), ...m.keys()])].filter(k => !b.has(k) || (m.has(k) && t.has(k))).map(k => !m.has(k) ? t.get(k) : !t.has(k) ? m.get(k) : merge(b.get(k), m.get(k), t.get(k), mineWins));
  }
  if (plain(mine) && plain(theirs)) {
    if ('ws' in mine && 'ws' in theirs) return mineWins ? mine : theirs; // el desafío de la semana va entero
    const out = {}; for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const v = merge(base?.[k], mine[k], theirs[k], mineWins); if (k === 'skips' && mine[k] && theirs[k]) out[k] = [...new Set([...theirs[k], ...mine[k]])].sort(); else if (v !== undefined) out[k] = v; }
    return out;
  }
  return mineWins ? mine : theirs;
}
// Se parte por mes para no reescribir todo con cada gasto.
const split = st => {
  const { tx, ...base } = st, out = { base };
  for (const t of tx) (out['tx-' + t.date.slice(0, 7)] ||= { tx: [] }).tx.push(t);
  return out;
};
const joined = docs => docs.base && { ...docs.base, tx: Object.keys(docs).filter(k => k.startsWith('tx-')).sort().flatMap(k => docs[k].tx) };
const parsed = o => Object.fromEntries(Object.entries(o).map(([k, j]) => [k, JSON.parse(j)]));
const remember = () => { try { localStorage.setItem(BASE(me), JSON.stringify(sent)); } catch { /* sin lugar: la próxima vez se compara por fecha */ } };
function reconcile(docs) {
  const remote = joined(parsed(docs)), known = Object.keys(sent).length > 0, local = current(), mine = local && JSON.parse(JSON.stringify(local)); let st = mine;
  if (remote && known && mine) st = merge(joined(parsed(sent)), mine, remote, (mine.updatedAt || 0) >= (remote.updatedAt || 0));
  else if (remote) {
    // Un reino recién fundado en otro aparato no pisa al que ya tiene más historia.
    const other = mine?.createdAt && remote.ready && remote.tx.length > (mine.tx?.length || 0) && remote.createdAt < mine.createdAt;
    const newer = remote.updatedAt > (mine?.updatedAt || 0), bare = mine?.ready && remote.ready && mine.createdAt === remote.createdAt && !mine.tx?.length !== !remote.tx?.length;
    if (mine?.ready && remote.ready && twins(mine, remote)) st = merge(undefined, mine, remote, !newer); // el mismo reino sin recuerdo de qué cambió: se juntan los dos y no se pierde nada
    else {
      if (bare ? !mine.tx?.length : other || !mine?.ready || newer) st = remote;
      if (mine?.ready && remote.ready) setAside(st === remote ? mine : remote);
    }
  }
  sent = { ...docs }; if (st && !eq(st, mine)) { saveLocal(st); notify(st); }
  return st;
}
async function pass() {
  const snap = await cloud.get(); if (snap.metadata?.fromCache) return mark(false); // sin conexión: queda en el aparato y se junta después
  const known = Object.keys(sent).length > 0, docs = Object.fromEntries(snap.docs.map(d => [d.id, d.data().json])), saved = docs.apartado; delete docs.apartado;
  try { if (saved) localStorage.setItem(ASIDE, saved); } catch { /* sin lugar */ }
  const st = reconcile(docs), mineAside = aside() && JSON.stringify(aside()); if (mineAside && mineAside !== saved && mineAside.length < 24e4) await cloud.doc('apartado').set({ json: mineAside }).catch(() => {}); // si no entra, queda en el aparato y no frena lo demás
  remember();
  if (!st || !(st.ready || known)) return;
  const parts = split(st); for (const k of Object.keys(sent)) if (!parts[k]) parts[k] = { tx: [] }; // un mes que quedó vacío
  const jobs = Object.entries(parts).map(([k, v]) => [k, JSON.stringify(v)]).filter(([k, j]) => sent[k] !== j).sort(a => a[0] === 'base' ? 1 : -1);
  const base = { ...sent }; for (const [k, json] of jobs) { await cloud.doc(k).set({ json }); sent[k] = json; remember(); }
  // Si otro aparato guardó en el mismo instante, uno pisó al otro: se vuelve a leer y, si lo de acá no quedó, se junta otra vez desde lo anterior.
  if (jobs.length && turns < 4) {
    const now = await cloud.get(), got = Object.fromEntries(now.docs.map(d => [d.id, d.data().json]));
    if (!now.metadata?.fromCache) for (const [k, json] of jobs) if (got[k] !== json) { if (base[k] === undefined) delete sent[k]; else sent[k] = base[k]; again = true; }
    remember();
  }
  mark(!again);
}
// De a una pasada por vez; si algo cambia en el medio, se hace otra al terminar.
export function sync() {
  if (!cloud) return Promise.resolve(); if (running) { again = true; return running; }
  return running = (async () => { turns = 0; do { again = false; turns++; try { await pass(); } catch { mark(false); /* se reintenta con el próximo cambio o al volver la conexión */ } } while (again); running = null; })();
}
export async function connectCloud(onState, get, whenSafe) {
  if (whenSafe) onSafe = whenSafe;
  if (!self.claude?.use) return;
  try {
    const who = await identify(); if (!who) { // sin identidad todavía: se prueba otra vez al volver al juego o a la conexión
      if (!retry && self.document) { retry = true; const go = () => { if (!cloud && !document.hidden) connectCloud(onState, get); }; addEventListener('online', go); document.addEventListener('visibilitychange', go); } return; }
    if (who.swapped) onState(loadLocal());
    const db = await claude.use('db'); if (!db) return;
    me = who.id; notify = onState; current = get; try { sent = JSON.parse(localStorage.getItem(BASE(me))) || {}; } catch { sent = {}; }
    cloud = db.collection('data/users/' + me); await sync();
    cloud.onSnapshot?.(s => { if (!s.metadata?.fromCache && (!safe || s.docs.some(d => d.id !== 'apartado' && sent[d.id] !== d.data().json))) sync(); }, () => {});
    self.addEventListener?.('online', sync); self.document?.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  } catch { /* queda en el aparato */ }
}
export function save(st) {
  st.updatedAt = Date.now();
  const ok = saveLocal(st);
  sync();
  return ok || !!cloud;
}

export async function download(name, text, type) {
  if (self.claude?.use) {
    const d = await claude.use('downloads').catch(() => null);
    if (d) return d.save({ filename: name, data: new Blob([text], { type }) });
    if (navigator.clipboard) { await navigator.clipboard.writeText(text); return 'copiado'; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export const csv = st => {
  const q = s => { s = String(s ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }, c = Object.fromEntries(st.cats.map(c => [c.id, c]));
  return '\ufeffFecha;Tipo;Categoría;Subcategoría;Importe;Nota\r\n' + [...st.tx].sort((a, b) => a.date < b.date ? -1 : 1).map(t => [t.date, t.type === 'in' ? 'Ingreso' : 'Egreso', q(c[t.cat]?.name), q(c[t.cat]?.subs?.find(s => s.id === t.sub)?.name), String(t.amount).replace('.', ','), q(t.note)].join(';')).join('\r\n');
};
const isDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && new Date(d + 'T00:00Z').getTime() > 0 && new Date(d + 'T00:00Z').toISOString().startsWith(d), str = (s, n = 80) => String(s ?? '').slice(0, n), key = s => str(s, 40).replace(/[^\w-]/g, '');
// Una copia importada se reconstruye campo por campo: nada desconocido entra al estado.
export function sanitize(o, blank) {
  if (!o || o.v !== 1 || !Array.isArray(o.tx) || !Array.isArray(o.cats)) throw new Error('No es una copia de Arcas del Reino.');
  const num = n => { n = Number(n); if (!Number.isFinite(n)) throw new Error('La copia tiene importes dañados.'); return n; };
  const date = d => { if (!isDate(d)) throw new Error('La copia tiene fechas dañadas.'); return d; };
  const nat = n => ['need', 'want', 'debt'].includes(n) ? n : 'need', io = t => t === 'in' ? 'in' : 'out';
  return {
    ...blank, ready: true, cv: [4, 3, 2].find(v => o.cv >= v) || 1, places: Object.fromEntries(Object.entries(o.places || {}).filter(([k, v]) => /^[a-z]{3,12}$/.test(k) && v).map(([k, v]) => [k, str(v, 22)])), createdAt: date(o.createdAt), opening: num(o.opening || 0), inflation: num(o.inflation || 0),
    king: { name: str(o.king?.name, 30), style: o.king?.style === 'reina' ? 'reina' : 'rey', currency: /^[A-Z]{3}$/.test(o.king?.currency) ? o.king.currency : 'UYU' },
    cats: o.cats.map(c => ({ id: key(c.id), name: str(c.name, 40), icon: key(c.icon), kind: io(c.kind), ...(c.kind !== 'in' && { nature: nat(c.nature), place: key(c.place) }), ...(Array.isArray(c.subs) && { subs: c.subs.map(s => ({ id: key(s.id), name: str(s.name, 30), ...(s.off && { off: true }) })) }), ...(c.off && { off: true }) })),
    tx: o.tx.map(t => ({ id: key(t.id), type: io(t.type), cat: key(t.cat), amount: num(t.amount), date: date(t.date), note: str(t.note), ...(t.sub && { sub: key(t.sub) }), ...(t.rid && { rid: key(t.rid) }), ...(t.prev && { prev: true }) })),
    projects: (o.projects || []).map(p => ({ id: key(p.id), name: str(p.name, 40), kind: key(p.kind), target: num(p.target), due: date(p.due), createdAt: date(p.createdAt), ...(isDate(p.pricedAt) && { pricedAt: p.pricedAt }), ...(p.done && { done: true }), moves: (p.moves || []).map(m => ({ id: key(m.id), date: date(m.date), amount: num(m.amount) })) })),
    recurring: (o.recurring || []).map(r => ({ id: key(r.id), type: io(r.type), cat: key(r.cat), name: str(r.name, 40), amount: num(r.amount), day: Math.min(31, Math.max(1, num(r.day) | 0)), createdAt: date(r.createdAt), ...(r.sub && { sub: key(r.sub) }), ...(r.vary && { vary: true }), ...(r.skipped && { skipped: str(r.skipped, 7) }), ...(Array.isArray(r.skips) && { skips: r.skips.map(s => str(s, 7)) }) })),
    days: Object.fromEntries(Object.keys(o.days || {}).filter(isDate).map(d => [d, 1])),
    challenge: null, wins: Object.fromEntries(Object.entries(o.wins || {}).filter(([d]) => isDate(d)).map(([d, n]) => [d, Math.min(3, Math.max(0, num(n)))])),
    goals: Object.fromEntries(Object.entries(o.goals || {}).filter(([y, n]) => /^20\d\d$/.test(y) && Number(n) > 0).map(([y, n]) => [y, num(n)])), best: Math.min(100, Math.max(0, num(o.best || 0))), notify: { on: false, hour: Math.min(23, Math.max(0, num(o.notify?.hour ?? 21) | 0)) }, seen: { regions: num(o.seen?.regions || 0), stones: num(o.seen?.stones || 0) },
  };
}
