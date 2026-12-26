// «¿Qué pasa si…?»: ensaya meses futuros con las cuentas de verdad, sin tocarlas. Todo acá es puro: recibe el estado y devuelve números.
import { RULES, savedIn, addMonths, monthOf } from './engine.js';

export const HORIZON = 12;
const round = n => Math.round(n * 100) / 100;
// Importes redondos, como los que diría una persona.
export const nice = n => { if (!(n > 0)) return 0; const k = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.max(1, Math.round(n / k) * k); };

// El mes típico de la persona: cuánto entra, en qué se va y cuánto pone en cada proyecto.
export function baseline(st, a) {
  const name = id => st.cats.find(c => c.id === id), m = a.m;
  const cats = Object.entries(m.byCat).filter(([id, v]) => v > .5 && name(id)?.kind !== 'in').map(([id, v]) => ({ id, name: name(id)?.name || 'Sin categoría', nature: name(id)?.nature || 'need', v: round(v) })).sort((x, y) => y.v - x.v);
  const projects = st.projects.filter(p => !p.done && a.projects[p.id].remaining > 0).sort((p, q) => p.due < q.due ? -1 : 1).map(p => ({ id: p.id, name: p.name, due: p.due, target: a.projects[p.id].target, saved: savedIn(p), v: round(a.projects[p.id].pace) }));
  return { inc: round(m.inc), cats, projects, coffers: a.reserves, now: a.now };
}

// Un movimiento: { from, to, amount, at? }. Sin «at» vale todos los meses; con «at», sólo ese mes (1 es el próximo).
// Orígenes: arcas, extra (oro nuevo), ingreso (se cobra menos), cat:id, proj:id. Destinos: arcas, fuera (se gasta), cat:id, proj:id.
const on = (m, i) => m.at === undefined || m.at === i;
export function limit(b, from, moves = [], at) {
  if (from === 'arcas') return Math.max(0, b.coffers); if (from === 'extra') return Infinity;
  const [k, id] = from.split(':'), base = k === 'ingreso' ? b.inc : (k === 'cat' ? b.cats : b.projects).find(x => x.id === id)?.v || 0;
  // Lo que ya se movió desde ahí en el mes más cargado que toque este movimiento.
  const same = moves.filter(m => m.from === from), months = at !== undefined ? [at] : [0, ...same.map(m => m.at).filter(x => x !== undefined)];
  return Math.max(0, round(base - Math.max(...months.map(i => same.filter(m => on(m, i)).reduce((t, m) => t + m.amount, 0)))));
}
export function run(b, moves = [], months = HORIZON) {
  let coffers = b.coffers, stolen = 0, party = 0; const saved = Object.fromEntries(b.projects.map(p => [p.id, p.saved])), reached = {}, steps = [];
  for (let i = 1; i <= months; i++) {
    const act = moves.filter(m => on(m, i)), take = k => act.reduce((t, m) => t + (m.from === k ? m.amount : 0), 0), give = k => act.reduce((t, m) => t + (m.to === k ? m.amount : 0), 0);
    const inc = Math.max(0, b.inc + take('extra') - take('ingreso')); let out = give('fuera'), want = 0, need = 0;
    for (const c of b.cats) { const v = Math.max(0, c.v - take('cat:' + c.id)) + give('cat:' + c.id); out += v; if (c.nature === 'want') want += v; else need += v; }
    coffers += inc - out; const done = [];
    for (const p of b.projects) {
      if (reached[p.id]) continue; // sacar más de lo que se pone en el mes retira de lo ya ahorrado
      let put = p.v + give('proj:' + p.id) - take('proj:' + p.id); put = Math.max(-saved[p.id], Math.min(put, p.target - saved[p.id])); if (put > 0) put = Math.min(put, Math.max(0, coffers));
      saved[p.id] = round(saved[p.id] + put); coffers -= put; if (saved[p.id] >= p.target - .01) { reached[p.id] = i; done.push(p.id); }
    }
    coffers = round(coffers); const over = inc > 0 ? want / inc - RULES.want : want > 0 ? 1 : 0, stones = over > 1e-9 ? Math.min(10, Math.ceil(over * 40 - 1e-6)) : 0; stolen += stones; if (stones) party++;
    steps.push({ i, ym: monthOf(addMonths(b.now, i)), coffers, done, stones, need, saved: { ...saved } });
  }
  return { steps, end: steps.at(-1).coffers, red: steps.filter(s => s.coffers < 0).length, stolen, party, reached, saved, need: steps.at(-1).need };
}
// Compara «sigo igual» con «hago estos cambios». Las llegadas de los proyectos se buscan hasta diez años.
export function compare(b, moves, months = HORIZON) {
  const was = run(b, [], months), is = run(b, moves, months), far = run(b, [], 120), farIs = run(b, moves, 120);
  return { was, is, diff: round(is.end - was.end), projects: b.projects.map(p => { const x = far.reached[p.id], y = farIs.reached[p.id], due = months => months && addMonths(b.now, months) > p.due; return { ...p, was: x, is: y, late: !y || due(y), shift: x && y ? y - x : 0 }; }) };
}
export function face(c, moves) {
  if (c.is.red) return ['llanto', `Las arcas quedan en rojo en ${c.is.red} de los ${c.is.steps.length} meses.`];
  if (!moves.length) return ['sereno', 'Así sigue el reino si nada cambia.'];
  if (c.is.stolen > c.was.stolen) return ['enojo', `El salón se lleva ${c.is.stolen - c.was.stolen} piedras más del castillo.`];
  if (c.projects.some(p => p.was && (!p.is || p.shift > 0))) return ['triste', 'Hay un proyecto que se atrasa.'];
  if (c.projects.some(p => p.is && (!p.was || p.shift < 0))) return ['risa', 'Hay un proyecto que llega antes.'];
  if (c.is.stolen < c.was.stolen) return ['orgullo', `El castillo conserva ${c.was.stolen - c.is.stolen} piedras más.`];
  return c.diff > 0 ? ['contento', 'Las arcas terminan más llenas.'] : c.diff < 0 ? ['preocupado', 'Las arcas terminan más vacías.'] : ['sereno', 'Queda casi igual.'];
}

// ---------- la partida: doce meses, una decisión por mes ----------
export const shuffle = (l, seed) => { l = [...l]; let r = (Math.abs(seed) % 2147483646) + 1; for (let i = l.length - 1; i > 0; i--) { r = r * 16807 % 2147483647; const j = r % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const CARDS = [
  { id: 'carreta', mood: 'alarma', share: .25, text: $ => `Se rompió la carreta. El herrero pide ${$}. Sonrió demasiado al decirlo.`, bill: true },
  { id: 'muela', mood: 'sorpresa', share: .12, text: $ => `Le duele una muela. El barbero cobra ${$} y jura que esta vez lavó la pinza.`, bill: true, wait: 'muela2' },
  { id: 'gotera', mood: 'serio', share: .08, text: $ => `Hay una gotera en el salón del trono. Hoy se arregla con ${$}.`, bill: true, wait: 'techo' },
  { id: 'boda', mood: 'risa', share: .1, text: $ => `Se casa un primo que no ve desde la peste. Entre regalo y capa, ${$}.`, bill: true, skip: 'No voy' },
  { id: 'premio', mood: 'aplauso', share: .5, text: $ => `Llegó un aguinaldo de ${$}. Antes de que lo huelan los taberneros, decida.`, gain: true },
  { id: 'changa', mood: 'burla', share: .15, text: $ => `Un vecino le paga ${$} por un trabajo de fin de semana.`, gain: true, skip: 'Prefiero descansar' },
  { id: 'aumento', mood: 'sorpresa', share: .05, text: $ => `Le suben la paga: ${$} más por mes, de acá en adelante. Yo sigo cobrando en insultos.`, gain: true, forever: true },
  { id: 'feria', mood: 'carcajada', share: .1, text: $ => `Llegó la feria con descuentos. Todo cuesta la mitad y usted no necesita nada. Son ${$}.`, treat: true },
  { id: 'juglar', mood: 'risa', share: .08, text: $ => `Los amigos arman un banquete: ${$}. El laúd es malo, pero la compañía vale.`, treat: true },
  { id: 'corte', mood: 'alarma', share: .4, text: $ => `Este mes el reino paga tarde: le entran ${$} menos.`, loss: true },
];
const LATER = {
  muela2: { id: 'muela2', mood: 'llanto', share: .3, text: $ => `La muela que dejó para después ahora son tres. ${$}. El barbero le manda saludos.`, bill: true },
  techo: { id: 'techo', mood: 'llanto', share: .28, text: $ => `La gotera se volvió derrumbe. Son ${$}, y el trono está mojado.`, bill: true },
};
const CALM = { id: 'calma', mood: 'aburrido', share: .1, text: $ => `Un mes tranquilo. Qué espanto. Tiene ${$} para mover, si quiere.`, calm: true };
export const newGame = (b, seed, plan = []) => ({ seed, i: 0, plan, moves: [...plan], deck: shuffle([...CARDS, CALM, CALM], seed), due: {}, log: [] });
const scale = b => b.inc > 0 ? b.inc : b.cats.reduce((t, c) => t + c.v, 0);
export function card(b, g) {
  const at = g.i + 1, c = g.due[at] ? LATER[g.due[at]] : g.deck[g.i % g.deck.length], n = nice(scale(b) * c.share), now = run(b, g.moves, at), p = b.projects.find(p => !(now.reached[p.id] < at)), want = b.cats.filter(c => c.nature === 'want').find(x => limit(b, 'cat:' + x.id, g.moves, at) >= n * .5);
  const sv = p ? (run(b, g.moves, Math.max(1, g.i)).saved[p.id]) : 0, o = [], mv = (from, to, amount, extra = {}) => ({ from, to, amount, at, ...extra }), add = (t, moves, more = {}) => o.push({ t, moves, ...more }), P = p && 'proj:' + p.id;
  if (c.bill) { add('Pagarlo con las arcas', [mv('arcas', 'fuera', n)]); if (p && sv >= n) add(`Sacarlo de «${p.name}»`, [mv(P, 'fuera', n)]); if (want) { const k = Math.min(n, limit(b, 'cat:' + want.id, g.moves, at)); add(`Achicar ${want.name.toLowerCase()} este mes`, [mv('cat:' + want.id, 'fuera', k), ...(n - k > .5 ? [mv('arcas', 'fuera', round(n - k))] : [])]); } if (c.wait) add('Dejarlo para después', [], { wait: c.wait }); if (c.skip) add(c.skip, []); }
  if (c.gain) { const f = to => [c.forever ? { from: 'extra', to, amount: n } : mv('extra', to, n)]; add('A las arcas', f('arcas')); if (p) add(`A «${p.name}»`, f(P)); add('A disfrutarlo', f(b.cats.find(x => x.nature === 'want') ? 'cat:' + b.cats.find(x => x.nature === 'want').id : 'fuera')); if (c.skip) add(c.skip, []); }
  if (c.treat) { const w = b.cats.find(x => x.nature === 'want'); add('Vamos', [mv('arcas', w ? 'cat:' + w.id : 'fuera', n)]); add('Ir y gastar la mitad', [mv('arcas', w ? 'cat:' + w.id : 'fuera', nice(n / 2))]); add('Esta vez no', []); }
  if (c.loss) { add('Aguantar con las arcas', [mv('ingreso', 'fuera', n)]); if (p && limit(b, P, g.moves, at) > .5) add(`No poner en «${p.name}» este mes`, [mv('ingreso', 'fuera', n), mv(P, 'arcas', limit(b, P, g.moves, at))]); if (want) add(`Achicar ${want.name.toLowerCase()} este mes`, [mv('ingreso', 'fuera', n), mv('cat:' + want.id, 'arcas', Math.min(n, limit(b, 'cat:' + want.id, g.moves, at)))]); }
  if (c.calm) { add('Dejarlo en las arcas', []); if (p) add(`Ponerlo en «${p.name}»`, [mv('arcas', P, n)]); if (want) add(`Pasar parte de ${want.name.toLowerCase()} a las arcas`, [mv('cat:' + want.id, 'arcas', Math.min(n, limit(b, 'cat:' + want.id, g.moves, at)))]); }
  // Siempre hay algo que decidir, aunque no quede de dónde achicar.
  if (o.length < 2) c.loss ? add('Salir a buscar changas', [mv('ingreso', 'fuera', n), mv('extra', 'arcas', nice(n / 2))]) : add('Pedir fiado: tres pagos, con recargo', [0, 1, 2].map(k => ({ from: 'arcas', to: 'fuera', amount: round(n * 1.15 / 3), at: Math.min(at + k, HORIZON) })));
  // «ingreso → fuera» descuenta una sola vez: el oro no entra y tampoco se gasta.
  for (const x of o) x.moves = x.moves.map(m => m.from === 'ingreso' ? { ...m, to: 'nada' } : m);
  return { id: c.id, mood: c.mood, amount: n, text: c.text, options: o };
}
export function choose(b, g, k) {
  const c = card(b, g), o = c.options[k]; if (!o || g.i >= HORIZON) return null;
  const before = run(b, g.moves, g.i + 1).steps.at(-1); g.moves.push(...o.moves); g.i++; if (o.wait && g.i + 2 <= HORIZON) g.due[g.i + 2] = o.wait;
  const after = run(b, g.moves, g.i).steps.at(-1); g.log.push({ i: g.i, t: o.t, coffers: after.coffers, stones: after.stones }); return { before, after };
}
// Puntaje: 40 por el colchón (tres meses de lo esencial), 40 por los proyectos y 20 por no caer en rojo ni perder piedras.
export function result(b, g) {
  const r = run(b, g.moves), w = run(b, []), ess = r.need, cushion = ess > 0 ? Math.max(0, r.end) / ess / RULES.cushionMonths : r.end > 0 ? 1 : 0, pr = b.projects.length ? b.projects.reduce((t, p) => t + Math.min(1, r.saved[p.id] / p.target), 0) / b.projects.length : Math.min(1, cushion), bad = (r.red + r.party) / 2 / HORIZON;
  return { score: Math.round(40 * Math.min(1, cushion) + 40 * pr + 20 * Math.max(0, 1 - bad * 2)), run: r, was: w, diff: round(r.end - w.end), done: Object.keys(r.reached).length };
}
