// Erzeugt QR-Codes im Browser, damit der Fortschritt dafür nie an einen fremden Dienst geht.
// Umfang nach ISO/IEC 18004: Bytes, Fehlerkorrektur M, Version 1 bis 15 (bis 412 Zeichen).
const KORREKTUR = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24]; // Prüfbytes je Block
const BLOECKE = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10];

// Rechnen im Körper GF(256) über Logarithmen
const HOCH = new Uint8Array(255), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { HOCH[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
const mal = (a, b) => (a && b ? HOCH[(LOG[a] + LOG[b]) % 255] : 0);

function pruefbytes(daten, anzahl) {
  let teiler = [1];
  for (let i = 0; i < anzahl; i++) teiler = [...teiler, 0].map((z, k) => z ^ mal(teiler[k - 1] || 0, HOCH[i]));
  const rest = [...daten, ...Array(anzahl).fill(0)];
  for (let i = 0; i < daten.length; i++) { const f = rest[i]; if (f) teiler.forEach((t, k) => { rest[i + k] ^= mal(t, f); }); }
  return rest.slice(daten.length);
}

// Felder, die nach Abzug aller festen Muster für Daten bleiben
function datenbits(v) {
  const n = v > 1 ? Math.floor(v / 7) + 2 : 0;
  return (16 * v + 128) * v + 64 - (n ? (25 * n - 10) * n - 55 : 0) - (v > 6 ? 36 : 0);
}
const nutzbytes = (v) => (datenbits(v) >> 3) - KORREKTUR[v] * BLOECKE[v];

function codewoerter(bytes, v) {
  let bits = '0100' + bytes.length.toString(2).padStart(v < 10 ? 8 : 16, '0');
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  const platz = nutzbytes(v) * 8;
  bits += '0'.repeat(Math.min(4, platz - bits.length));
  bits += '0'.repeat((8 - (bits.length % 8)) % 8);
  const daten = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let i = 0; daten.length < platz / 8; i++) daten.push(i % 2 ? 0x11 : 0xec);

  const kurz = Math.floor(daten.length / BLOECKE[v]);
  const kurze = BLOECKE[v] - (daten.length % BLOECKE[v]);
  const teile = [];
  for (let i = 0, ab = 0; i < BLOECKE[v]; i++) { const lang = kurz + (i >= kurze); teile.push(daten.slice(ab, ab + lang)); ab += lang; }
  const pruef = teile.map((t) => pruefbytes(t, KORREKTUR[v]));
  const aus = [];
  for (let i = 0; i <= kurz; i++) for (const t of teile) if (i < t.length) aus.push(t[i]);
  for (let i = 0; i < KORREKTUR[v]; i++) for (const p of pruef) aus.push(p[i]);
  return aus;
}

// Hängt an eine Zahl ihren BCH-Rest an (Format- und Versionsangabe)
function mitRest(wert, laenge, teiler) {
  let rest = wert << laenge;
  for (let i = 31; i >= laenge; i--) if ((rest >>> i) & 1) rest ^= teiler << (i - laenge);
  return (wert << laenge) | rest;
}
const MASKEN = [
  (x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3),
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2,
];

// Strafpunkte der Norm: Das Muster mit den wenigsten lässt sich am besten scannen.
function strafe(feld) {
  const n = feld.length;
  let punkte = 0, dunkel = 0;
  const zeilen = [...feld, ...feld.map((_, x) => feld.map((z) => z[x]))].map((z) => z.map(Number).join(''));
  for (const z of zeilen) {
    for (const lauf of z.match(/0{5,}|1{5,}/g) || []) punkte += lauf.length - 2;
    punkte += 40 * (z.match(/(?=10111010000|00001011101)/g) || []).length;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    dunkel += feld[y][x];
    if (x && y && feld[y][x] === feld[y][x - 1] && feld[y][x] === feld[y - 1][x] && feld[y][x] === feld[y - 1][x - 1]) punkte += 3;
  }
  return punkte + 10 * Math.floor(Math.abs((dunkel * 20) / (n * n) - 10));
}

/** Gibt die Felder als Zeilen aus 0 und 1 zurück, 1 ist dunkel. */
export function qrFelder(text) {
  const bytes = new TextEncoder().encode(text);
  let v = 1;
  while (v <= 15 && 4 + (v < 10 ? 8 : 16) + bytes.length * 8 > nutzbytes(v) * 8) v++;
  if (v > 15) throw new Error('Text zu lang für den QR-Code');
  const n = 17 + 4 * v;
  const feld = Array.from({ length: n }, () => Array(n).fill(0));
  const fest = Array.from({ length: n }, () => Array(n).fill(false));
  const setze = (x, y, wert) => { if (x >= 0 && y >= 0 && x < n && y < n) { feld[y][x] = +wert; fest[y][x] = true; } };

  for (let i = 0; i < n; i++) { setze(6, i, i % 2 === 0); setze(i, 6, i % 2 === 0); }
  for (const [mx, my] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const r = Math.max(Math.abs(dx), Math.abs(dy));
    setze(mx + dx, my + dy, r !== 2 && r !== 4);
  }
  if (v > 1) {
    const anzahl = Math.floor(v / 7) + 2;
    const schritt = Math.ceil((n - 13) / (anzahl * 2 - 2)) * 2;
    const lagen = [6, ...Array.from({ length: anzahl - 1 }, (_, i) => n - 7 - (anzahl - 2 - i) * schritt)];
    for (const mx of lagen) for (const my of lagen) {
      if ((mx === 6 && my === 6) || (mx === 6 && my === n - 7) || (mx === n - 7 && my === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setze(mx + dx, my + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
  if (v > 6) {
    const angabe = mitRest(v, 12, 0x1f25);
    for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3), b = Math.floor(i / 3); setze(a, b, (angabe >> i) & 1); setze(b, a, (angabe >> i) & 1); }
  }
  const format = (maske) => {
    const angabe = mitRest(maske, 10, 0x537) ^ 0x5412; // Stufe M hat die Kennung 00
    const bit = (i) => (angabe >> i) & 1;
    for (let i = 0; i < 6; i++) setze(8, i, bit(i));
    setze(8, 7, bit(6)); setze(8, 8, bit(7)); setze(7, 8, bit(8));
    for (let i = 9; i < 15; i++) setze(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) setze(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) setze(8, n - 15 + i, bit(i));
    setze(8, n - 8, 1);
  };
  format(0);

  const woerter = codewoerter(bytes, v);
  let i = 0;
  for (let rechts = n - 1; rechts > 0; rechts -= 2) {
    if (rechts === 6) rechts = 5; // die senkrechte Taktspalte zählt nicht mit
    for (let k = 0; k < n; k++) for (const x of [rechts, rechts - 1]) {
      const y = ((rechts + 1) & 2) === 0 ? n - 1 - k : k;
      if (fest[y][x]) continue;
      feld[y][x] = i < woerter.length * 8 ? (woerter[i >> 3] >> (7 - (i & 7))) & 1 : 0;
      i++;
    }
  }
  const maskieren = (m) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fest[y][x] && MASKEN[m](x, y) === 0) feld[y][x] ^= 1; };
  let beste = 0, wenigste = Infinity;
  for (let m = 0; m < 8; m++) { maskieren(m); format(m); const p = strafe(feld); if (p < wenigste) { wenigste = p; beste = m; } maskieren(m); }
  maskieren(beste);
  format(beste);
  return feld;
}

/** Als SVG mit dem hellen Rand von vier Feldern, den die Norm verlangt. Jedes Feld ist ganze Pixel groß, sonst werden die Felder ungleich breit und schlecht lesbar. */
export function qrBild(text, beschreibung, platz) {
  const feld = qrFelder(text);
  const n = feld.length + 8;
  const weg = feld.map((z, y) => z.map((a, x) => (a ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('');
  const breite = n * Math.max(1, Math.floor(platz / n));
  return `<svg class="qr" width="${breite}" height="${breite}" viewBox="0 0 ${n} ${n}" role="img" aria-label="${beschreibung}" shape-rendering="crispEdges"><path d="${weg}"/></svg>`;
}
