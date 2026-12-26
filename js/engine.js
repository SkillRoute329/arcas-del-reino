// Motor contable y reglas del juego. Funciones puras: reciben el estado y la fecha, no tocan la pantalla.
// Fechas: texto 'AAAA-MM-DD' en hora local del usuario.

const pad = n => String(n).padStart(2, '0');
export const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => isoOf(new Date());
const utc = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const diffDays = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const addDays = (s, n) => new Date(utc(s) + n * 864e5).toISOString().slice(0, 10);
export const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m: 1-12
export function addMonths(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  const t = y * 12 + (m - 1) + n, yy = Math.floor(t / 12), mm = t - yy * 12 + 1;
  return `${yy}-${pad(mm)}-${pad(Math.min(d, lastDay(yy, mm)))}`;
}
export const monthOf = s => s.slice(0, 7);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sum = (xs, f = x => x) => xs.reduce((t, x) => t + f(x), 0);
const cents = x => Math.round(x * 100) / 100;

export const RULES = {
  need: .5, want: .3, save: .2,      // regla 50/30/20
  cushionMonths: 3,                  // piso habitual del fondo de emergencia
  debtOk: .2, debtMax: .36,          // hoja de trabajo del CFPB
  habitDays: 66,                     // promedio observado por Lally et al.
};

export const REGIONS = [
  { days: 3, id: 'bosque', name: 'Bosque del Rey', title: 'el Curioso', titleF: 'la Curiosa' },
  { days: 7, id: 'lago', name: 'Puerto del faro', title: 'el Aplicado', titleF: 'la Aplicada' },
  { days: 14, id: 'montes', name: 'Guarida del Dragón', title: 'el Constante', titleF: 'la Constante' },
  { days: 30, id: 'ciudad', name: 'Ciudad lejana', title: 'el Prudente', titleF: 'la Prudente' },
  { days: 66, id: 'mar', name: 'Mar del Hábito', title: 'el Sabio', titleF: 'la Sabia' },
];

export const PLACES = {
  mercado: 'Feria', molino: 'Molino', establo: 'Caballeriza', botica: 'Botica',
  monasterio: 'Abadía', prestamista: 'Prestamista', salon: 'Salón de fiestas',
};
// Lo que cada edificio significa hoy. Se puede cambiar: el nombre propio queda en st.places.
export const MODERN = { mercado: 'Compras', molino: 'Hogar', establo: 'Transporte', botica: 'Salud', monasterio: 'Educación', prestamista: 'Deudas', salon: 'Ocio y salidas' };
export const placeName = (st, k) => st.places?.[k] || MODERN[k] || PLACES[k];
export const NATURES = { need: 'Necesidad', want: 'Gusto', debt: 'Deuda' };

let seq = 0;
export const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

export const CATALOG = {
  in: [
    ['salario', 'Sueldo', 'crown', 'Pago del mes,Aguinaldo,Salario vacacional,Horas extra'], ['changas', 'Trabajos sueltos', 'hammer'], ['alquileres', 'Alquileres', 'key'],
    ['cripto', 'Criptomonedas', 'coin'], ['ventas', 'Ventas', 'scales'], ['jubilacion', 'Jubilación o pensión', 'shield'],
  ].map(([id, name, icon, subs]) => ({ id, name, icon, kind: 'in', ...(subs && { subs: subs.split(',').map((name, i) => ({ id: `${id}-${i + 1}`, name })) }) })),
  out: [
    ['hogar', 'Comida', 'bread', 'need', 'mercado', 'Supermercado,Feria,Carnicería,Limpieza'],
    ['vivienda', 'Hogar', 'house', 'need', 'molino', 'Alquiler o cuota,Luz,Agua,Gas,Internet,Impuestos,Arreglos'],
    ['auto', 'Auto', 'wheel', 'need', 'establo', 'Combustible,Seguro,Patente,Mantenimiento,Peajes y estacionamiento'],
    ['transporte', 'Ómnibus y taxi', 'bus', 'need', 'establo', 'Ómnibus,Taxi o aplicación'],
    ['salud', 'Salud', 'potion', 'need', 'botica', 'Mutualista,Farmacia,Consultas'],
    ['educacion', 'Educación', 'book', 'need', 'monasterio', 'Cuota,Materiales,Cursos'],
    ['deudas', 'Deudas y cuotas', 'scales', 'debt', 'prestamista', 'Tarjeta,Préstamo'],
    ['salidas', 'Salidas a comer', 'goblet', 'want', 'salon', 'Restaurante,Pedidos a casa,Café'],
    ['fiestas', 'Fiestas y ocio', 'lute', 'want', 'salon', 'Fiestas,Suscripciones,Paseos'],
    ['ropa', 'Ropa y caprichos', 'cloak', 'want', 'mercado', 'Ropa,Regalos,Tecnología'],
  ].map(([id, name, icon, nature, place, subs]) => ({ id, name, icon, nature, place, kind: 'out', subs: subs.split(',').map((name, i) => ({ id: `${id}-${i + 1}`, name })) })),
};

// Reinos fundados antes de las subcategorías: se les agregan una sola vez, sin tocar lo anotado ni los nombres que la persona cambió.
const OLD = { hogar: 'Comida del hogar', vivienda: 'Vivienda y servicios', transporte: 'Transporte' };
// Por el nombre se sabe a qué edificio va un gasto y de qué clase es: «Créditos» va al Prestamista y es deuda. Es una propuesta; la persona la puede cambiar.
const HINTS = [
  [/\b(deuda|credito|prestamo|tarjeta|hipoteca|financi|refinanci|visa|master)/, 'debt', 'prestamista', 'scales'],
  [/\b(estudi|educa|curso|colegio|escuela|liceo|universi|facultad|clases|idioma|jardin)/, 'need', 'monasterio', 'book'],
  [/\b(salud|medic|farmacia|dentist|odonto|mutual|optic|lentes|psico|terapia|hospital)/, 'need', 'botica', 'potion'],
  [/\b(autos?\b|automo|moto|camion|nafta|combustible|gasoil|taxi|uber|omnibus|boleto|transporte|bici|vehiculo|patente|peaje|garaje|mecanico)/, 'need', 'establo', 'wheel'],
  [/\b(casa|hogar|vivienda|alquiler|luz\b|agua\b|gas\b|internet|ute\b|ose\b|antel|servicios|muebles?\b|gastos comunes|expensas|contribucion)/, 'need', 'molino', 'house'],
  [/\b(fiesta|salida|ocio|bar\b|bares|cine|juego|viaje|vacacion|hobby|streaming|suscrip|cerveza|cigarr|apuesta|restaur|delivery|paseo|futbol)/, 'want', 'salon', 'goblet'],
  [/\b(mascota|perro|gato|veterinari)/, 'need', 'mercado', 'paw'], [/\b(ropa|calzado|regalo|perfume|peluquer|tecnolog|capricho)/, 'want', 'mercado', 'cloak'],
  [/\b(super|almacen|feria|comida|carnicer|verdul|panader|limpieza)/, 'need', 'mercado', 'bread'], [/\bcuotas?\b/, 'debt', 'prestamista', 'scales'],
];
export function guess(...names) {
  for (const n of names) { const s = String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), h = HINTS.find(h => h[0].test(s)); if (h) return { nature: h[1], place: h[2], icon: h[3] }; }
  return null;
}
export function upgrade(st) {
  if (st.cv >= 4 || !st.cats.length) return st;
  // Las categorías propias caían todas en la Feria sin avisar: las que quedaron con esos valores de fábrica van a donde dice su nombre.
  for (const c of st.cats) if (c.kind === 'out' && c.place === 'mercado' && c.nature === 'need' && !CATALOG.out.some(x => x.id === c.id)) { const g = guess(c.name, ...(c.subs || []).map(s => s.name)); if (g) { c.place = g.place; c.nature = g.nature; if (c.icon === 'coin') c.icon = g.icon; } }
  if (st.cv >= 3) {
    // Una versión de prueba había pasado al saldo inicial lo anotado con fecha anterior a la fundación. Si el saldo es justo esa suma, se saca, para no contarlo dos veces.
    let n = 0; for (const t of st.tx) if (t.date < st.createdAt && !t.prev) { n = cents(n + (t.type === 'in' ? t.amount : -t.amount)); if (n && n === st.opening) { st.opening = 0; break; } }
    st.cv = 4; return st;
  }
  if (st.cv >= 2) { st.cv = 4; return st; }
  for (const c of st.cats) { const d = CATALOG.out.find(x => x.id === c.id); if (!d || c.subs) continue; c.subs = structuredClone(d.subs); if (c.name === OLD[c.id]) { c.name = d.name; c.icon = d.icon; } }
  const i = st.cats.findIndex(c => c.id === 'transporte');
  if (i >= 0 && !st.cats.some(c => c.id === 'auto' || c.name.trim().toLowerCase() === 'auto')) st.cats.splice(i, 0, structuredClone(CATALOG.out.find(c => c.id === 'auto')));
  st.cv = 4; return st;
}
// Reescribe las subcategorías de una categoría. Las que se quitan pero ya tienen gastos quedan guardadas, sin ofrecerse más.
// ¿Esto que se anota a mano es uno de los fijos del mes? Misma categoría, sin cobrar todavía y un importe parecido. Evita contarlo dos veces.
// Lo que se espera de un cobro o pago mensual: el importe fijo o, si varía (jornales, comisiones, la luz), el promedio de los últimos tres.
export function expected(st, r) {
  const l = r.vary ? st.tx.filter(t => t.rid === r.id).sort((p, q) => p.date < q.date ? 1 : -1).slice(0, 3) : [];
  return l.length ? cents(mean(l.map(t => t.amount))) : r.amount;
}
const skipped = (r, ym) => r.skipped === ym || !!r.skips?.includes(ym);
// Aguinaldo, salario vacacional y horas extra no son el sueldo del mes: si se confundieran, el sueldo no se pediría.
const extra = (st, r, x) => !r.sub && /aguinaldo|vacacional|extra/i.test(st.cats?.find(c => c.id === x.cat)?.subs?.find(s => s.id === x.sub)?.name || '');
export function matchRecurring(st, x) {
  const ym = monthOf(x.date);
  return st.recurring.filter(r => r.type === x.type && r.cat === x.cat && (!r.sub || !x.sub || r.sub === x.sub) && !extra(st, r, x) && !skipped(r, ym) && (r.vary ? x.amount >= expected(st, r) * .4 : Math.abs(x.amount - r.amount) <= r.amount * .25) && !st.tx.some(t => t.rid === r.id && monthOf(t.date) === ym))
    .sort((p, q) => Math.abs(x.amount - p.amount) - Math.abs(x.amount - q.amount))[0];
}
export function setSubs(st, id, list) {
  const c = st.cats.find(c => c.id === id), old = c.subs || [], seen = new Set(), next = [];
  for (const { id: sid, name } of list) {
    const n = String(name).trim().slice(0, 30), k = n.toLowerCase(); if (!n || seen.has(k)) continue; seen.add(k);
    next.push({ id: sid || old.find(s => s.off && s.name.toLowerCase() === k)?.id || uid(), name: n });
  }
  const used = s => st.tx.some(t => t.cat === id && t.sub === s.id) || st.recurring.some(r => r.cat === id && r.sub === s.id);
  c.subs = [...next, ...old.filter(s => !next.some(x => x.id === s.id) && used(s)).map(s => ({ ...s, off: true }))];
  return c.subs;
}

export const newState = (date = today()) => ({
  v: 1, createdAt: date, updatedAt: 0, ready: false,
  king: { name: '', style: 'rey', currency: 'UYU' }, opening: 0, inflation: 0,
  cv: 4, places: {}, goals: {}, cats: [], tx: [], projects: [], recurring: [], days: {},
  notify: { on: false, hour: 21 }, challenge: null, wins: {}, seen: { regions: 0, stones: 0 },
});

// ---------- lectura de importes escritos a mano ("1.500", "1.500,50", "1500.5") ----------
export function parseAmount(raw) {
  let s = String(raw ?? '').replace(/[^\d.,]/g, '').replace(/^[.,]+(?=\d+[.,]|\d{3}$)/, '');
  if (!/\d/.test(s)) return NaN;
  const dot = s.lastIndexOf('.'), com = s.lastIndexOf(',');
  if (dot >= 0 && com >= 0) {
    const dec = dot > com ? '.' : ',', th = dec === '.' ? ',' : '.';
    s = s.split(th).join(''); const i = s.lastIndexOf(dec); s = s.slice(0, i).split(dec).join('') + '.' + s.slice(i + 1);
  } else {
    const sep = dot >= 0 ? '.' : com >= 0 ? ',' : null;
    if (sep) {
      const parts = s.split(sep);
      const last = parts.at(-1), thousands = last.length === 3 && parts[0] !== '0' && parts[0] !== '' && parts[0].length <= 3; // «1.500.50» son 1500,50: el último grupo no es de mil
      s = thousands || (parts.length > 2 && !last) ? parts.join('') : parts.slice(0, -1).join('') + '.' + last;
    }
  }
  const n = Number(s);
  return Number.isFinite(n) ? cents(n) : NaN;
}

// ---------- cambios de estado ----------
// Un día cuenta para el hábito si se anota ese mismo día o hasta dos después: cargar un mes de golpe no levanta torres.
export function logDay(st, date, now) {
  const d = diffDays(date, now);
  if (d >= 0 && d <= 2 && !st.days[date]) { st.days[date] = 1; return true; }
  return false;
}
export function addTx(st, { type, cat, sub, amount, date, note = '', rid, prev }, now) {
  // El pago de un fijo lleva siempre la misma identidad en ese mes: si se confirma en dos aparatos a la vez, es uno solo.
  const own = rid && `${rid}-${monthOf(date)}`, tx = { id: own && !st.tx.some(t => t.id === own) ? own : uid(), type, cat, amount: cents(amount), date, note };
  if (sub) tx.sub = sub;
  if (rid) tx.rid = rid;
  if (prev) tx.prev = true;
  st.tx.push(tx);
  return { tx, stone: logDay(st, date, now) };
}
export const contribute = (st, pid, amount, date) => {
  const p = st.projects.find(p => p.id === pid);
  p.moves.push({ id: uid(), date, amount: cents(amount) });
  return p;
};

// ---------- cuentas ----------
export const savedIn = p => cents(sum(p.moves, m => m.amount));
// Todo lo anotado mueve las arcas, tenga la fecha que tenga. Sólo queda afuera lo que la persona marcó como ya contado en lo que tenía al empezar (`prev`).
export const reserves = st => cents(st.opening + sum(st.tx.filter(t => !t.prev), t => t.type === 'in' ? t.amount : -t.amount) - sum(st.projects, savedIn));

export function totals(st, from, to) {
  const r = { inc: 0, out: 0, need: 0, want: 0, debt: 0, contrib: 0, byCat: {}, bySub: {}, byPlace: {} };
  const cats = Object.fromEntries(st.cats.map(c => [c.id, c]));
  for (const t of st.tx) {
    if (t.date < from || t.date > to) continue;
    r.byCat[t.cat] = cents((r.byCat[t.cat] || 0) + t.amount);
    const s = r.bySub[t.cat] ||= {}; s[t.sub || ''] = cents((s[t.sub || ''] || 0) + t.amount);
    if (t.type === 'in') { r.inc += t.amount; continue; }
    const c = cats[t.cat] || {};
    r.out += t.amount;
    r[c.nature || 'need'] += t.amount;
    const pl = c.place || 'mercado';
    r.byPlace[pl] = cents((r.byPlace[pl] || 0) + t.amount);
  }
  for (const p of st.projects) for (const m of p.moves) if (m.date >= from && m.date <= to) r.contrib += m.amount;
  for (const k of ['inc', 'out', 'need', 'want', 'debt', 'contrib']) r[k] = cents(r[k]);
  return r;
}
export const monthTotals = (st, ym) => totals(st, ym + '-01', ym + '-31');

export const startOf = st => st.tx.reduce((m, t) => t.date < m ? t.date : m, st.createdAt);

// Desde cuándo hay datos para calcular lo típico. Un gasto viejo suelto no abre meses vacíos: harían creer que no se cobraba.
const baseOf = st => st.tx.reduce((m, t) => t.type === 'in' && t.date < m ? t.date : m, st.createdAt);

// Meses "corridos" hacia atrás desde hoy: cada uno contiene exactamente un cobro o pago mensual, caiga el día que caiga.
function blocks(st, now, max = 6) {
  const start = baseOf(st), out = [], byId = Object.fromEntries(st.recurring.map(r => [r.id, r])), [ny, nm, nd] = now.split('-').map(Number);
  // El último día del mes vale 31, y un fijo pagado en su fecha vale por su día: así un sueldo de fin de mes no cae dos veces (ni ninguna) en un mes corto.
  const day = t => { const [y, m, d] = t.date.split('-').map(Number), l = lastDay(y, m), r = byId[t.rid]; return r && d === Math.min(r.day, l) ? r.day : d === l ? 31 : d; };
  const end = nd === lastDay(ny, nm), today = end ? 31 : nd, lot = Array.from({ length: max }, () => []);
  // Un fijo que ya venció y todavía no se confirmó cuenta por lo esperado, y uno pagado antes o después de su día cuenta en su mes: el día de cobro no puede parecer una caída.
  const cur = monthOf(now), open = pendingRecurring(st, now).filter(r => r.ym === cur).map(r => ({ rid: r.id, type: r.type, cat: r.cat, sub: r.sub, amount: expected(st, r), date: r.due })), all = [...st.tx, ...open];
  const paid = new Set(all.filter(t => t.rid && t.date <= now && monthOf(t.date) === cur).map(t => t.rid));
  for (const t of all) { if (t.date > now) continue; const [y, m] = t.date.split('-').map(Number), r = byId[t.rid], wait = r ? !paid.has(r.id) && !skipped(r, cur) : day(t) > today, i = Math.max(0, (ny - y) * 12 + nm - m - (wait ? 1 : 0)); if (i < max) lot[i].push(t); }
  for (let i = 0; i < max; i++) {
    const from = end ? addMonths(monthOf(now) + '-01', -i) : addDays(addMonths(now, -(i + 1)), 1);
    if (from < start) break;
    out.push(totals({ cats: st.cats, tx: lot[i], projects: [] }, '0', '9'));
  }
  return out;
}
const mean = xs => xs.length ? sum(xs) / xs.length : 0;

export function monthly(st, now) {
  const since = baseOf(st), hist = diffDays(since, now) + 1, bs = blocks(st, now);
  if (bs.length) {
    const incs = bs.map(b => b.inc), avg = mean(incs), last3 = bs.slice(0, 3);
    const irregular = bs.length > 1 && avg > 0 && (Math.max(...incs) - Math.min(...incs)) / avg > .35;
    // Ingreso irregular: se planifica con el promedio de los meses flojos, no con el de los buenos.
    const low = [...incs].sort((a, b) => a - b).slice(0, Math.ceil(incs.length / 2));
    const m = { hist, months: bs.length, provisional: false, irregular, incAvg: avg, inc: irregular ? mean(low) : avg };
    for (const k of ['out', 'need', 'want', 'debt']) m[k] = mean(last3.map(b => b[k]));
    m.byCat = {};
    for (const b of last3) for (const [c, v] of Object.entries(b.byCat)) m.byCat[c] = (m.byCat[c] || 0) + v / last3.length;
    return m;
  }
  // Menos de un mes de datos: lo fijo se toma entero y lo variable se proyecta por día.
  const cats = Object.fromEntries(st.cats.map(c => [c.id, c]));
  const m = { hist, months: 0, provisional: true, irregular: false, out: 0, need: 0, want: 0, debt: 0, byCat: {} };
  // De cada fijo vale lo que de verdad se cobró o pagó; si todavía no pasó, lo esperado.
  const worth = r => { const l = st.tx.filter(x => x.rid === r.id && x.type === r.type && x.date <= now); return l.length ? mean(l.map(x => x.amount)) : expected(st, r); };
  const recIn = sum(st.recurring.filter(r => r.type === 'in'), worth);
  const fixed = new Set(st.recurring.map(r => r.id));
  m.inc = m.incAvg = recIn + sum(st.tx.filter(x => x.type === 'in' && !fixed.has(x.rid)), x => x.amount);
  const add = (cat, v) => { m.out += v; m[cats[cat]?.nature || 'need'] += v; m.byCat[cat] = (m.byCat[cat] || 0) + v; };
  for (const r of st.recurring) if (r.type === 'out') add(r.cat, worth(r));
  const span = Math.max(hist, 7);
  // Una compra grande suelta (más del 15 % del ingreso) se cuenta una vez: comprar una heladera no es comprar una por semana.
  for (const x of st.tx) if (x.type === 'out' && !fixed.has(x.rid) && x.date >= since && x.date <= now) add(x.cat, m.inc > 0 && x.amount > m.inc * .15 ? x.amount : x.amount / span * 30);
  return m;
}

// ---------- el año ----------
// Lo que quedó cada mes, lo que va del año y cómo cerraría si los meses que faltan son típicos. La meta es cuánto tiene que quedar en el año.
export function yearly(st, now, year = +now.slice(0, 4), m = monthly(st, now)) {
  const cur = monthOf(now), first = monthOf(startOf(st)), net = m.inc - m.out, known = m.inc > 0 && !(m.provisional && m.hist < 7), months = [];
  // Si este mes ya entró todo lo mensual, no se espera más: un mes flojo se cuenta flojo.
  const ins = st.recurring.filter(r => r.type === 'in'), all = ins.length > 0 && ins.every(r => skipped(r, cur) || st.tx.some(t => t.rid === r.id && monthOf(t.date) === cur));
  for (let i = 1; i <= 12; i++) {
    const ym = `${year}-${pad(i)}`, t = monthTotals(st, ym), when = ym > cur ? 'futuro' : ym === cur ? 'curso' : ym < first && !t.inc && !t.out ? 'antes' : 'pasado';
    // Del mes en curso se toma lo ya anotado y se completa hasta lo típico.
    const end = when === 'futuro' ? net : when === 'curso' ? (all ? t.inc : Math.max(t.inc, m.inc)) - Math.max(t.out, m.out) : t.inc - t.out;
    months.push({ ym, when, inc: t.inc, out: t.out, left: cents(t.inc - t.out), end: cents(end) });
  }
  const t = totals(st, `${year}-01-01`, `${year}-12-31`), left = cents(t.inc - t.out), rest = months.filter(x => x.when === 'futuro' || x.when === 'curso').length, goal = st.goals?.[year] || 0;
  const end = !rest ? left : known ? cents(sum(months, x => x.end)) : null;
  const verdict = !goal ? null : left >= goal && !rest ? 'cumplida' : !rest ? 'no-cumplida' : end === null ? 'sin-datos' : end >= goal ? 'llega' : 'no-llega';
  return { year, months, t, left, end, goal, rest, verdict, perMonth: goal && rest ? Math.max(0, (goal - left) / rest) : 0, typical: cents(net), since: months.find(x => x.when === 'pasado' || x.when === 'curso')?.ym || null };
}

// ---------- hábito ----------
// Un único día perdido no corta la racha si antes hubo al menos seis anotados (Lally: faltar una vez no arruina el hábito).
export function runs(st) {
  const ds = Object.keys(st.days).sort(), rs = [];
  let r = null, clean = 0;
  for (const d of ds) {
    const gap = r ? diffDays(r.end, d) : 0;
    if (r && gap === 1) { r.len++; clean++; r.end = d; }
    else if (r && gap === 2 && clean >= 6) { r.len++; clean = 1; r.end = d; r.forgiven++; }
    else { r = { start: d, end: d, len: 1, forgiven: 0 }; clean = 1; rs.push(r); }
  }
  if (r) r.clean = clean;
  return rs;
}
export function habit(st, now) {
  const rs = runs(st), last = rs.at(-1), total = Object.keys(st.days).length;
  const gap = last ? diffDays(last.end, now) : Infinity;
  const streak = last && (gap <= 1 || (gap === 2 && last.clean >= 6)) ? last.len : 0;
  const unlocked = REGIONS.filter(r => total >= r.days).length;
  return {
    total, streak, best: Math.max(0, ...rs.map(r => r.len)), loggedToday: !!st.days[now], loggedYesterday: !!st.days[addDays(now, -1)],
    away: last ? gap : diffDays(st.createdAt, now), unlocked, next: REGIONS[unlocked] || null,
    title: st.king.style === 'reina' ? (unlocked ? REGIONS[unlocked - 1].titleF : 'la Recién Coronada') : unlocked ? REGIONS[unlocked - 1].title : 'el Recién Coronado',
  };
}

// Piedras: 1 por día anotado, 3 por cada siete días de racha, 1 por día con aporte a un proyecto.
// Cada mes en que los gustos pasan del 30 % del ingreso, el salón de fiestas se lleva hasta 10.
export function stones(st, now) {
  const days = Object.keys(st.days).length;
  const weeks = sum(runs(st), r => Math.floor(r.len / 7) * 3);
  const gifts = new Set(st.projects.flatMap(p => p.moves.filter(m => m.amount > 0).map(m => m.date))).size;
  const wins = sum(Object.values(st.wins || {}));
  const earned = days + weeks + gifts + wins;
  const ref = monthly(st, now).inc, cur = monthOf(now), first = monthOf(startOf(st)), byMonth = [];
  for (const ym of [...new Set(st.tx.map(t => monthOf(t.date)))].sort()) {
    const m = monthTotals(st, ym), inc = ym === cur || ym === first ? Math.max(m.inc, ref) : m.inc; // meses incompletos
    if (inc <= 0) continue;
    const over = m.want / inc - RULES.want;
    if (over > 1e-9) byMonth.push({ ym, n: Math.min(10, Math.ceil(over * 40 - 1e-6)), share: m.want / inc });
  }
  const lost = Math.min(sum(byMonth, b => b.n), Math.floor(earned / 2));
  return { days, weeks, gifts, wins, earned, lost, byMonth, n: earned - lost };
}

// ---------- proyectos ----------
export function forecast(st, now, m = monthly(st, now)) {
  let free = m.inc - m.out;
  const cats = Object.fromEntries(st.cats.map(c => [c.id, c]));
  const order = [...st.projects].sort((a, b) => a.due < b.due ? -1 : 1), res = {};
  // Nunca se propone recortar un gusto más de la mitad, ni el mismo recorte para dos proyectos.
  const pool = Object.entries(m.byCat).filter(([c]) => cats[c]?.nature === 'want').sort((a, b) => b[1] - a[1]).map(([cat, v]) => ({ cat, from: v, left: v * .5 }));
  for (const p of order) {
    const saved = savedIn(p), days = diffDays(now, p.due), left = Math.max(days / 30.44, 0);
    const target = cents(p.target * (1 + (st.inflation || 0) / 100) ** Math.max(diffDays(p.pricedAt || p.createdAt, p.due) / 365.25, 0)); // sube desde el día en que se puso el precio; si no, la meta se achicaría sola
    if (p.done) { res[p.id] = { id: p.id, saved, target: saved || target, remaining: 0, pct: 1, monthsLeft: left, need: 0, cuts: [], gap: 0, pace: 0, free, etaPace: 0, etaFree: 0, verdict: 'logrado' }; continue; } // ya se compró: no pide nada
    const remaining = Math.max(0, cents(target - saved));
    const f = { id: p.id, saved, target, remaining, pct: clamp(saved / target), monthsLeft: left, need: remaining / Math.max(left, 1), cuts: [], gap: 0 };
    const from = addMonths(now, -3), born = p.createdAt > from ? p.createdAt : from;
    const span = clamp(diffDays(born, now) / 30.44, 1, 3);
    f.pace = Math.max(0, sum(p.moves.filter(x => x.date > from && x.date <= now), x => x.amount) / span);
    f.free = free;
    f.etaPace = f.pace > 0 ? remaining / f.pace : Infinity;
    f.etaFree = free > 0 ? remaining / free : Infinity;
    if (!remaining) f.verdict = 'logrado';
    else if (days < 0) f.verdict = 'vencido';
    else if (m.inc <= 0 || (m.provisional && m.hist < 7)) f.verdict = 'sin-datos';
    else if (f.pace >= f.need * .97 && free >= f.need * .97) f.verdict = 'cumple';
    else if (free >= f.need) f.verdict = 'puede';
    else {
      f.verdict = 'no-llega';
      let gap = f.need - Math.max(free, 0);
      for (const w of pool) {
        if (gap <= .5) break;
        const cut = Math.min(gap, w.left);
        if (cut > .5) { f.cuts.push({ cat: w.cat, cut, from: w.from }); w.left -= cut; gap -= cut; }
      }
      f.gap = gap > .5 ? gap : 0;
    }
    if (remaining && f.verdict !== 'vencido') free -= f.need;
    res[p.id] = f;
  }
  return res;
}

// ---------- salud del reino ----------
export function health(st, now, m = monthly(st, now)) {
  const span = Math.min(14, Math.max(1, diffDays(st.createdAt, now) + 1));
  let logged = 0;
  for (let i = 0; i < span; i++) if (st.days[addDays(now, -i)]) logged++;
  const essential = m.need + m.debt;
  const cushion = Math.max(0, reserves(st)) + sum(st.projects.filter(p => p.kind === 'fondo'), savedIn);
  const has = m.inc > 0, saveRate = has ? (m.inc - m.out) / m.inc : null;
  const parts = [
    { id: 'registro', name: 'Constancia al anotar', w: 30, v: logged / span, detail: { logged, span } },
    { id: 'ahorro', name: 'Capacidad de ahorro', w: 25, v: has ? clamp(saveRate / RULES.save) : null, detail: { rate: saveRate } },
    { id: 'gustos', name: 'Gustos bajo control', w: 20, v: has ? clamp(1 - (m.want / m.inc - RULES.want) / RULES.want) : null, detail: { rate: has ? m.want / m.inc : null } },
    { id: 'colchon', name: 'Fondo de emergencia', w: 15, v: essential > 0 ? clamp(cushion / essential / RULES.cushionMonths) : null, detail: { months: essential > 0 ? cushion / essential : null } },
    { id: 'deudas', name: 'Peso de las deudas', w: 10, v: has ? clamp((.5 - m.debt / m.inc) / (.5 - RULES.debtOk)) : null, detail: { rate: has ? m.debt / m.inc : null } },
  ];
  const on = parts.filter(p => p.v !== null);
  const score = Math.round(100 * sum(on, p => p.v * p.w) / sum(on, p => p.w));
  return { score: has ? score : Math.min(score, 60), // sin saber qué entra no se puede decir que prospera
    parts, saveRate, cushion, essential };
}

export const dueOf = (r, ym) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(Math.min(r.day, lastDay(y, m)))}`; };
export function pendingRecurring(st, now) {
  // Un ingreso declarado hoy con día de cobro ya pasado también se pregunta: el saldo inicial es sólo el ahorro previo.
  // También los de meses anteriores, hasta un año: quien pasa un tiempo sin entrar no pierde un sueldo ni un alquiler.
  return Array.from({ length: 12 }, (_, i) => monthOf(addMonths(monthOf(now) + '-01', i - 11))).flatMap(ym => st.recurring.map(r => ({ ...r, ym, due: dueOf(r, ym) }))
    .filter(r => r.due <= now && (r.due >= r.createdAt || (r.type === 'in' && ym === monthOf(r.createdAt))) && !skipped(r, ym) && !st.tx.some(t => t.rid === r.id && monthOf(t.date) === ym)));
}

// ---------- desafío semanal del bufón: tres piedras si se cumple ----------
export const weekOf = d => addDays(d, -((new Date(utc(d)).getUTCDay() + 6) % 7));
export const CHALLENGE_PRIZE = 3;
export function challengeProgress(st, ch) {
  const end = addDays(ch.ws, 6);
  if (ch.id === 'dias') { const n = Object.keys(st.days).filter(d => d >= ch.ws && d <= end).length; return { n, goal: ch.goal, done: n >= ch.goal }; }
  if (ch.id === 'aporte') { const n = st.projects.some(p => p.moves.some(m => m.amount > 0 && m.date >= ch.ws && m.date <= end)) ? 1 : 0; return { n, goal: 1, done: !!n }; }
  const n = totals(st, ch.ws, end).byCat[ch.cat] || 0;
  return { n, goal: ch.goal, done: n <= ch.goal, atEnd: true };
}
// Elige el desafío de la semana y cobra el anterior. Devuelve true si cambió el estado.
export function ensureChallenge(st, now) {
  const ws = weekOf(now); let changed = false; st.wins ||= {};
  const cur = st.challenge;
  if (cur) {
    const p = challengeProgress(st, cur), over = cur.ws !== ws;
    // El de gastar menos sólo vale si esa semana se anotó de verdad.
    const honest = !p.atEnd || Object.keys(st.days).filter(d => d >= cur.ws && d <= addDays(cur.ws, 6)).length >= 4;
    if (p.done && (!p.atEnd || over) && honest && !st.wins[cur.ws]) { st.wins[cur.ws] = CHALLENGE_PRIZE; changed = true; }
    if (!over) return changed;
  }
  const prev = totals(st, addDays(ws, -7), addDays(ws, -1)).byCat, wants = st.cats.filter(c => c.nature === 'want' && prev[c.id] > 0).sort((a, b) => prev[b.id] - prev[a.id]);
  const options = [{ id: 'dias', goal: Math.min(6, 7 - diffDays(ws, now)) }];
  if (wants[0]) options.push({ id: 'gusto', cat: wants[0].id, goal: Math.round(prev[wants[0].id] * .8) });
  if (st.projects.some(p => savedIn(p) < p.target)) options.push({ id: 'aporte', goal: 1 });
  st.challenge = { ws, ...options[Math.floor(utc(ws) / 6048e5) % options.length] };
  return true;
}

export function analyze(st, now = today()) {
  const m = monthly(st, now);
  const h = health(st, now, m);
  return {
    now, m, health: h, habit: habit(st, now), stones: stones(st, now), reserves: reserves(st),
    projects: forecast(st, now, m), month: monthTotals(st, monthOf(now)), pending: pendingRecurring(st, now),
    // Aprieto real: lo esencial se come el ingreso. Ahí el bufón deja de burlarse.
    hardship: m.inc > 0 && !(m.provisional && m.hist < 7) && (m.need + m.debt) / m.inc > .85,
  };
}

export function money(n, cur, opts = {}) {
  const abs = Math.abs(n), dec = Math.round(abs * 100) % 100 ? 2 : 0;
  try {
    return new Intl.NumberFormat('es-UY', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', minimumFractionDigits: dec, maximumFractionDigits: dec, ...opts }).format(n);
  } catch { return '$ ' + n.toFixed(dec); }
}
// Montos cortos para los carteles del mapa.
export function shortMoney(n, cur, top = 1e8) {
  if (Math.abs(n) < top) return money(Math.abs(n) < 1e6 ? cents(n) : Math.round(n), cur); // exacto: la persona lo compara con lo que anotó
  const [v, u] = Math.abs(n) >= 1e6 ? [n / 1e6, ' M'] : [n / 1e3, ' mil'];
  return money(0, cur).replace('0', () => String(Math.round(v * (Math.abs(v) < 100 ? 10 : 1)) / (Math.abs(v) < 100 ? 10 : 1)).replace('.', ',')) + u;
}
export function monthsText(x) {
  if (!Number.isFinite(x)) return 'nunca';
  if (x < 1) return 'menos de un mes';
  const n = Math.ceil(x), y = Math.floor(n / 12), r = n % 12;
  if (n > 1200) return 'más de un siglo';
  const a = y ? `${y} ${y === 1 ? 'año' : 'años'}` : '', b = r ? `${r} ${r === 1 ? 'mes' : 'meses'}` : '';
  return [a, b].filter(Boolean).join(' y ');
}
