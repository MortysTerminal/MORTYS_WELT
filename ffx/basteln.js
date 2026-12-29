// Rikkus Ekstase "Basteln": Liste aller 64 Ergebnisse und Rechner für zwei Items.
import { $, esc, zahl, glatt, merken, erinnern, symbol, titel } from './hilfen.js';

let m;                    // Inhalt von mischungen.json
let paare = [];           // je Ergebnis die sicheren Paare [a, b]
const strittig = new Map(); // "a|b" -> Ergebnis laut Lösungsbuch
let gruppe = 'alle';
let suche = '';
let wahl = erinnern('basteln-wahl', ['', '']);
const offen = new Set();

const schluessel = (a, b) => (a <= b ? `${a}|${b}` : `${b}|${a}`);
// Zeile a der Tabelle beginnt beim Paar a + a, deshalb der Versatz.
export const ergebnis = (daten, a, b) => daten.zeichen.indexOf(daten.tabelle[Math.min(a, b)][Math.abs(a - b)]);
const item = (i) => esc(m.items[i].name);
const alsText = (liste) => liste.map(item).join(', ');

export function vorbereiten(daten) {
  if (daten.tabelle.length !== daten.items.length) throw new Error('Mischungen unvollständig');
  m = daten;
  for (const [a, b, buch] of m.unsicher) strittig.set(schluessel(a, b), buch);
  paare = m.ergebnisse.map(() => []);
  for (let a = 0; a < m.items.length; a++) {
    for (let b = a; b < m.items.length; b++) if (!strittig.has(schluessel(a, b))) paare[ergebnis(m, a, b)].push([a, b]);
  }
  if (!Array.isArray(wahl) || wahl.length !== 2 || wahl.some((w) => w !== '' && !m.items[w])) wahl = ['', ''];
}

// Fasst Paare zu Blöcken "diese Items mit jenen Items" zusammen, damit aus 648 Zeilen wenige werden.
export function buendeln(liste) {
  const partner = new Map();
  const dazu = (a, b) => { if (!partner.has(a)) partner.set(a, new Set()); partner.get(a).add(b); };
  for (const [a, b] of liste) { dazu(a, b); dazu(b, a); }
  const bloecke = [];
  while (partner.size) {
    let mit = new Set();
    for (const p of partner.values()) if (p.size > mit.size) mit = p;
    const rechts = [...mit].sort((x, y) => x - y);
    const links = [...partner].filter(([, p]) => p.size === rechts.length && rechts.every((x) => p.has(x))).map(([i]) => i).sort((x, y) => x - y);
    bloecke.push([links, rechts]);
    for (const a of links) for (const b of rechts) { partner.get(a)?.delete(b); partner.get(b)?.delete(a); }
    for (const [i, p] of partner) if (!p.size) partner.delete(i);
  }
  return bloecke;
}

/* ---------- Liste der Ergebnisse ---------- */
const rezept = ([a, b]) => `<li><span class="rezept">${item(a)} ${symbol('plus')} ${item(b)}</span>${m.items[a].laden && m.items[b].laden ? `<span class="marker">${symbol('laden')} Gibt es im Laden</span>` : ''}</li>`;

function alleRezepte(i) {
  const uneinig = m.unsicher.filter(([a, b, buch]) => ergebnis(m, a, b) === i || buch === i);
  return `<div class="alle">
    <h4>Alle ${zahl(paare[i].length)} Kombinationen</h4>
    <ul class="bloecke">${buendeln(paare[i]).map(([l, r]) => `<li><b>${alsText(l)}</b><br>mit ${alsText(r)}</li>`).join('')}</ul>
    ${uneinig.length ? `<h4>${symbol('achtung')} Quellen uneinig</h4><ul class="bloecke">${uneinig.map(([a, b, buch]) => `<li><b>${item(a)} und ${item(b)}</b><br>${esc(m.ergebnisse[ergebnis(m, a, b)].name)} oder ${esc(m.ergebnisse[buch].name)}</li>`).join('')}</ul>` : ''}</div>`;
}

function eintrag(e) {
  const i = m.ergebnisse.indexOf(e);
  const auf = offen.has(i);
  return `<li class="mischung"><h3>${esc(e.name)}</h3><p>${esc(e.wirkung)}</p>
    <ul class="rezepte">${e.tipps.map(rezept).join('')}</ul>
    <button class="textknopf${auf ? ' auf' : ''}" data-t="rezepte" data-id="${i}" aria-expanded="${auf}">${auf ? 'Weniger zeigen' : `Alle ${zahl(paare[i].length)} Kombinationen`} ${symbol('auf')}</button>
    ${auf ? alleRezepte(i) : ''}</li>`;
}

function liste() {
  const s = glatt(suche);
  const passt = (e) => (s
    ? [e.name, e.en, e.wirkung, ...e.tipps.flat().map((i) => m.items[i].name)].some((t) => glatt(t).includes(s))
    : gruppe === 'alle' || (gruppe === 'wichtig' ? e.wichtig : e.gruppe === gruppe));
  const bloecke = m.gruppen.map((g) => {
    const treffer = m.ergebnisse.filter((e) => e.gruppe === g.id && passt(e));
    return treffer.length ? `<section class="fenster"><div class="fenster-kopf"><h2>${esc(g.name)}</h2><span class="stand">${treffer.length}</span></div><ul class="zeilen zwei">${treffer.map(eintrag).join('')}</ul></section>` : '';
  }).join('');
  return bloecke || '<p class="leer">Dazu gibt es kein Ergebnis. Gesucht wird in Namen, Wirkung und empfohlenen Items. Alles zu einem bestimmten Item findest du unter Mischen.</p>';
}

const fehlt = (name) => `${titel(name)}<p class="leer">Die Mischungen konnten nicht geladen werden. Lade die Seite neu.</p>`;

export function zeigeErgebnisse() {
  if (!m) return fehlt('Rikkus Mischungen');
  const chips = [{ id: 'alle', name: 'Alle' }, { id: 'wichtig', name: 'Wichtige' }, ...m.gruppen];
  return `<div class="kopf">
    <div class="suche"><input id="mischsuche" type="search" placeholder="Name, Wirkung oder Item" aria-label="Mischungen durchsuchen" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(suche)}"></div>
    <div class="auswahl" role="group" aria-label="Art der Mischung wählen">${chips.map((c) => `<button data-t="gruppe" data-id="${c.id}" aria-pressed="${!suche && c.id === gruppe}">${esc(c.name)}</button>`).join('')}</div></div>
    <div class="stapel">${titel('Rikkus Mischungen')}
    <p class="leise">Rikkus Ekstase heißt Basteln und macht aus zwei Items einen Effekt. Die Reihenfolge ist egal, beide Items werden verbraucht.</p>
    <div id="mischliste" class="stapel">${liste()}</div></div>`;
}

/* ---------- Zwei Items mischen ---------- */
const auswahlfeld = (nr) => `<label class="feld"><span>${nr + 1}. Item</span><select data-wahl="${nr}">
  <option value="">Bitte wählen</option>
  ${m.bereiche.map((b) => `<optgroup label="${esc(b.name)}">${m.items.slice(b.von, b.bis).map((it, k) => `<option value="${b.von + k}"${String(wahl[nr]) === String(b.von + k) ? ' selected' : ''}>${esc(it.name)}</option>`).join('')}</optgroup>`).join('')}
  </select></label>`;

function mischergebnis() {
  const [a, b] = wahl;
  if (a === '' && b === '') return '<p class="leer">Wähl zwei Items, dann steht hier das Ergebnis. Mit nur einem Item siehst du alles, was damit möglich ist.</p>';
  if (a !== '' && b !== '') {
    const e = m.ergebnisse[ergebnis(m, +a, +b)];
    const buch = strittig.get(schluessel(+a, +b));
    return `<section class="fenster"><div class="fenster-kopf"><h2>${esc(e.name)}</h2><span class="stand wort">${esc(m.gruppen.find((g) => g.id === e.gruppe).name)}</span></div>
      <div class="fenster-inhalt"><p>${esc(e.wirkung)}</p><p class="leise">Auf Englisch: ${esc(e.en)}</p>
      ${buch === undefined ? '' : `<p class="hinweis">${symbol('achtung')}<span>Hier sind sich die Quellen uneinig. Laut Lösungsbuch kommt ${esc(m.ergebnisse[buch].name)} heraus.</span></p>`}</div></section>`;
  }
  const eins = +(a === '' ? b : a);
  const nach = new Map();
  for (let i = 0; i < m.items.length; i++) {
    const e = ergebnis(m, eins, i);
    nach.set(e, [...(nach.get(e) || []), i]);
  }
  return `<section class="fenster"><div class="fenster-kopf"><h2>Mit ${item(eins)}</h2><span class="stand wort">${nach.size} Ergebnisse</span></div>
    <ul class="zeilen zwei">${[...nach].sort((x, y) => x[0] - y[0]).map(([e, mit]) => `<li class="mischung"><h3>${esc(m.ergebnisse[e].name)}</h3><p>${esc(m.ergebnisse[e].wirkung)}</p>
      <p class="mit"><b>Dazu:</b> ${mit.map((i) => item(i) + (strittig.has(schluessel(eins, i)) ? ' (unsicher)' : '')).join(', ')}</p></li>`).join('')}</ul></section>`;
}

// Kurze Ansage für Vorleseprogramme, damit nicht die ganze Liste vorgelesen wird.
function ansage() {
  const gewaehlt = wahl.filter((w) => w !== '').map(Number);
  if (gewaehlt.length === 2) return `Ergebnis: ${m.ergebnisse[ergebnis(m, ...gewaehlt)].name}`;
  return gewaehlt.length ? `${new Set(m.items.map((_, i) => ergebnis(m, gewaehlt[0], i))).size} Ergebnisse mit ${m.items[gewaehlt[0]].name}` : '';
}

export function zeigeMischen() {
  if (!m) return fehlt('Zwei Items mischen');
  return `${titel('Zwei Items mischen')}
    <div class="felder">${auswahlfeld(0)}${auswahlfeld(1)}</div>
    <div class="knoepfe"><button class="knopf" data-t="leeren">Auswahl leeren</button></div>
    <p id="ansage" class="unsichtbar" role="status"></p>
    <div id="mischergebnis" class="stapel">${mischergebnis()}</div>`;
}

/* ---------- Bedienung ---------- */
// Gibt true zurück, wenn die Seite neu gezeichnet werden soll.
export function klick(t, id) {
  if (t === 'gruppe') { gruppe = id; suche = ''; window.scrollTo(0, 0); return true; }
  if (t === 'rezepte') { offen.has(+id) ? offen.delete(+id) : offen.add(+id); return true; }
  if (t === 'leeren') { wahl = ['', '']; merken('basteln-wahl', wahl); return true; }
  return false;
}
export const sucheLeeren = () => { suche = ''; };
document.addEventListener('input', (e) => {
  if (e.target.id !== 'mischsuche') return;
  suche = e.target.value.trim();
  // Nur die Liste tauschen, damit die Tastatur offen bleibt.
  $('#mischliste').innerHTML = liste();
  document.querySelectorAll('.auswahl button').forEach((b) => b.setAttribute('aria-pressed', !suche && b.dataset.id === gruppe));
});
document.addEventListener('change', (e) => {
  const nr = e.target.dataset?.wahl;
  if (nr === undefined) return;
  wahl[nr] = e.target.value;
  merken('basteln-wahl', wahl);
  $('#mischergebnis').innerHTML = mischergebnis();
  $('#ansage').textContent = ansage();
});
