// La voz del bufón: elige qué decir según los números reales. Trata al rey de «usted» y nunca se burla de lo esencial.
import { money, monthsText, diffDays, RULES, yearly } from './engine.js';

const pct = x => Math.round(x * 100) + ' %';
const pick = (xs, seed) => xs[Math.abs(seed) % xs.length];

export const VERDICTS = {
  logrado: 'Conquistado', cumple: 'Llega a tiempo', puede: 'Puede, pero no aporta lo suficiente',
  'no-llega': 'A este paso no llega', vencido: 'Se pasó la fecha', 'sin-datos': 'Faltan datos para juzgar',
};

export function verdictText(st, p, f) {
  const c = st.king.currency, $ = x => money(Math.round(x), c), name = id => st.cats.find(k => k.id === id)?.name.toLowerCase() || 'otros';
  switch (f.verdict) {
    case 'logrado': return 'Juntó todo el oro. Me quedé sin chiste, y eso no me lo perdono.';
    case 'vencido': return `La fecha pasó y faltan ${$(f.remaining)}. Ponga una fecha nueva; la anterior era literatura.`;
    case 'sin-datos': return 'Todavía no conozco sus costumbres. Anote ingresos y gastos una semana y le digo la verdad.';
    case 'cumple': return `Necesita ${$(f.need)} por mes y viene poniendo ${$(f.pace)}. Llega. No haga nada heroico, sólo repítalo.`;
    case 'puede': return `Le sobran ${$(f.free)} por mes y alcanza con ${$(f.need)}. ${f.pace > 0 ? `Pero aporta ${$(f.pace)}: así tarda ${monthsText(f.etaPace)}.` : 'Pero no aporta nada: el oro no camina solo hasta el proyecto.'}`;
    default: {
      const cut = f.cuts.length ? ` Para llegar: ${f.cuts.map(x => `${$(x.cut)} menos en ${name(x.cat)}`).join(', ')}.` : '';
      const gap = f.gap ? ` ${cut ? 'Y aun así' : 'Le'} faltan ${$(f.gap)} por mes: corra la fecha, achique la meta o busque otro ingreso.` : '';
      return `Necesita ${$(f.need)} por mes y ${f.free > 0 ? `le quedan ${$(f.free)}` : 'no le queda nada libre'}.${cut}${gap}`;
    }
  }
}

// Devuelve lo que tiene para decir, de lo más urgente a lo más liviano.
export const GLAD = /^(ahorro|racha|semana|listo|gustosok|metaok)$/; // dichos que no son un reclamo
export function speeches(st, a) {
  const c = st.king.currency, $ = x => money(Math.round(x), c), out = [];
  const { m, habit: h, health: hp, now } = a, seed = diffDays('2024-01-01', now);
  const fem = st.king.style === 'reina';
  const say = (id, mood, text, action) => out.push({ id, mood, action, text: fem ? text.replace('mi rey', 'mi reina').replace('otro rey', 'otra reina').replace('Un rey', 'Una reina').replace('un señor', 'una señora') : text });
  const ofIncome = m.inc > 0 ? m.want / m.inc : 0;

  // Día de cobro: es lo primero que quiere saber, sobre todo si el importe cambia.
  const pay = a.pending.find(r => r.type === 'in');
  if (pay) {
    const n = `«${pay.name || st.cats.find(k => k.id === pay.cat)?.name}»`, late = diffDays(pay.due, now);
    say('cobro', 'sorpresa', pay.vary ? `${late ? 'Ya pasó el día' : 'Hoy es día'} de cobro de ${n}. ¿Cuánto fue esta vez? Dígame la verdad, que el cofre pesa y yo sé contar.` : `${late ? 'Ya tendría que haber cobrado' : 'Hoy cobra'} ${n}. ¿Entró o me pongo a cantar triste?`, `cobro:${pay.id}/${pay.ym}`);
  }
  if (!st.tx.length) {
    say('hola', 'burla', 'Majestad, el mapa está vacío y su contabilidad también. Empiece por contarme cuánto oro entra al reino.', 'add-in');
    return out;
  }
  if (!h.loggedToday) {
    if (h.away >= 4) say('ausente', h.away >= 10 ? 'llanto' : 'alarma', pick([
      `${h.away} días sin anotar. Mandé buscar su cuerpo al foso, pero sólo encontraron tickets.`,
      `${h.away} días de silencio. O no gastó nada, o prefiere no saberlo. Conozco a mi rey.`,
      `Volvió. Ya había cuervos en la torre y uno se estaba probando la corona.`], seed), 'add-out');
    else say('hoy', h.away >= 2 ? 'aburrido' : 'burla', pick([
      '¿Compró algo hoy? Esa cara de inocente ya se la vi al que robó las gallinas.',
      'Hoy no anotó nada. ¿Ayunó, o le está escondiendo cuentas a su propio bufón?',
      'El libro de hoy está en blanco. Muy linda página, muy poco creíble.',
      'Un día sin gastos existe, Majestad, como el unicornio. Si fue hoy, dígamelo y pongo la piedra igual.',
      '«Lo anoto después», dijo el rey anterior. Ahora es un cuadro.'], seed), 'nospend');
  }
  if (a.hardship) {
    say('aprieto', 'serio', `Hoy no hay chiste. Lo esencial y las deudas se llevan ${pct((m.need + m.debt) / m.inc)} de lo que entra. Eso no se arregla con menos fiestas: mire primero vivienda, cuotas e ingresos.`, 'consejo');
  }
  const cur = a.stones.byMonth.find(b => b.ym === now.slice(0, 7));
  if (cur && !a.hardship) say('salon', cur.share > .45 ? 'carcajada' : 'risa', pick([
    `El salón de fiestas ya se comió ${pct(cur.share)} del ingreso del mes y ${cur.n} ${cur.n === 1 ? 'piedra' : 'piedras'} de su torre. Con lo que cuesta cada paso, más le vale bailar bien.`,
    `Gustos: ${pct(cur.share)} del ingreso. La torre pierde ${cur.n} ${cur.n === 1 ? 'piedra' : 'piedras'}. Si el enemigo ataca, lo recibimos con música.`,
    `Prometió moderación y destinó ${pct(cur.share)} del ingreso a gustos. Yo hago reír por oficio; usted, por vocación.`], seed), 'place:salon');
  // ¿Por dónde se va el oro? El gusto que más pesa, con nombre y apellido.
  const leak = Object.entries(m.byCat).filter(([k]) => st.cats.find(x => x.id === k)?.nature === 'want').sort((x, y) => y[1] - x[1])[0];
  if (leak && m.inc > 0 && leak[1] / m.inc > .1 && !a.hardship && !(m.provisional && m.hist < 7)) {
    const n = st.cats.find(x => x.id === leak[0]).name, v = $(leak[1]), y = $(leak[1] * 12);
    say('fuga', 'sorpresa', pick([
      `Encontré el agujero de las arcas y tiene nombre: «${n}». ${v} por mes, ${y} al año. Los ratones, avergonzados, renunciaron.`,
      `«${n}»: ${pct(leak[1] / m.inc)} de lo que entra. No es un gasto, es un heredero.`,
      `¿Sabe qué hay al final del año de «${n}»? ${y} menos y una anécdota que nadie recuerda bien.`], seed), 'libro');
  }
  if (a.reserves < 0) say('rojo', 'llanto', `Las arcas marcan ${$(a.reserves)}. O falta anotar un ingreso, o estamos gastando oro que todavía no existe.`, 'arcas');
  else if (m.inc > 0 && !m.provisional && m.out > m.inc && !a.hardship) say('deficit', 'enojo', `Entran ${$(m.inc)} y salen ${$(m.out)} por mes. Con esa resta hasta yo, que cobro en cebollas, me preocupo.`, 'consejo');

  for (const p of st.projects) {
    const f = a.projects[p.id]; if (p.done) continue;
    if (f.verdict === 'no-llega' && !a.hardship) say('p-' + p.id, 'burla', `«${p.name}»: ${verdictText(st, p, f)}`, 'proyectos');
    if (f.verdict === 'puede') say('p-' + p.id, 'aburrido', `«${p.name}»: ${verdictText(st, p, f)}`, 'proyectos');
    if (f.verdict === 'cumple') say('p-' + p.id, 'aplauso', `«${p.name}» va por ${pct(f.pct)}. ${verdictText(st, p, f)}`, 'proyectos');
    if (f.verdict === 'logrado') say('p-' + p.id, 'carcajada', `«${p.name}» está pagado. Que toquen trompetas; las de siempre, que son gratis.`, 'proyectos');
  }
  if (!st.projects.length) say('sinproyecto', 'burla', 'Un rey sin proyecto es un señor con sombrero caro. ¿Qué quiere construir?', 'new-project');

  if (h.streak >= 7 && h.streak % 7 === 0 && h.loggedToday) say('semana', 'aplauso', `${h.streak} días seguidos anotando. Tres piedras de regalo. No se lo cuente a nadie: tengo una reputación.`);
  if (h.loggedToday && h.streak < 7) say('racha', 'aplauso', `Racha de ${h.streak} ${h.streak === 1 ? 'día' : 'días'}. ${h.next ? `En ${h.next.days - h.total} más se abre ${h.next.name}.` : ''}`);
  if (hp.saveRate !== null && hp.saveRate >= RULES.save && !m.provisional) say('ahorro', 'llanto', `Le queda libre ${pct(hp.saveRate)} del ingreso. Supera el 20 % que piden los libros. Voy a tener que buscarme otro rey.`, 'consejo');
  if (hp.essential > 0 && hp.cushion / hp.essential < 1 && !m.provisional) say('colchon', 'alarma', `Si mañana no entra oro, aguanta ${Math.max(0, Math.round(hp.cushion / hp.essential * 30))} días. Un fondo de emergencia de tres meses serían ${$(hp.essential * 3)}.`, 'consejo');
  if (m.irregular) say('irregular', 'serio', `Sus ingresos suben y bajan, así que planifico con los meses flojos: ${$(m.inc)}. Los buenos no son costumbre, son visita.`, 'consejo');
  if (ofIncome > 0 && ofIncome <= RULES.want && !cur) say('gustosok', 'aplauso', `Gustos en ${pct(ofIncome)} del ingreso. Se divierte sin hipotecar el foso. Sospechoso, pero correcto.`);
  const y = yearly(st, now, undefined, m);
  if (y.verdict === 'no-llega') say('meta', 'alarma', `La meta del año pide ${$(y.goal)} y a este paso cierra en ${$(y.end)}. Faltan ${$(y.goal - y.end)}, y diciembre no hace milagros: hace regalos.`, 'anual');
  if (y.verdict === 'llega') say('metaok', 'sorpresa', `A este paso el año cierra en ${$(y.end)} y la meta era ${$(y.goal)}. Llega. Estoy preocupado por mi oficio.`, 'anual');
  if (m.inc > 0 && m.out > 0) say('ensayo', 'burla', 'Tengo un tablero con doce meses y sus propios números. Juéguelo: ahí fundirse sale gratis.', 'sim');
  if (h.loggedToday) say('listo', 'aplauso', pick([
    'Hoy ya anotó. Puede retirarse a no hacer nada, que es lo que mejor le sale.',
    'Cuentas al día. Disfrute: la honestidad con uno mismo dura hasta la próxima vidriera.',
    'Todo anotado. La torre lo agradece; el tabernero, no tanto.'], seed));
  return out;
}

// La cara del rey o la reina: sale de las cuentas, y siempre se puede explicar en una línea.
export const RULER_FACES = ['sereno', 'contento', 'risa', 'orgullo', 'preocupado', 'triste', 'llanto', 'enojo', 'asombro', 'cansado'];
export const JESTER_FACES = ['burla', 'risa', 'carcajada', 'alarma', 'sorpresa', 'aplauso', 'serio', 'aburrido', 'enojo', 'llanto'];
export function rulerFace(st, a) {
  const { m, habit: h, health: hp, now } = a, f = (face, why) => ({ face, why });
  if (!st.tx.length) return f('sereno', 'Espera la primera anotación.');
  if (a.reserves < 0) return f('llanto', 'Las arcas están en rojo.');
  if (a.hardship) return f('triste', 'Lo esencial y las deudas se llevan casi todo.');
  if (h.away >= 4) return f('cansado', `Lleva ${h.away} días esperando noticias.`);
  if (st.projects.some(p => !p.done && a.projects[p.id]?.verdict === 'logrado')) return f('risa', 'Hay un proyecto pagado.');
  if (m.inc > 0 && !m.provisional && m.out > m.inc) return f('preocupado', 'Sale más oro del que entra.');
  if (a.stones.byMonth.some(b => b.ym === now.slice(0, 7))) return f('enojo', 'El salón de fiestas se está llevando piedras.');
  if (h.loggedToday && h.streak >= 7) return f('orgullo', `${h.streak} días seguidos anotando.`);
  if (hp.score >= 70) return f('contento', 'El reino prospera.');
  if (hp.score < 40) return f('preocupado', 'La salud del reino está baja.');
  return h.loggedToday ? f('contento', 'Hoy ya anotó.') : f('sereno', 'El reino resiste.');
}
// Reacción del momento, apenas se anota algo. Devuelve null si no hay nada que gesticular.
export function reaction(st, a, x) {
  if (x.kind === 'stone' || x.kind === 'nospend') return { ruler: 'orgullo', jester: 'aplauso' };
  if (x.kind === 'give') return a.projects[x.pid]?.verdict === 'logrado' ? { ruler: 'risa', jester: 'carcajada' } : x.amount > 0 ? { ruler: 'contento', jester: 'aplauso' } : { ruler: 'preocupado', jester: 'burla' };
  if (x.type === 'in') return { ruler: 'risa', jester: 'sorpresa' };
  const nature = st.cats.find(c => c.id === x.cat)?.nature, big = a.m.inc > 0 && x.amount / a.m.inc >= .25;
  if (a.hardship || a.reserves < 0) return { ruler: 'triste', jester: 'serio' };
  if (nature === 'want') return big ? { ruler: 'asombro', jester: 'carcajada' } : { ruler: 'enojo', jester: 'risa' };
  return big ? { ruler: 'asombro', jester: 'alarma' } : null;
}

// Frases para los avisos: el teléfono elige una sin pedirle nada al servidor.
export function noticeLines(st, a) {
  const h = a.habit, near = h.next ? h.next.days - h.total : 0;
  const p = st.projects.find(p => ['no-llega', 'puede'].includes(a.projects[p.id]?.verdict));
  return {
    pending: [
      'No anotó nada hoy, Majestad. ¿Compró algo o me está mintiendo por omisión?',
      'El libro sigue en blanco. Un minuto y le pongo una piedra a la torre.',
      '¿Hubo fiesta? ¿Hubo antojo? Cuénteselo a su bufón antes de olvidarlo a propósito.',
      h.streak > 1 ? `Lleva ${h.streak} días de racha. Sería una pena que alguien se durmiera.` : 'Hoy es buen día para empezar una racha. Ayer también lo era.',
      ...(near > 0 && near <= 3 ? [`Faltan ${near} ${near === 1 ? 'día' : 'días'} para abrir ${h.next.name}. No me deje con medio mapa en la mano.`] : []),
      ...(p ? [`«${p.name}» preguntó por usted. Le dije que andaba de compras.`] : []),
    ],
    done: [
      'Hoy ya anotó. Vengo sólo a decirle que lo noté, y que no se acostumbre.',
      'Cuentas al día. Si gastó algo después, todavía hay tinta.',
    ],
  };
}
