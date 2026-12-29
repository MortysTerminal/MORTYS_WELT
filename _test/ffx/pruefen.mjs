// Prüft Listen, Mischungen, Solaris-Waffen, Speicher und Code. Start im Repo: node _test/ffx/pruefen.mjs
// Der Ordner beginnt mit einem Unterstrich, damit GitHub Pages ihn nicht veröffentlicht.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const wurzel = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../ffx');
const d = JSON.parse(fs.readFileSync(path.join(wurzel, 'daten.json'), 'utf8'));

// 1. Liste
const jeGebiet = { besaid: 3, kilika: 4, mihen: 8, fungus: 7, djose: 7, donnersteppe: 8, macalania: 10, bikanel: 6, 'stille-ebene': 9, grotte: 9, gagazet: 12, sin: 9, omega: 10 };
const jeArt = { wolf: [7, 3], echse: [7, 3], geier: [3, 4], biene: [4, 4], daemon: [3, 4], auge: [5, 4], pudding: [6, 3], teilchen: [7, 3], panzer: [6, 3], drache: [5, 4], pilz: [3, 5], bomber: [3, 5], horntier: [3, 5], gigant: [3, 10] };
assert.equal(d.monster.length, 102);
assert.equal(new Set(d.monster.map((m) => m.id)).size, 102);
assert.equal(d.gebiete.length, 13);
assert.equal(d.arten.length, 14);
assert.equal(d.spezial.length, 8);
for (const g of d.gebiete) assert.equal(d.monster.filter((m) => m.gebiet === g.id).length, jeGebiet[g.id], g.name);
for (const a of d.arten) assert.deepEqual([d.monster.filter((m) => m.art === a.id).length, a.ziel], jeArt[a.id], a.name);
for (const m of d.monster) assert.ok(jeGebiet[m.gebiet] && (!m.art || jeArt[m.art]), m.name);
for (const s of d.spezial) for (const id of s.regel.ids || []) assert.ok(d.monster.some((m) => m.id === id), id);
console.log('Liste: 102 Monster, 13 Gebiete, 14 Arten, 8 Spezialzüchtungen');

// 2. Mischungen
globalThis.document = { addEventListener() {} }; // basteln.js meldet beim Laden seine Bedienung an
const { ergebnis, buendeln, vorbereiten, zeigeErgebnisse, zeigeMischen } = await import(`${wurzel}/basteln.js`);
const x = JSON.parse(fs.readFileSync(path.join(wurzel, 'mischungen.json'), 'utf8'));
const nr = (name) => { const i = x.items.findIndex((it) => it.name === name); assert.ok(i >= 0, name); return i; };
const mix = (a, b) => x.ergebnisse[ergebnis(x, nr(a), nr(b))].name;
assert.equal(x.items.length, 112);
assert.equal(x.ergebnisse.length, 64);
assert.equal(new Set(x.ergebnisse.map((e) => e.name)).size, 64);
assert.equal(x.tabelle.length, 112);
x.tabelle.forEach((zeile, i) => assert.equal(zeile.length, 112 - i, `Zeile ${i}`));
// Schützt vor versehentlichen Änderungen. Nach einer gewollten Korrektur den neuen Wert aus der Fehlermeldung eintragen.
assert.equal(createHash('sha256').update(x.tabelle.join('\n')).digest('hex'), 'e81a9c1c130a67a487591b0dfe77cdf2abe69584d42f7c291e4fac23195ce10c', 'Mischungstabelle geändert');
assert.equal(x.unsicher.length, 34);
assert.deepEqual(x.bereiche.flatMap((b) => [b.von, b.bis]), [0, 22, 22, 56, 56, 64, 64, 70, 70, 100, 100, 112]);
for (const e of x.ergebnisse) {
  assert.ok(x.gruppen.some((g) => g.id === e.gruppe) && e.tipps.length, e.name);
  for (const [a, b] of e.tipps) {
    assert.equal(x.ergebnisse[ergebnis(x, a, b)], e, `Tipp für ${e.name}`);
    assert.ok(!x.unsicher.some(([c, f]) => c === Math.min(a, b) && f === Math.max(a, b)), `Unsicherer Tipp für ${e.name}`);
  }
}
for (const [a, b, buch] of x.unsicher) assert.ok(a <= b && ergebnis(x, a, b) !== buch);
// Stichproben, die mehrere Quellen unabhängig voneinander nennen. Die Reihenfolge der Items darf egal sein.
for (const [a, b, name] of [['Gigantenflügel', 'Gigantenflügel', 'Quartett 99'], ['Weltkarte', 'Chocobo-Daune', 'Infusion'], ['Handgranate', 'Heilquelle', 'Infusion'], ['Heilquelle', 'Tor der Zukunft', 'Unfallschutz'], ['Hi-Potion', 'Lv. 1 Sphäropass', 'Final-Elixier'], ['Lv. 1 Sphäropass', 'Hi-Potion', 'Final-Elixier'], ['Amulett', 'Amulett', 'Exzentrequilla'], ['Himmelsstein', 'Lichtstein', 'Supernova'], ['Heilquelle', 'Heilquelle', 'Ultra-Exall'], ['Weltkarte', 'Weltkarte', 'Granatwerfer'], ['Bomber-Splitter', 'Bomber-Splitter', 'Feuersturm'], ['Handgranate', 'Handgranate', 'Wasserfall']]) assert.equal(mix(a, b), name, `${a} + ${b}`);
assert.match(zeigeErgebnisse(), /nicht geladen/); // ohne Daten nur ein Hinweis, kein Absturz
vorbereiten(x);
const seiteErgebnisse = zeigeErgebnisse();
for (const e of x.ergebnisse) assert.ok(seiteErgebnisse.includes(`<h3>${e.name}</h3>`), e.name);
assert.equal([...seiteErgebnisse.matchAll(/Alle ([\d.]+) Kombinationen/g)].reduce((s, t) => s + Number(t[1].replace('.', '')), 0), 6328 - 34);
assert.equal([...zeigeMischen().matchAll(/<option value="\d+"/g)].length, 224);
for (const name of ['app.js', 'basteln.js', 'hilfen.js', 'speicher.js', 'waffen.js', 'effekte.js', 'sw.js']) execFileSync(process.execPath, ['--check', path.join(wurzel, name)]);
const jeErgebnis = x.ergebnisse.map(() => []);
for (let a = 0; a < 112; a++) for (let b = a; b < 112; b++) jeErgebnis[ergebnis(x, a, b)].push(`${a}|${b}`);
assert.equal(jeErgebnis.flat().length, 6328);
for (const paare of jeErgebnis) {
  const wieder = new Set();
  for (const [l, r] of buendeln(paare.map((p) => p.split('|').map(Number)))) for (const a of l) for (const b of r) wieder.add(a <= b ? `${a}|${b}` : `${b}|${a}`);
  assert.deepEqual([...wieder].sort(), [...paare].sort());
}
console.log('Mischungen: 64 Ergebnisse, 112 Items, 6.328 Kombinationen, 34 davon mit uneinigen Quellen');

// 3. Solaris-Waffen
const w = JSON.parse(fs.readFileSync(path.join(wurzel, 'waffen.json'), 'utf8'));
assert.equal(w.waffen.length, 7);
assert.equal(w.spiegel.length, 4);
for (const x of w.waffen) {
  assert.deepEqual(x.teile.map((t) => t.art), ['Waffe', 'Marke', 'Siegel'], x.name);
  assert.equal(x.kann.length, 4, x.name);
  for (const t of x.teile) {
    if (t.feld) assert.ok(d.extras.some((e) => e.id === t.id), t.id); // hängt an der Monsterfarm
    if (t.gebiet) assert.ok(jeGebiet[t.gebiet], t.gebiet);
  }
}
console.log('Solaris-Waffen: 7 Waffen mit Marke und Siegel, 4 Schritte zum Spiegel');

// 4. Speicher mit nachgebautem Browserspeicher
const lager = new Map();
let voll = false;
globalThis.localStorage = {
  getItem: (k) => lager.get(k) ?? null,
  setItem: (k, v) => { if (voll) throw new Error('voll'); lager.set(k, v); },
  removeItem: (k) => lager.delete(k),
};
const sp = await import(`${wurzel}/speicher.js`);
sp.einrichten(d, w);
const ids = sp.alleIds();
assert.deepEqual(Object.values(ids).map((l) => l.length), [102, 35, 37, 23]);
for (const l of Object.values(ids)) assert.equal(new Set(l).size, l.length);
// Alte Codes hängen an dieser Reihenfolge. Neue Einträge nur hinten anfügen und dann den Wert erneuern.
assert.equal(createHash('sha256').update(JSON.stringify(ids)).digest('hex').slice(0, 16), '9dedaccd8fc7b8c7', 'Reihenfolge geändert, alte Codes würden falsch gelesen');

assert.ok(sp.istLeer(sp.laden()));
sp.aendern('gefangen', 'dingo', 3);
sp.aendern('besiegt', 'g-besaid', true);
sp.aendern('waffen', 'tidus-marke', true);
for (const [f, id, wert] of [['gefangen', 'dingo2', 1], ['__proto__', 'x', true], ['waffen', 'x-nirvana', true]]) sp.aendern(f, id, wert);
let s = sp.laden();
assert.deepEqual([s.gefangen, s.besiegt, s.abgeholt, s.waffen], [{ dingo: 3 }, { 'g-besaid': true }, {}, { 'tidus-marke': true }]);
sp.aendern('gefangen', 'dingo', 0);
assert.deepEqual(sp.laden().gefangen, {});
sp.aendern('gefangen', 'dingo', 3);
for (const k of lager.keys()) assert.ok(k.startsWith('ffx-helfer:'), k);

// Ältere Sicherung ohne Waffen, mit Müll dazwischen
const alt = sp.bereinigen({ version: 1, gefangen: { dingo: 10, skoll: 11, kondorgeier: '3', x: 1 }, besiegt: { 'g-besaid': 1, 'a-wolf': true }, abgeholt: null });
assert.deepEqual([alt.gefangen, alt.besiegt, alt.abgeholt, alt.waffen], [{ dingo: 10 }, { 'a-wolf': true }, {}, {}]);
for (const kaputt of [null, 1, 'x', [], {}, { gefangen: 1 }]) assert.equal(sp.bereinigen(kaputt), null);

// Code: zufällige Stände müssen unverändert wieder herauskommen
const inhalt = (x) => [x.gefangen, x.besiegt, x.abgeholt, x.waffen];
for (let runde = 0; runde < 500; runde++) {
  const z = sp.leer();
  for (const id of ids.gefangen) { const n = Math.floor(Math.random() * 11); if (n) z.gefangen[id] = n; }
  for (const f of ['besiegt', 'abgeholt', 'waffen']) for (const id of ids[f]) if (Math.random() < 0.5) z[f][id] = true;
  const code = sp.alsCode(z);
  assert.ok(code.length < 160);
  assert.deepEqual(inhalt(sp.ausCode(`  ${code.slice(0, 50)}\n${code.slice(50)} `)), inhalt(z));
  assert.equal(sp.ausCode(code.slice(0, -1)), null);
  const stelle = 5 + Math.floor(Math.random() * 100);
  assert.equal(sp.ausCode(code.slice(0, stelle) + (code[stelle] === '1' ? '2' : '1') + code.slice(stelle + 1)), null);
}
const mitFang = sp.leer();
mitFang.gefangen.dingo = 4;
const muster = sp.alsCode(mitFang);
for (const text of [`https://example.org/ffx/#stand=${muster}`, `Hier mein Stand: ${muster}\nViel Spaß!`]) assert.equal(sp.ausCode(text)?.gefangen.dingo, 4);
for (const kaputt of [`https://example.org/ffx/#stand=${muster.slice(0, 90)}`, '', 'FFX1', 'MW1:abc', 'FFX1.....', null]) assert.equal(sp.ausCode(kaputt), null);

// Ersetzen lässt sich rückgängig machen, auch nach doppeltem Zurücksetzen
sp.ersetzen(sp.leer());
sp.ersetzen(sp.leer());
assert.ok(sp.istLeer(sp.laden()));
sp.zurueckholen();
assert.equal(sp.laden().gefangen.dingo, 3);
assert.equal(sp.vorher(), null);
// Zurückholen tauscht, der neuere Stand geht dabei nicht verloren
sp.ersetzen(sp.leer());
sp.aendern('gefangen', 'dingo', 7);
sp.zurueckholen();
assert.deepEqual([sp.laden().gefangen.dingo, sp.vorher().gefangen.dingo], [3, 7]);
// Denselben Stand zweimal übernehmen darf die Kopie des alten nicht überschreiben
const gleicher = { ...sp.leer(), gefangen: { skoll: 2, dingo: 3 } };
sp.ersetzen({ ...sp.leer(), gefangen: { dingo: 9 } });
sp.ersetzen(gleicher);
sp.ersetzen(gleicher);
assert.deepEqual(sp.vorher().gefangen, { dingo: 9 });
sp.ersetzen({ ...sp.leer(), gefangen: { dingo: 3 } });
// Einträge aus einer neueren Fassung überstehen eine Änderung in der alten
const neuer = JSON.parse(lager.get('ffx-helfer:stand'));
neuer.waffen['neue-waffe'] = true;
neuer.neuesFeld = { a: 1 };
lager.set('ffx-helfer:stand', JSON.stringify(neuer));
sp.aendern('gefangen', 'dingo', 5);
const danach = JSON.parse(lager.get('ffx-helfer:stand'));
assert.deepEqual([danach.gefangen.dingo, danach.waffen['neue-waffe'], danach.neuesFeld], [5, true, { a: 1 }]);

// Beschädigter und gesperrter Browserspeicher
lager.set('ffx-helfer:stand', '{kaputt');
assert.ok(sp.istLeer(sp.laden()));
voll = true;
sp.aendern('gefangen', 'dingo', 2);
assert.equal(sp.dauerhaft(), false);
assert.equal(sp.laden().gefangen.dingo, 2);
// Ein anderes Fenster speichert inzwischen etwas, das darf danach nicht fehlen
lager.set('ffx-helfer:stand', JSON.stringify({ gefangen: { skoll: 6 } }));
voll = false;
sp.aendern('gefangen', 'kondorgeier', 4);
assert.equal(sp.dauerhaft(), true);
assert.deepEqual(sp.laden().gefangen, { dingo: 2, kondorgeier: 4, skoll: 6 });
console.log('Speicher: Ändern, Sicherung, Code, Rückgängig und Notbetrieb funktionieren');

// 5. Offline-Liste: Jede Datei muss da sein, und keine darf fehlen
const sw = fs.readFileSync(path.join(wurzel, 'sw.js'), 'utf8');
const liste = [...sw.match(/DATEIEN = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
for (const datei of liste) assert.ok(fs.existsSync(path.join(wurzel, datei)), datei);
for (const datei of fs.readdirSync(wurzel, { recursive: true })) {
  if (fs.statSync(path.join(wurzel, datei)).isDirectory() || /(^|\/)\.|\.txt$|^sw\.js$|^index\.html$/.test(datei)) continue;
  assert.ok(liste.includes(datei), `${datei} fehlt in sw.js`);
}
const summe = createHash('sha256').update(sw.replace(/KENNUNG = '[^']*'/, '')); // auch eine Änderung nur an sw.js braucht ein neues Lager
for (const datei of liste.map((x) => (x === './' ? 'index.html' : x)).sort()) summe.update(datei).update(fs.readFileSync(path.join(wurzel, datei)));
const kennung = summe.digest('hex').slice(0, 10);
if (process.argv.includes('--kennung')) fs.writeFileSync(path.join(wurzel, 'sw.js'), sw.replace(/KENNUNG = '[^']*'/, `KENNUNG = '${kennung}'`));
else assert.ok(sw.includes(`KENNUNG = '${kennung}'`), 'Dateien geändert: node _test/ffx/pruefen.mjs --kennung ausführen');
console.log('Offline: alle Dateien stehen in sw.js, Kennung passt');
console.log('Alles in Ordnung');
