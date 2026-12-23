// El peñón: el reino de frente, en terrazas sobre el mar. Cámara, clima, hora del día y piezas que se tocan. Todo en un canvas.
// Va montado sobre un mapa de pergamino viejo, quemado y roto, apoyado en una tela de rombos. Sin aldeanos. Hacia abajo, el mapa sigue apareciendo con el hábito.
import { REGIONS, PLACES, placeName, shortMoney } from './engine.js';
import { projectImg } from './art.js';

const RH = 320, BASE = 1401, MID = 700, WX = -62, WW = 924, EDGE = 170, TAU = Math.PI * 2;
const F = {"proyecto": [108.0, 121.0, 170.0, 21.5], "botica": [100.0, 116.5, 151.5, 21.5], "castillo": [177.5, 240.0, 380.0, 25.5], "cofre": [80.0, 89.0, 85.5, 20.0], "establo": [86.0, 103.5, 98.5, 21.5], "mercado": [100.0, 114.5, 72.5, 18.5], "molino": [93.5, 119.0, 167.5, 21.5], "monasterio": [124.5, 123.0, 154.0, 21.5], "prestamista": [100.0, 121.5, 129.5, 21.5], "salon": [125.0, 124.5, 146.0, 25.0]}; // encuadre de cada pieza: izquierda, derecha, arriba, abajo (lo calcula art/acabado.py)
const SPOT = { molino: [211, 647], salon: [579, 647], mercado: [175, 854], monasterio: [625, 854], botica: [145, 1056], prestamista: [400, 1056], establo: [651, 1056] };
const PLOT = [[149, 1270], [400, 1272], [651, 1270]], CASTLE = [400, 440], CHEST = [400, 859];
const SMOKE = { botica: [1, -155], salon: [-8, -149], prestamista: [1, -133] };
const FIRE = [93, -4];
const LIGHTS = {"castillo": [[-21, -128], [-21, -80], [17, -127], [17, -80], [-125, -64], [123, -64], [52, -83], [51, -37], [-50, -82], [26, -32], [53, -130], [-51, -130]], "salon": [[45, -16], [61, -33], [-1, -16], [-101, -44], [-59, -29], [-20, -27], [44, -60], [23, -16], [-30, 0], [-71, -9]], "monasterio": [[35, -50], [-27, -19], [-45, -29]], "molino": [[-5, -61]], "botica": [[27, -50]], "prestamista": [[14, -17], [61, -35]], "fondo": [[644, 1649], [320, 796], [480, 796], [444, 2334], [660, 1762], [165, 1888], [524, 1828], [338, 2382], [255, 2496], [524, 2447], [402, 2451], [369, 2494], [226, 435], [564, 1797], [748, 1213], [83, 811], [559, 2847], [255, 414], [53, 1188], [723, 788], [756, 988], [54, 1005], [531, 2835], [458, 2380], [112, 789], [726, 1008]]};
const cache = {};
const PACKS = [0, 7, 14, 21, 28, 35, 48, 76, 104, 132, 160, 184, 212, 238, 264], packs = {}; // etapas del castillo, de a siete por archivo
const pack = async (i, n) => { const j = packs[n] ||= fetch(`img/castillo-${n}.json`).then(r => r.json()); try { i.src = (await j)[i.stage]; } catch { packs[n] = null; } };
const img = n => cache[n] ||= n.startsWith('castillo') ? (i => { i.stage = n.slice(8); pack(i, PACKS.findLastIndex(k => k <= i.stage)); return i; })(new Image()) : Object.assign(new Image(), { decoding: 'async', src: `img/${n}.webp` });
const ok = i => i.complete && i.naturalWidth > 0;
export const castleStage = n => n >= 274 ? 274 : n <= 40 ? Math.max(0, n) : Math.max(...[183, 238].filter(k => k <= n), n - n % 4);
const chestLevel = a => { const e = a.health.essential, m = e > 0 ? a.reserves / e : a.reserves > 0 ? 1 : 0; return a.reserves <= 0 ? 0 : m < .5 ? 1 : m < 1.5 ? 2 : m < 3 ? 3 : 4; };
const ease = t => 1 - (1 - t) ** 3, rnd = (a, b) => a + Math.random() * (b - a);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function partyLevel(a) {
  const inc = Math.max(a.month.inc, a.m.inc), r = inc > 0 ? a.month.want / inc : a.month.want > 0 ? .2 : 0;
  return r <= .05 ? 0 : r <= .2 ? 1 : r <= .3 ? 2 : 3;
}

export class World {
  constructor(canvas, onTap) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.onTap = onTap; this.cam = { x: 400, y: 700, z: 0 }; this.v = { x: 0, y: 0 }; this.fx = []; this.smoke = []; this.bounce = {}; this.t = 0; this.pad = { top: 0, bottom: 0 }; this.active = true;
    this.gulls = [0, 1, 2, 3, 4].map(i => ({ x: i * 210 - 60, y: 210 + (i * 137) % 420, v: 15 + (i % 3) * 6, p: i * 1.7 })); 
    new ResizeObserver(() => this.resize()).observe(canvas); this.bind(); this.last = performance.now(); requestAnimationFrame(t => this.loop(t));
  }
  resize() {
    const r = this.c.getBoundingClientRect(); if (!r.width) return;
    this.dpr = Math.min(devicePixelRatio || 1, this.maxDpr || 3); this.w = r.width; this.h = r.height; this.c.width = r.width * this.dpr; this.c.height = r.height * this.dpr;
    const min = Math.min(this.w / WW, Math.max(this.h / 1640, .46)), k = this.cam.z / (this.minZ || min) || 1; this.minZ = min; this.cam.z = min * Math.max(1, k); this.clamp();
    if (!this.placed) { this.placed = true; this.home(false); }
  }
  home(anim = true) { this.look(400, 78 + (this.h / 2 - this.pad.top) / this.minZ, anim, 1); } // la cima del peñón, justo debajo de la barra
  mid(z, y) { return y + (this.pad.bottom - this.pad.top) / 2 / z; }
  look(x, y, anim = true, k) { const z = k ? this.minZ * k : this.cam.z; if (!anim || calm()) { this.pan = null; Object.assign(this.cam, { x, y, z }); this.clamp(); } else this.pan = { from: { ...this.cam }, to: { x, y, z }, t: 0 }; this.v.x = this.v.y = 0; }
  clamp() {
    const c = this.cam; c.z = Math.min(Math.max(c.z, this.minZ), this.minZ * 2.4); const hw = this.w / 2 / c.z; c.x = hw >= WW / 2 ? 400 : Math.min(Math.max(c.x, WX + hw), WX + WW - hw);
    const lo = -8 + (this.h / 2 - this.pad.top) / c.z, hi = this.endY() + EDGE - 6 - (this.h / 2 - this.pad.bottom) / c.z; c.y = lo > hi ? (lo + hi) / 2 : Math.min(Math.max(c.y, lo), hi);
  }
  endY() { return BASE + (this.reveal ?? 0) * RH; } // hasta dónde se ve el mar
  bind() {
    const P = new Map(); let start, pinch; const c = this.c;
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.offsetX, e.offsetY]); this.pan = null; this.v.x = this.v.y = 0; start = P.size === 1 ? { x: e.offsetX, y: e.offsetY, t: performance.now(), moved: false } : null; if (P.size === 2) { const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: this.cam.z }; } });
    c.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId); if (!p) { c.style.cursor = this.at(e.offsetX, e.offsetY) ? 'pointer' : 'grab'; return; }
      const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; P.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (P.size === 2 && pinch) { const [a, b] = [...P.values()]; this.cam.z = pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d; }
      if (start && Math.hypot(e.offsetX - start.x, e.offsetY - start.y) > 9 && !start.moved) { start.moved = true; this.onMove?.(); }
      if (!start || start.moved) { const k = 1 / this.cam.z / P.size; this.cam.x -= dx * k; this.cam.y -= dy * k; this.v = { x: -dx * k, y: -dy * k }; }
      this.clamp();
    });
    const up = e => { P.delete(e.pointerId); if (e.type === 'pointerup' && start && !start.moved && performance.now() - start.t < 600) { const h = this.at(e.offsetX, e.offsetY); if (h) this.onTap(h); } if (!P.size) pinch = null; start = null; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); this.pan = null; if (e.ctrlKey) this.cam.z *= Math.exp(-e.deltaY / 200); else { this.cam.y += e.deltaY / this.cam.z; this.cam.x += e.deltaX / this.cam.z; } this.clamp(); }, { passive: false });
  }
  zoom(k) { this.pan = { from: { ...this.cam }, to: { ...this.cam, z: Math.min(Math.max(this.cam.z * k, this.minZ), this.minZ * 2.4) }, t: 0 }; }
  toWorld(x, y) { return [(x - this.w / 2) / this.cam.z + this.cam.x, (y - this.h / 2) / this.cam.z + this.cam.y]; }
  toScreen(x, y) { return [(x - this.cam.x) * this.cam.z + this.w / 2, (y - this.cam.y) * this.cam.z + this.h / 2]; }
  at(x, y) {
    if (!this.a) return null; const [wx, wy] = this.toWorld(x, y);
    if (wy > this.endY() + 20) return wy < this.endY() + EDGE && Math.abs(wx - 400) < WW / 2 ? 'borde' : null;
    for (const s of [...this.items].reverse()) { const [l, r, u, d] = s.f; if (wx > s.x - l * .9 && wx < s.x + r * .9 && wy > s.y - u * (s.hit || .92) && wy < s.y + s.dy + 80) return s.act; }
    return null;
  }
  set(st, a, shown) {
    this.st = st; this.a = a; const cur = st.king.currency, $ = n => shortMoney(n, cur), I = []; this.shown = shown.stones; if (this.reveal === undefined || shown.instant) this.reveal = shown.regions; this.revealTo = shown.regions; this.waiting = shown.waiting; this.party = partyLevel(a); this.alert = shown.alert;
    I.push({ id: 'castillo', im: 'castillo' + castleStage(this.shown), f: F.castillo, x: CASTLE[0], y: CASTLE[1], act: 'tower', tag: ['Castillo', `${a.stones.n} ${a.stones.n === 1 ? 'piedra' : 'piedras'}`], dy: 12, hit: Math.min(.95, .35 + this.shown / 200) });
    for (const [k, [x, y]] of Object.entries(SPOT)) { const v = a.month.byPlace[k] || 0; I.push({ id: k, im: k === 'salon' ? 'salon' + this.party : k, f: F[k], x, y, act: 'place:' + k, tag: [placeName(st, k), v ? $(v) : '', PLACES[k]], dy: 14, hot: k === 'salon' && this.party === 3 }); }
    I.push({ id: 'cofre', im: 'cofre' + chestLevel(a), f: F.cofre, x: CHEST[0], y: CHEST[1], act: 'arcas', tag: ['Disponible', $(a.reserves), 'Arcas'], dy: 16, hot: a.reserves < 0, gold: true });
    const ps = [...st.projects].sort((p, q) => (!!p.done - !!q.done) || (p.due < q.due ? -1 : 1)).slice(0, 3);
    PLOT.forEach(([x, y], i) => { const p = ps[i]; if (p) { const f = a.projects[p.id]; I.push({ id: 'p' + i, im: projectImg(p.kind, f.pct).slice(4, -5), f: F.proyecto, x, y, act: 'project:' + p.id, tag: [p.name.length > 17 ? p.name.slice(0, 16).trimEnd() + '…' : p.name, Math.floor(f.pct * 100) + ' %'], dy: 18 }); } else if (i === ps.length) I.push({ id: 'p' + i, im: 'otro0', f: F.proyecto, x, y, act: 'new-project', tag: [i ? 'Nuevo proyecto' : 'Primer proyecto', ''], dy: 18, plus: true }); });
    this.items = I.sort((p, q) => p.y - q.y); if (this.w) this.clamp();
  }
  loop(now) {
    requestAnimationFrame(t => this.loop(t)); const dt = Math.min(.05, (now - this.last) / 1000);
    if (!this.active || document.hidden || !this.w || !this.a) { this.last = now; return; }
    if (now - this.last < 21) return; this.slow = (this.slow || 0) * .95 + (now - this.last) * .05; this.last = now; if (this.slow > 58 && this.t > 4 && this.dpr > 1.5) { this.maxDpr = this.dpr - .5; this.slow = 30; this.resize(); } this.t += dt; const c = this.cam, still = calm();
    if (this.pan) { const p = this.pan; p.t = Math.min(1, p.t + dt / .9); const k = p.t < .5 ? 4 * p.t ** 3 : 1 - (-2 * p.t + 2) ** 3 / 2; for (const q of ['x', 'y', 'z']) c[q] = p.from[q] + (p.to[q] - p.from[q]) * k; if (p.t === 1) this.pan = null; this.clamp(); }
    else if (Math.abs(this.v.x) + Math.abs(this.v.y) > .05) { c.x += this.v.x; c.y += this.v.y; this.v.x *= .92; this.v.y *= .92; this.clamp(); }
    if (this.reveal !== this.revealTo) { this.reveal += Math.sign(this.revealTo - this.reveal) * Math.min(Math.abs(this.revealTo - this.reveal), still ? 9 : dt * .42); }
    this.draw(dt, still);
  }
  draw(dt, still) {
    const g = this.g, { x, y, z } = this.cam, k = z * this.dpr, end = this.endY(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#211013'; g.fillRect(0, 0, this.c.width, this.c.height);
    g.setTransform(k, 0, 0, k, this.c.width / 2 - x * k, this.c.height / 2 - y * k); g.imageSmoothingQuality = 'high'; const vt = y - this.h / 2 / z, vb = y + this.h / 2 / z, see = (a, b) => b > vt && a < vb;
    this.backdrop(g, vt, vb);
    for (const [n, a, b] of [['suelo-base1', 0, MID], ['suelo-base2', MID, BASE], ...[0, 1, 2, 3, 4].map(i => ['suelo-r' + i, BASE + i * RH, BASE + (i + 1) * RH])]) if (a < end && see(a, b)) { const i = img(n); if (ok(i)) g.drawImage(i, WX, a, WW, b - a + .5); }
    if (!still) this.glints(g, see, end);
    for (const s of this.items) if (see(s.y - 340, s.y + 110)) this.sprite(g, s);
    if (!still) { this.smokes(g, dt); this.birds(g, dt); }
    if (vb > end) this.edge(g, end); this.sky(g, vt, vb); if (vb > end) this.legend(g, end);
    for (const s of this.items) if (see(s.y - 40, s.y + 120)) this.tag(g, s);
    this.marks(g); this.particles(g, dt); if (this.a.health.score < 40 && !still) this.rain(g);
  }
  backdrop(g, vt, vb) { // la mesa: tela de rombos del bufón, en penumbra, con la luz de una vela al medio
    if (!this.cloth) { const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = 96; c.height = 160; q.fillStyle = '#2a1114'; q.fillRect(0, 0, 96, 160); q.fillStyle = '#1b1013'; for (const [X, Y] of [[48, 80], [0, 0], [96, 0], [0, 160], [96, 160]]) { q.beginPath(); q.moveTo(X, Y - 80); q.lineTo(X + 48, Y); q.lineTo(X, Y + 80); q.lineTo(X - 48, Y); q.fill(); } q.setLineDash([7, 6]); q.lineWidth = 1.4; q.strokeStyle = 'rgba(178,128,62,.34)'; q.beginPath(); q.moveTo(0, 80); q.lineTo(48, 0); q.lineTo(96, 80); q.lineTo(48, 160); q.closePath(); q.stroke(); this.cloth = this.g.createPattern(c, 'repeat'); }
    const half = this.w / 2 / this.cam.z + 2, L = 400 - half - 470; g.fillStyle = this.cloth; g.fillRect(L, vt, half * 2 + 940, vb - vt); if (half > 520) { const m = (vt + vb) / 2, gr = g.createRadialGradient(400, m, 380, 400, m, half * 1.15); gr.addColorStop(0, 'rgba(255,170,80,.16)'); gr.addColorStop(1, 'rgba(6,2,4,.62)'); g.fillStyle = gr; g.fillRect(L, vt, half * 2 + 940, vb - vt); }
  }
  sprite(g, s) {
    const i = img(s.im), [l, r, u, d] = s.f; const b = this.bounce[s.id] || 0; if (ok(i)) this.bounce['_' + s.id] = i; const im = ok(i) ? i : this.bounce['_' + s.id]; if (!im) return;
    if (b > 0) { this.bounce[s.id] = Math.max(0, b - .045); const q = Math.sin(b * Math.PI * 3) * .05 * b; g.save(); g.translate(s.x, s.y + d * .4); g.scale(1 + q, 1 - q); g.drawImage(im, -l, -u - d * .4, l + r, u + d); g.restore(); } else g.drawImage(im, s.x - l, s.y - u, l + r, u + d);
    if (s.plus) { g.fillStyle = '#ffd35c'; g.strokeStyle = '#2b1a10'; g.lineWidth = 3; const yy = s.y - 34 + Math.sin(this.t * 2.4) * 4; g.beginPath(); g.arc(s.x, yy, 19, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#2b1a10'; g.fillRect(s.x - 10, yy - 2.6, 20, 5.2); g.fillRect(s.x - 2.6, yy - 10, 5.2, 20); }
    if (s.gold && this.a.reserves > 0) for (let q = 0; q < 3; q++) { const p = (this.t * .5 + q / 3) % 1, a = Math.sin(p * Math.PI); this.star(g, s.x + [-22, 10, 30][q], s.y + [-30, -44, -20][q], 9 * a); }
  }
  star(g, x, y, r) { if (r < .5) return; g.fillStyle = 'rgba(255,250,215,.95)'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, q = i % 2 ? r * .22 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
  tag(g, s) {
    const u = Math.max(.72, Math.min(1.26, .52 / this.cam.z)), [a, b, old] = s.tag, y = s.y + s.dy, L = [old && [old, '500 18px', '#6b4a2c', 18], [a, '700 25px', '#2b1a10', 23], b && [b, '700 23px', '#8a1f24', 23]].filter(Boolean);
    g.save(); g.translate(s.x, y); g.scale(u, u); g.textAlign = 'center'; let w = 0, h = 8; for (const [t, f, , dh] of L) { g.font = f + ' Alegreya,serif'; w = Math.max(w, g.measureText(t).width); h += dh; } w += 22;
    // cinta de pergamino con las puntas cortadas en cola de golondrina; en carmesí cuando algo arde
    const q = w / 2, t = 13, rib = () => { g.beginPath(); g.moveTo(-q - t, 3); g.lineTo(q + t, 3); g.lineTo(q + 3, h / 2 + 2); g.lineTo(q + t, h + 1); g.lineTo(-q - t, h + 1); g.lineTo(-q - 3, h / 2 + 2); g.closePath(); };
    g.shadowColor = 'rgba(20,10,0,.6)'; g.shadowBlur = 7 * this.dpr; g.shadowOffsetY = 3 * this.dpr; g.fillStyle = s.hot ? '#6d1518' : '#c3a368'; rib(); g.fill(); g.shadowColor = 'transparent';
    const gr = g.createLinearGradient(-q, 0, q, 0); (s.hot ? ['#8a1f24', '#a92b2b', '#8a1f24'] : ['#e2cd98', '#f3e6c4', '#e2cd98']).forEach((c, i) => gr.addColorStop(i / 2, c)); g.fillStyle = gr; g.fillRect(-q, 0, w, h); g.strokeStyle = s.hot ? '#f0c878' : '#7a231b'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-q, 3.5); g.lineTo(q, 3.5); g.moveTo(-q, h - 3.5); g.lineTo(q, h - 3.5); g.stroke();
    let ty = 0; for (const [t, f, c, dh] of L) { ty += dh; g.fillStyle = s.hot ? '#fff1cf' : c; g.font = f + ' Alegreya,serif'; g.fillText(t, 0, ty); } g.restore();
  }
  marks(g) { // piedra lista para colocar
    if (!(this.waiting > 0)) return; const i = img('sillar'), y = CASTLE[1] - 40 - this.castleTop() + Math.sin(this.t * 3) * 7, r = 46 + Math.sin(this.t * 3) * 3; const gr = g.createRadialGradient(400, y, 8, 400, y, r * 1.5); gr.addColorStop(0, 'rgba(255,226,130,.95)'); gr.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = gr; g.beginPath(); g.arc(400, y, r * 1.5, 0, TAU); g.fill(); if (ok(i)) g.drawImage(i, 400 - 40, y - 42, 80, 69);
    g.font = '700 27px Alegreya,serif'; g.textAlign = 'center'; g.lineWidth = 7; g.strokeStyle = 'rgba(43,26,16,.9)'; g.lineJoin = 'round'; const t = this.waiting > 1 ? `Toque: ${this.waiting} piedras` : 'Toque y colóquela'; g.strokeText(t, 400, y - 52); g.fillStyle = '#ffe9a8'; g.fillText(t, 400, y - 52);
  }
  castleTop() { return Math.min(16, Math.floor(this.shown / 8)) * 11.1; }
  // ---------- ambiente ----------
  glints(g, see, end) { // brillos que van y vienen en el agua pintada
    g.strokeStyle = 'rgba(255,244,214,.7)'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 70; i++) { const y = BASE - 20 + (i * 173) % (5 * RH), a = Math.sin(this.t * 1.2 + i * 2.1); if (a < .2 || y > end - 6 || !see(y - 5, y + 5)) continue; const x = i % 3 ? (i % 2 ? 40 + (i * 7) % 60 : 700 + (i * 7) % 60) : 120 + (i * 97) % 560; g.globalAlpha = (a - .2) * .7; g.beginPath(); g.moveTo(x - 8, y); g.quadraticCurveTo(x, y - 3, x + 8, y); g.stroke(); } g.globalAlpha = 1;
  }
  birds(g, dt) { // gaviotas alrededor del peñón
g.strokeStyle = '#3a2012'; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const b of this.gulls) { b.x += b.v * dt; if (b.x > 800) { b.x = 0; b.y = rnd(110, 520); } const y = b.y + Math.sin(this.t * .5 + b.p) * 22, w = 6 * Math.sin(this.t * 5 + b.p) * (Math.sin(this.t * .7 + b.p) > -.2 ? 1 : .15); g.globalAlpha = Math.max(0, Math.min(.8, b.x / 90, (800 - b.x) / 90)); g.beginPath(); g.moveTo(b.x - 13, y - w); g.quadraticCurveTo(b.x - 6, y - 5 - w * .3, b.x, y); g.quadraticCurveTo(b.x + 6, y - 5 - w * .3, b.x + 13, y - w); g.stroke(); } g.globalAlpha = 1;
  }
  smokes(g, dt) {
    if (Math.random() < dt * 5) { const L = Object.keys(SMOKE), k = L[Math.floor(Math.random() * L.length)]; if (k !== 'salon' || this.party > 0) this.smoke.push({ x: SPOT[k][0] + SMOKE[k][0], y: SPOT[k][1] + SMOKE[k][1], t: 0, s: rnd(.8, 1.3) }); } this.smoke = this.smoke.filter(p => p.t < 1);
    for (const p of this.smoke) { p.t += dt * .3; g.fillStyle = `rgba(238,232,222,${.42 * (1 - p.t)})`; g.beginPath(); g.arc(p.x + p.t * 34 * p.s + Math.sin(p.t * 7) * 4, p.y - p.t * 62, (5 + p.t * 15) * p.s, 0, TAU); g.fill(); }
    if (this.party === 3) { const [x, y] = SPOT.salon, r = 62 + Math.sin(this.t * 13) * 6 + Math.sin(this.t * 7) * 5, gr = g.createRadialGradient(x + FIRE[0], y + FIRE[1], 4, x + FIRE[0], y + FIRE[1], r); gr.addColorStop(0, 'rgba(255,170,50,.5)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = gr; g.fillRect(x + FIRE[0] - 85, y + FIRE[1] - 85, 170, 170); g.font = '30px serif'; g.fillStyle = '#fff3c4'; for (let i = 0; i < 3; i++) { const p = (this.t * .35 + i / 3) % 1; g.globalAlpha = Math.sin(p * Math.PI); g.fillText('♪♫♪'[i], x - 60 + i * 50 + Math.sin(p * 9) * 8, y - 80 - p * 70); } g.globalAlpha = 1; }
  }
  sky(g, vt, vb) {
    const d = new Date(), h = this.hour ?? d.getHours() + d.getMinutes() / 60, night = h < 5.5 || h > 20.5 ? 1 : h < 7 ? (7 - h) / 1.5 : h > 19 ? (h - 19) / 1.5 : 0, dusk = h > 17.5 && h < 20.5 ? 1 - Math.abs(h - 19) / 1.5 : h > 5.5 && h < 8 ? 1 - Math.abs(h - 6.7) / 1.3 : 0, sad = this.a.health.score < 40 ? .3 : 0; this.night = night; const wash = (c, m = 'multiply') => { g.globalCompositeOperation = m; g.fillStyle = c; g.fillRect(-2000, vt, 4800, vb - vt); g.globalCompositeOperation = 'source-over'; };
    if (sad) wash(`rgba(120,130,150,${sad + .15})`); if (dusk > 0) wash(`rgba(255,176,104,${.42 * dusk})`);
    if (night > 0) { wash(`rgba(92,74,104,${.62 * night})`); g.globalCompositeOperation = 'lighter'; for (const [X, Y] of this.lamps()) { if (Y > this.endY()) continue; const gr = g.createRadialGradient(X, Y, 2, X, Y, 34); gr.addColorStop(0, `rgba(255,170,74,${.42 * night})`); gr.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = gr; g.fillRect(X - 34, Y - 34, 68, 68); } g.globalCompositeOperation = 'source-over'; }
  }
  rain(g) { g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.strokeStyle = 'rgba(210,225,245,.32)'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < 70; i++) { const x = (i * 97.3 + this.t * 60) % (this.w + 40) - 20, y = (i * 61.7 + this.t * 620 * (1 + (i % 5) * .08)) % (this.h + 30) - 20; g.moveTo(x, y); g.lineTo(x + 3, y + 15); } g.stroke(); }
  lamps() { const o = [...LIGHTS.fondo]; for (const s of this.items) for (const [dx, dy] of (s.id === 'castillo' ? this.shown >= 128 ? LIGHTS.castillo.filter(q => this.shown >= 274 || Math.abs(q[0]) < 75) : [] : s.id === 'salon' && !this.party ? [] : LIGHTS[s.id]) || []) o.push([s.x + dx, s.y + dy]); return o; }
  edge(g, end) { const i = img('borde'); if (ok(i)) g.drawImage(i, WX, end - .3, WW, EDGE); } // la punta quemada: baja cuando aparece un trozo nuevo
  legend(g, end) {
    const nx = this.a.habit.next, more = this.a.habit.unlocked > this.revealTo, left = nx ? nx.days - this.a.habit.total : 0; g.textAlign = 'center'; g.fillStyle = this.night > .4 ? '#f2dcae' : '#3a1a0e'; g.font = '700 42px Gotica,serif'; g.fillText(more ? REGIONS[this.revealTo].name : nx ? nx.name : 'El borde del mundo', 400, end + 78); g.font = '500 25px Alegreya,serif'; g.fillText(more ? 'Toque para desplegar este trozo del mapa' : nx ? `Aparece con ${left} ${left === 1 ? 'día más anotado' : 'días más anotados'}` : 'Siga anotando: el castillo todavía crece', 400, end + 108);
    if (more) { const a = .5 + .5 * Math.sin(this.t * 4); this.star(g, 150, end + 66, 14 * a); this.star(g, 650, end + 74, 14 * (1 - a)); }
  }
  // ---------- acciones ----------
  particles(g, dt) {
    const coin = img('moneda'), stone = img('sillar'); this.fx = this.fx.filter(p => (p.t += dt / p.d) < 1 || (p.end && p.end(), false));
    for (const p of this.fx) { if (p.t < 0) continue; const t = p.t, u = 1 - t;
      if (p.k === 'coin' && ok(coin)) { const x = u * u * p.a[0] + 2 * u * t * p.m[0] + t * t * p.b[0], y = u * u * p.a[1] + 2 * u * t * p.m[1] + t * t * p.b[1]; g.drawImage(coin, Math.floor(t * 24 + p.i) % 8 * 64, 0, 64, 64, x - 14, y - 14, 28, 28); }
      if (p.k === 'stone' && ok(stone)) { const e = t * t, y = p.b[1] - 230 * (1 - e); g.save(); g.translate(p.b[0], y); g.rotate((1 - e) * .5); g.drawImage(stone, -36, -40, 72, 62); g.restore(); }
      if (p.k === 'dust') { g.fillStyle = `rgba(214,196,160,${.75 * u})`; g.beginPath(); g.arc(p.a[0] + p.v[0] * ease(t), p.a[1] + p.v[1] * ease(t), 5 + 13 * t, 0, TAU); g.fill(); }
      if (p.k === 'text') { g.globalAlpha = Math.min(1, u * 2.5); g.font = '700 36px Alegreya,serif'; g.textAlign = 'center'; g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = 'rgba(43,26,16,.9)'; g.strokeText(p.s, p.a[0], p.a[1] - 70 * ease(t)); g.fillStyle = p.c; g.fillText(p.s, p.a[0], p.a[1] - 70 * ease(t)); g.globalAlpha = 1; }
    }
  }
  coins(from, to, n, text, end) {
    const spot = k => k === 'arcas' ? [CHEST[0], CHEST[1] - 20] : k === 'camino' ? [560, 1380] : SPOT[k] || this.items.find(i => i.act === k) && [this.items.find(i => i.act === k).x, this.items.find(i => i.act === k).y] || CHEST; const a = spot(from), b = spot(to); this.look(400, this.mid(this.minZ, Math.max(600, Math.min(980, (a[1] + b[1]) / 2))), true, 1); if (calm()) { end?.(); return; }
    for (let i = 0; i < n; i++) this.fx.push({ k: 'coin', i, t: -.55 - i * .09, d: .95, a, b: [b[0] + rnd(-14, 14), b[1] - 22], m: [(a[0] + b[0]) / 2 + rnd(-40, 40), Math.min(a[1], b[1]) - rnd(100, 190)], end: i === n - 1 ? () => { this.bounce[to === 'arcas' ? 'cofre' : this.items.find(q => q.act === to || q.id === to)?.id] = 1; if (text) this.fx.push({ k: 'text', t: 0, d: 1.8, a: [b[0], b[1] - 60], s: text.s, c: text.c }); end?.(); } : null });
  }
  placeStone(done) { // la piedra cae sobre la hilada que toca
    const n = this.shown, side = n % 8 < 4 ? -1 : 1, b = n < 128 ? [400 + side * rnd(15, 50), CASTLE[1] - 2 - this.castleTop()] : [400 + (n < 183 ? -125 : 125), CASTLE[1] - 40]; if (calm()) return done();
    this.fx.push({ k: 'stone', t: 0, d: .42, b, end: () => { done(); this.bounce.castillo = .7; for (let i = 0; i < 10; i++) this.fx.push({ k: 'dust', t: 0, d: rnd(.5, .9), a: [b[0], b[1] + 12], v: [rnd(-55, 55), rnd(-28, 12)] }); this.fx.push({ k: 'text', t: 0, d: 1.2, a: [b[0], b[1] - 40], s: '+1 piedra', c: '#ffe9a8' }); } });
  }
  steal(n) { const b = [SPOT.salon[0], SPOT.salon[1] - 30]; for (let i = 0; i < Math.min(8, n); i++) this.fx.push({ k: 'dust', t: -.3 - i * .1, d: .8, a: [400 + rnd(-50, 50), CASTLE[1] - 40], v: [rnd(-60, 60), rnd(-20, 40)] }); this.fx.push({ k: 'text', t: -.5, d: 2.6, a: [b[0], b[1] - 60], s: `−${n} ${n === 1 ? 'piedra' : 'piedras'}`, c: '#ff9c86' }); this.bounce.castillo = 1; this.bounce.salon = 1; }
}
