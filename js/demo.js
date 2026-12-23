// Dos reinos de ejemplo para ver la evolución sin esperar meses.
import { newState, CATALOG, addDays, addMonths, monthOf } from './engine.js';

export function demoState(kind, now) {
  const good = kind === 'prospero', len = good ? 128 : 74, start = addDays(now, -len), st = newState(start);
  let r = good ? 7 : 23; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const amt = (a, b) => Math.round((a + rnd() * (b - a)) / 10) * 10;
  let n = 0; const id = () => 'd' + n++;
  st.demo = kind; st.ready = true; st.opening = good ? 60000 : 46000;
  st.king = { name: good ? 'Leonor' : 'Baltasar', style: good ? 'reina' : 'rey', currency: 'UYU' };
  st.cats = structuredClone([...CATALOG.in.slice(0, 4), ...CATALOG.out]);
  st.recurring = [
    { id: 'r1', type: 'in', cat: 'salario', name: 'Sueldo', amount: 62000, day: 5, createdAt: start },
    { id: 'r2', type: 'out', cat: 'vivienda', sub: 'vivienda-1', name: 'Alquiler', amount: 17500, day: 8, createdAt: start },
  ];
  const tx = (date, type, cat, amount, note = '', rid, sub) => st.tx.push({ id: id(), date, type, cat, amount, note, ...(sub && { sub: `${cat}-${sub}` }), ...(rid && { rid }) });
  for (let i = 0; i <= len; i++) {
    const d = addDays(start, i), day = +d.slice(8), wd = new Date(d + 'T12:00').getDay();
    const logs = good ? !(i === 19 || i === 61) : (i % 9 < 6 && i < len - 1);
    if (day === 5) tx(d, 'in', 'salario', 62000, 'Sueldo', 'r1');
    if (day === 8) tx(d, 'out', 'vivienda', 17500, 'Alquiler', 'r2', 1);
    if (day === 18) tx(d, 'in', good ? 'alquileres' : 'cripto', good ? 9000 : amt(500, 6000));
    if (day === 12) tx(d, 'out', 'deudas', good ? 2200 : 6800, 'Cuota', '', 1);
    if (!logs) continue;
    st.days[d] = 1;
    if (i % 3 === 0) tx(d, 'out', 'hogar', amt(700, 1500), '', '', 1 + i % 4);
    if (i % 8 === 1) tx(d, 'out', 'transporte', amt(150, 420), '', '', 1 + i % 16 % 2);
    if (i % 8 === 5) tx(d, 'out', 'auto', amt(150, 420), '', '', 1);
    if (day === 14) tx(d, 'out', 'auto', 900, '', '', 2);
    if (day === 15) tx(d, 'out', 'vivienda', amt(1100, 1500), '', '', 2);
    if (day === 16) tx(d, 'out', 'vivienda', 990, '', '', 5);
    if (day === 20) tx(d, 'out', 'salud', amt(600, 1400), '', '', 2);
    if (wd === 6 || (!good && (wd === 5 || wd === 4))) tx(d, 'out', 'salidas', good ? amt(500, 950) : amt(1300, 2600), 'Cena', '', wd === 6 ? 1 : 2);
    if (wd === 5 || (!good && wd === 6)) tx(d, 'out', 'fiestas', good ? amt(250, 600) : amt(1900, 3900), '', '', 1);
    if (i % 23 === 11) tx(d, 'out', 'ropa', good ? amt(800, 1600) : amt(1800, 4200), '', '', 1);
  }
  const proj = (name, k, target, due, moves) => st.projects.push({ id: id(), name, kind: k, target, due, createdAt: start, moves: moves.map(([date, amount]) => ({ id: id(), date, amount })) });
  const months = []; for (let d = addMonths(start, 0); d <= now; d = addMonths(d, 1)) months.push(d);
  if (good) {
    proj('Auto usado', 'auto', 130000, addMonths(now, 5), months.map(d => [d, 14000]));
    proj('Entrada de la casa', 'vivienda', 600000, addMonths(now, 60), months.map(d => [d, 6000]));
    proj('Viaje a la costa', 'viaje', 24000, addMonths(now, 2), months.slice(1).map(d => [d, 5000]));
  } else {
    proj('Auto usado', 'auto', 240000, addMonths(now, 10), [[addDays(start, 6), 9000], [addDays(start, 40), 3000]]);
    proj('Fondo de emergencia', 'fondo', 90000, addMonths(now, 12), [[addDays(start, 12), 4000]]);
  }
  st.goals = { [now.slice(0, 4)]: good ? 90000 : 60000 };
  st.seen = { regions: 99, stones: 9999 };
  return st;
}
