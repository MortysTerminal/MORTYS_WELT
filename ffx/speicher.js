// Der Fortschritt liegt nur im Browser (localStorage). Diese Datei liest, prüft und schreibt ihn
// und übersetzt ihn in die Sicherungsdatei und in den kurzen Code zum Mitnehmen.
import { merken, erinnern, vergessen } from './hilfen.js';

export const FELDER = ['gefangen', 'besiegt', 'abgeholt', 'waffen'];
const ids = { gefangen: [], besiegt: [], abgeholt: [], waffen: [] }; // erlaubte Einträge in fester Reihenfolge
let maxFang = 10;
let ungespeichert = null; // Änderungen im Arbeitsspeicher, solange der Browser nichts speichern darf

export const leer = () => ({ version: 1, gefangen: {}, besiegt: {}, abgeholt: {}, waffen: {}, geaendert: null });
export const alleIds = () => structuredClone(ids);

// Die Reihenfolge der Einträge steckt im Code zum Mitnehmen. Neue Einträge deshalb nur hinten anfügen.
export function einrichten(daten, waffen) {
  maxFang = daten.maxFang;
  ids.gefangen = daten.monster.map((m) => m.id);
  ids.besiegt = [...daten.gebiete, ...daten.arten].map((x) => x.zucht.id).concat(daten.spezial.map((s) => s.id));
  ids.abgeholt = ids.besiegt.concat(daten.extras.map((x) => x.id));
  ids.waffen = waffen.spiegel.map((s) => s.id).concat(waffen.waffen.flatMap((w) => w.teile.filter((t) => t.feld !== 'abgeholt').map((t) => t.id)));
}

const gueltig = (feld, wert) => (feld === 'gefangen' ? Number.isInteger(wert) && wert > 0 && wert <= maxFang : wert === true);

// Übernimmt nur bekannte Einträge mit gültigen Werten. Gibt null zurück, wenn es kein Stand dieser App ist.
export function bereinigen(roh) {
  if (!roh || typeof roh !== 'object' || !roh.gefangen || typeof roh.gefangen !== 'object') return null;
  const s = leer();
  for (const feld of FELDER) {
    const quelle = roh[feld];
    if (!quelle || typeof quelle !== 'object') continue;
    for (const id of ids[feld]) if (Object.hasOwn(quelle, id) && gueltig(feld, quelle[id])) s[feld][id] = quelle[id];
  }
  s.geaendert = typeof roh.geaendert === 'string' ? roh.geaendert : null;
  return s;
}

const setzen = (s, feld, id, wert) => {
  if (!s[feld] || typeof s[feld] !== 'object') s[feld] = {};
  if (gueltig(feld, wert)) s[feld][id] = wert;
  else delete s[feld][id];
};

// Der gespeicherte Stand samt Einträgen, die nur eine neuere Fassung der App kennt. Die bleiben beim Schreiben erhalten.
function rohstand() {
  const roh = ungespeichert?.ganz ? structuredClone(ungespeichert.ganz) : erinnern('stand', null);
  const s = bereinigen(roh) ? roh : leer();
  for (const aenderung of ungespeichert?.einzeln || []) setzen(s, ...aenderung);
  return s;
}
export const laden = () => bereinigen(rohstand());
export const dauerhaft = () => !ungespeichert;

// Liest vor jeder Änderung neu, damit zwei offene Fenster sich nicht gegenseitig überschreiben.
export function aendern(feld, id, wert) {
  const s = rohstand();
  if (FELDER.includes(feld) && ids[feld].includes(id)) {
    setzen(s, feld, id, wert);
    s.geaendert = new Date().toISOString();
    if (merken('stand', s)) ungespeichert = null;
    else (ungespeichert ??= { ganz: null, einzeln: [] }).einzeln.push([feld, id, wert]);
  }
  return bereinigen(s);
}

export const gleich = (a, b) => FELDER.every((f) => JSON.stringify(a[f]) === JSON.stringify(b[f]));

// Ersetzt den ganzen Stand. Der bisherige wird aufgehoben, außer er ist leer oder derselbe. Sonst ginge er verloren,
// wenn jemand zweimal zurücksetzt oder denselben Link zweimal übernimmt.
export function ersetzen(neu) {
  const alt = rohstand();
  const bisher = bereinigen(alt);
  if (!istLeer(bisher) && !gleich(bisher, bereinigen(neu))) merken('stand-vorher', alt);
  const s = { ...neu, geaendert: new Date().toISOString() };
  ungespeichert = merken('stand', s) ? null : { ganz: s, einzeln: [] };
  return bereinigen(s);
}
export const vorher = () => bereinigen(erinnern('stand-vorher', null));
// Tauscht den jetzigen Stand mit dem aufgehobenen, ein zweiter Tausch macht es also wieder rückgängig.
export function zurueckholen() {
  const alt = erinnern('stand-vorher', null);
  if (!bereinigen(alt)) return null;
  if (istLeer(laden())) vergessen('stand-vorher');
  return ersetzen(alt);
}

export const istLeer = (s) => FELDER.every((f) => !Object.keys(s[f]).length);

/* ---------- Code zum Mitnehmen ---------- */
// FFX1.<je Monster ein Zeichen>.<besiegt>.<abgeholt>.<waffen>.<Prüfsumme>, die Haken als Bits in Hexziffern.
const bits = (liste, s) => {
  let text = '';
  for (let i = 0; i < liste.length; i += 4) {
    let z = 0;
    for (let k = 0; k < 4; k++) if (s[liste[i + k]]) z |= 1 << k;
    text += z.toString(16);
  }
  return text;
};
const pruefsumme = (text) => {
  let h = 0x811c9dc5;
  for (const z of text) h = Math.imul(h ^ z.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(36).padStart(7, '0');
};
export function alsCode(s) {
  const kern = ['FFX1', ids.gefangen.map((id) => (s.gefangen[id] || 0).toString(36)).join(''), ...FELDER.slice(1).map((f) => bits(ids[f], s[f]))].join('.');
  return `${kern}.${pruefsumme(kern)}`;
}
export function ausCode(eingabe) {
  // Findet den Code auch in einem ganzen Link oder in einer Nachricht. Die Prüfsumme am Ende hat immer sieben Zeichen.
  const teile = String(eingabe).replace(/\s+/g, '').match(/FFX1(?:\.[0-9a-z]+){4}\.[0-9a-z]{7}/)?.[0].split('.');
  if (!teile || pruefsumme(teile.slice(0, 5).join('.')) !== teile[5]) return null;
  const roh = { gefangen: {}, besiegt: {}, abgeholt: {}, waffen: {} };
  ids.gefangen.forEach((id, i) => { roh.gefangen[id] = parseInt(teile[1][i] || '0', 36); });
  FELDER.slice(1).forEach((f, nr) => ids[f].forEach((id, i) => {
    if (parseInt(teile[nr + 2][i >> 2] || '0', 16) & (1 << (i % 4))) roh[f][id] = true;
  }));
  return bereinigen(roh);
}
