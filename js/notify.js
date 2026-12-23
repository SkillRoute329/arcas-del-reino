// Avisos del bufón. Tres caminos: app de tienda (avisos locales), web instalada (push) o nada disponible.
const native = () => self.Capacitor?.isNativePlatform?.() ? self.Capacitor.Plugins.LocalNotifications : null;
let pushKey;
async function serverKey() {
  if (pushKey !== undefined) return pushKey;
  try { const r = await fetch('api/push/key'); pushKey = r.ok && r.headers.get('content-type')?.includes('json') ? (await r.json()).key : null; } catch { pushKey = null; }
  return pushKey;
}
const ios = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export async function support() {
  if (native()) return 'native';
  if (self.claude?.use) return 'preview';
  if (!await serverKey()) return 'none'; // página sin servidor de avisos
  if (!('serviceWorker' in navigator) || !('PushManager' in self)) return ios() && !matchMedia('(display-mode: standalone)').matches ? 'install' : 'none';
  if (Notification.permission === 'denied') return 'denied';
  return 'push';
}
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const post = (path, body) => fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export async function enable(hour, lines) {
  const n = native();
  if (n) { if ((await n.requestPermissions()).display !== 'granted') throw new Error('El teléfono no dio permiso para los avisos.'); return schedule(hour, lines, false); }
  if (await Notification.requestPermission() !== 'granted') throw new Error('El navegador no dio permiso para los avisos.');
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(await serverKey()) });
  const r = await post('api/push/subscribe', { subscription: sub.toJSON(), hour, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
  if (!r.ok) throw new Error('El servidor de avisos no respondió. Pruebe de nuevo en un rato.');
}
export async function disable() {
  const n = native();
  if (n) return n.cancel({ notifications: Array.from({ length: 14 }, (_, i) => ({ id: i + 1 })) });
  const sub = await (await navigator.serviceWorker?.ready)?.pushManager?.getSubscription();
  if (sub) { await post('api/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
}
// En la app de tienda se dejan programadas dos semanas y se rehacen cada vez que se anota algo.
export async function schedule(hour, lines, loggedToday) {
  const n = native(); if (!n) return;
  await disable();
  const now = new Date(), list = [];
  for (let i = 0; i < 14; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour);
    if (at <= now || (i === 0 && loggedToday)) continue;
    list.push({ id: i + 1, title: 'El bufón pregunta', body: lines.pending[(i + now.getDate()) % lines.pending.length], schedule: { at, allowWhileIdle: true } });
  }
  await n.schedule({ notifications: list });
}
