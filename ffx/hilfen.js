// Kleine Helfer, die Monsterfarm und Basteln gemeinsam nutzen.
export const $ = (s) => document.querySelector(s);
export const esc = (t) => String(t).replace(/[&<>"]/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[z]);
export const zahl = (n) => n.toLocaleString('de-DE');
export const glatt = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’'\- .]/g, '').replace(/ß/g, 'ss');

// Alle Seiten von mortys-welt.com teilen sich einen Browserspeicher, deshalb der eigene Vorsatz.
export const VORSATZ = 'ffx-helfer:';
export const merken = (k, w) => { try { localStorage.setItem(VORSATZ + k, JSON.stringify(w)); return true; } catch { return false; } };
export const erinnern = (k, sonst) => { try { return JSON.parse(localStorage.getItem(VORSATZ + k)) ?? sonst; } catch { return sonst; } };
export const vergessen = (k) => { try { localStorage.removeItem(VORSATZ + k); } catch {} };

// Eigene Linien-Symbole im Raster 24 x 24, Strich 2px, Farbe über currentColor.
const PFADE = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  haken: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  pfeil: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  auf: '<path d="m6 9 6 6 6-6"/>',
  menue: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
  kaefig: '<path d="M4 20h16M5 20V10a7 7 0 0 1 14 0v10M9.5 20V4M14.5 20V4M12 3V1.5"/>',
  kolben: '<path d="M9 3h6M10 3v6l-5.2 8.7A2.2 2.2 0 0 0 6.7 21h10.6a2.2 2.2 0 0 0 1.9-3.3L14 9V3M7.5 15h9"/>',
  laden: '<path d="M4 9.5 5.5 4h13L20 9.5M4 9.5h16M5.5 9.5V20h13V9.5M10 20v-5.5h4V20"/>',
  schwert: '<path d="M20 4h-4.5L7 12.5 11.5 17 20 8.5zM5 13l6 6M8 16l-4 4"/>',
  sichern: '<path d="M12 4v10M8 10.5l4 4 4-4M5 16v3.5h14V16"/>',
  handy: '<rect x="6.5" y="2.5" width="11" height="19" rx="2"/><path d="M11 18.5h2"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.1"/>',
  fenster: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M14 5v14"/>',
  stern: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  achtung: '<path d="M12 4 2.8 19.5h18.4zM12 10v4.5M12 17v.1"/>',
};
export const symbol = (name) => `<svg class="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PFADE[name]}</svg>`;
// Fenster nebeneinander: am breiten Bildschirm zwei unabhängige Spalten, damit ein aufgeklapptes Fenster keine Lücke reißt.
export const breit = globalThis.matchMedia?.('(min-width: 1000px)');
// Mit spaltenweise läuft die Reihenfolge wie im Spiel erst links von oben nach unten, dann rechts weiter.
export const raster = (teile, spaltenweise = false) => {
  const da = teile.filter(Boolean);
  if (!breit?.matches) return da.join('');
  const spalte = (i) => (spaltenweise ? Number(i >= Math.ceil(da.length / 2)) : i % 2);
  return `<div class="raster">${[0, 1].map((k) => `<div class="stapel">${da.filter((_, i) => spalte(i) === k).join('')}</div>`).join('')}</div>`;
};
export const titel = (text) => `<h1 class="seitentitel">${text}</h1>`;
