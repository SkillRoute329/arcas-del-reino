// Imágenes del juego. Los dibujos 3D salen de art/ (Blender); acá sólo viven sus nombres y los íconos de línea.
export const KINDS = { auto: 'Auto', vivienda: 'Vivienda', viaje: 'Viaje', estudio: 'Estudio', fondo: 'Fondo de emergencia', otro: 'Otra meta' };
export const KIND_BUILDS = { auto: 'una carreta con caballo', vivienda: 'una casa solariega', viaje: 'un barco', estudio: 'una biblioteca con torre', fondo: 'un granero', otro: 'un templete con un cáliz de oro' };
export const projectStage = pct => pct >= 1 ? 5 : pct >= .8 ? 4 : pct >= .55 ? 3 : pct >= .3 ? 2 : pct >= .05 ? 1 : 0;
export const projectImg = (kind, pct) => `img/${KINDS[kind] ? kind : 'otro'}${projectStage(pct)}.webp`;
export const kingImg = (style, face) => `img/${style === 'reina' ? 'reina' : 'rey'}-${face}.webp`;
export const jesterImg = mood => `img/bufon-${mood}.webp`;

const I = {
  crown: 'M4 18L3 8l5 4 4-7 4 7 5-4-1 10ZM4 21h16', hammer: 'M4 7l4-4h7l4 4v3H4ZM10 10h3v11h-3Z', key: 'M8 3a5 5 0 1 0 .1 0ZM12 11l8 9M17 17l3-2M8 7v1', coin: 'M12 3a9 9 0 1 0 .1 0ZM12 7v10M9 9.5h6M9 14.5h6', scales: 'M12 3v18M7 21h10M4 7h16M4 7l-2.500 7h6ZM20 7l-3 7h6Z', shield: 'M4 4h16v8c0 5-4 8-8 9c-4-1-8-4-8-9ZM12 4v17M4 11h16',
  bread: 'M3 12c0-5 4-7 9-7s9 2 9 7c0 2-1 3-2 3v5H5v-5c-1 0-2-1-2-3ZM9 9l2 3M13 9l2 3', house: 'M3 11L12 3l9 8M5 10v11h14V10M10 21v-7h4v7', bus: 'M5 4h14v13H5ZM5 11h14M12 4v7M7 17v3M17 17v3M8 14h1M15 14h1', wheel: 'M12 3a9 9 0 1 0 .1 0ZM12 3v18M3 12h18M6 6l12 12M18 6L6 18', potion: 'M9 3h6M10 3v6l-5 8c-1 2 0 4 2 4h10c2 0 3-2 2-4l-5-8V3M7 15h10', book: 'M12 6C9 4 5 4 3 5v14c2-1 6-1 9 1c3-2 7-2 9-1V5c-2-1-6-1-9 1ZM12 6v14',
  goblet: 'M6 3h12c0 7-2 10-6 10S6 10 6 3ZM12 13v7M8 21h8M7 7h10', lute: 'M9 11a5.500 5.500 0 1 0 5 5c0-2 1-3 2-4l5-7-3-2-6 6c-1 1-2 2-3 2ZM8 16v1', cloak: 'M8 4c2 2 6 2 8 0l5 16c-6 2-12 2-18 0ZM12 6v15', gift: 'M4 9h16v4H4ZM6 13h12v8H6ZM12 9v12M12 9C7 9 7 3 10 4c2 1 2 5 2 5s0-4 2-5c3-1 3 5-2 5', ship: 'M3 16h18c-1 3-3 5-5 5H8c-2 0-4-2-5-5ZM12 16V3M12 4c5 2 6 6 5 9h-5', paw: 'M12 12c-3 0-6 4-5 7c1 2 3 1 5 1s4 1 5-1c1-3-2-7-5-7ZM6 9v1M10 5v2M14 5v2M18 9v1',
  sword: 'M12 2l2 3v11h-4V5ZM6 16h12M12 16v6', cap: 'M4 16C1 7 7 4 10 11C9 5 12 2 16 3C14 5 14 8 14 11C17 4 23 8 20 16ZM4 16h16v4H4Z', candle: 'M8 10h8v11H8ZM12 10V8M12 2c2 2 2 5 0 5s-2-3 0-5M5 21h14', tent: 'M12 3L3 21h18ZM12 10l-3 11h6ZM12 3V1', child: 'M12 3a3.500 3.500 0 1 0 .1 0ZM6 21c0-7 2-10 6-10s6 3 6 10Z', phone: 'M4 8l8-4 8 4v9l-8 4-8-4ZM4 8l8 5 8-5',
};
export const ICONS = Object.keys(I);
export const icon = (id, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[id] || I.coin}"/></svg>`;
