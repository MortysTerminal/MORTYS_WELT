// Menü, Monsterfarm und Seitenwechsel. Der Fortschritt läuft über speicher.js und bleibt im Browser.
import { $, esc, zahl, glatt, merken, erinnern, symbol, titel, raster, breit, VORSATZ } from './hilfen.js';
import * as speicher from './speicher.js';
import * as basteln from './basteln.js';
import * as waffen from './waffen.js';

let d;
let stand = speicher.leer();
let gebietId = erinnern('gebiet', 'stille-ebene');
let suche = '';
let zuletzt = null; // Monster, dessen Sphäre gerade aufleuchten soll
const offen = new Set();

/* ---------- Auswertung ---------- */
const n = (id) => stand.gefangen[id] || 0;
const mitglieder = {};
const zaehle = (liste, ziel) => liste.filter((m) => n(m.id) >= ziel).length;
const gebietFertig = (g) => zaehle(mitglieder[g.id], 1) === mitglieder[g.id].length;
const artFertig = (a) => zaehle(mitglieder[a.id], a.ziel) === mitglieder[a.id].length;

function fortschritt(regel) {
  const gebiete = d.gebiete.filter(gebietFertig).length;
  const arten = d.arten.filter(artFertig).length;
  switch (regel.typ) {
    case 'gebiete': return [Math.min(gebiete, regel.ziel), regel.ziel, 'Gebieten'];
    case 'arten': return [Math.min(arten, regel.ziel), regel.ziel, 'Arten'];
    case 'sammlungen': return [Math.min(gebiete + arten, regel.ziel), regel.ziel, 'Züchtungen'];
    case 'gebiet': return [zaehle(mitglieder[regel.id], 1), mitglieder[regel.id].length, 'Monstern'];
    case 'alle': return [zaehle(d.monster, regel.ziel), d.monster.length, 'Monstern'];
    case 'monster': return [zaehle(d.monster.filter((m) => regel.ids.includes(m.id)), regel.ziel), regel.ids.length, 'Monstern'];
    case 'deus': {
      const andere = alleZuchten().filter((z) => z.id !== 's-deus');
      return [zaehle(d.monster, 10) + andere.filter((z) => stand.besiegt[z.id]).length, d.monster.length + andere.length, 'Schritten'];
    }
  }
}
const erfuellt = (regel) => { const [ist, soll] = fortschritt(regel); return ist >= soll; };

const alleZuchten = () => [
  ...d.gebiete.map((g) => ({ ...g.zucht, fertig: () => gebietFertig(g) })),
  ...d.arten.map((a) => ({ ...a.zucht, fertig: () => artFertig(a) })),
  ...d.spezial.map((s) => ({ ...s, fertig: () => erfuellt(s.regel) })),
];
const beute = (b) => (b.anzahl === 1 ? b.item : `${b.anzahlText || b.anzahl} × ${b.item}`);

/* ---------- Bausteine ---------- */
function monsterZeile(m, imArtBlock = false) {
  const ist = n(m.id);
  const art = d.arten.find((a) => a.id === m.art);
  const gebiet = d.gebiete.find((g) => g.id === m.gebiet);
  const ziele = [1, art?.ziel, 10];
  const sphaeren = Array.from({ length: 10 }, (_, i) => {
    const k = [i < ist && 'an', ziele.includes(i + 1) && 'ziel', zuletzt === m.id && i === ist - 1 && 'neu'].filter(Boolean).join(' ');
    return `<i class="${k}"></i>`;
  }).join('');
  let zweck = '';
  if (imArtBlock) zweck = esc(gebiet.name);
  else if (art) zweck = ist >= art.ziel ? `<span class="erreicht">Genug für ${esc(art.zucht.name)}</span>` : `${art.ziel} für ${esc(art.zucht.name)}`;
  if (suche && !imArtBlock) zweck = `${esc(gebiet.name)}${zweck ? `, ${zweck}` : ''}`;
  return `<li class="monster${ist >= 10 ? ' voll' : ''}">
    <div><b>${esc(m.name)}</b>${zweck ? `<p>${zweck}</p>` : ''}${m.hinweis ? `<p>${esc(m.hinweis)}</p>` : ''}</div>
    <div class="zaehler">
      <button class="minus" data-t="minus" data-id="${m.id}" aria-label="${esc(m.name)}: eins weniger"${ist ? '' : ' disabled'}>${symbol('minus')}</button>
      <output aria-label="${ist} gefangen">${ist}</output>
      <button class="plus" data-t="plus" data-id="${m.id}" data-sakuga="tap" aria-label="${ist >= 10 ? `${esc(m.name)}: vollständig` : `${esc(m.name)}: eins mehr`}"${ist >= 10 ? ' disabled' : ''}>${symbol(ist >= 10 ? 'haken' : 'plus')}</button>
    </div>
    <div class="sphaeren" aria-hidden="true">${sphaeren}</div>
  </li>`;
}

const haken = (id) => `<div class="haken">
  <button data-t="abgeholt" data-id="${id}" aria-pressed="${!!stand.abgeholt[id]}">${stand.abgeholt[id] ? symbol('haken') : ''}Abgeholt</button>
  <button data-t="besiegt" data-id="${id}" aria-pressed="${!!stand.besiegt[id]}">${stand.besiegt[id] ? symbol('haken') : ''}Besiegt</button></div>`;
const status = (fertig, text) => `<span class="stand${fertig ? ' fertig' : ''}">${fertig ? `${symbol('haken')} Geschafft` : text}</span>`;
const balken = (ist, soll) => `<div class="balken"><i style="width:${(ist / soll) * 100}%"></i></div>`;

/* ---------- Ansichten ---------- */
const gefangen = () => d.monster.reduce((s, m) => s + n(m.id), 0);
const karte = (adresse, bild, name, inhalt) => `<a class="fenster" href="${adresse}" data-sakuga="tap"><div class="fenster-kopf">${symbol(bild)}<h2>${name}</h2>${symbol('pfeil')}</div><div class="fenster-inhalt">${inhalt}</div></a>`;

// Safari darf gespeicherte Daten nach sieben Tagen ohne Besuch löschen, auf dem Home-Bildschirm nicht.
const installiert = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const safari = navigator.vendor?.startsWith('Apple') && !installiert;

function zeigeMenue() {
  const summe = gefangen();
  const soll = d.monster.length * d.maxFang;
  const bereit = alleZuchten().filter((z) => z.fertig() && !stand.abgeholt[z.id]).length;
  const [teile, alleTeile] = waffen.teileZahl(stand);
  return `<div class="menue">
    <header><h1 class="titel">FFX-<em>Helfer</em></h1><p>Dein Begleiter für Final Fantasy X, griffbereit neben dem Spielen.</p></header>
    ${safari && !erinnern('hinweis-safari', false) ? `<div class="hinweis">${symbol('achtung')}<div><p>Safari kann deinen Fortschritt löschen, wenn du die Seite länger nicht besuchst. Leg sie am besten gleich auf den Home-Bildschirm.</p><p class="knoepfe"><a class="textknopf" href="#mehr/sichern">So geht das</a><button class="textknopf" data-t="hinweis-weg">Verstanden</button></p></div></div>` : ''}
    <nav class="karten" aria-label="Hauptmenü">
      ${karte(`#farm/${ziel('farm')}`, 'kaefig', 'Monsterfarm', `<p>Fänge zählen und sehen, was für die nächste Züchtung fehlt.</p>${balken(summe, soll)}
        <p class="leise">${zahl(summe)} von ${zahl(soll)} gefangen${bereit ? `, ${bereit === 1 ? '1 Belohnung liegt' : `${bereit} Belohnungen liegen`} bereit` : ''}</p>`)}
      ${karte(`#waffen/${ziel('waffen')}`, 'schwert', 'Solaris-Waffen', `<p>Wo die sieben stärksten Waffen mit Marke und Siegel zu finden sind.</p>${balken(teile, alleTeile)}
        <p class="leise">${teile} von ${alleTeile} Teilen gefunden</p>`)}
      ${karte(`#basteln/${ziel('basteln')}`, 'kolben', 'Rikkus Mischungen', `<p>Was beim Basteln aus zwei Items wird, und welche Items du für einen Effekt brauchst.</p>
        <p class="leise">64 Ergebnisse aus 112 Items</p>`)}
    </nav>
    <footer><p class="knoepfe"><a class="textknopf" href="#mehr/sichern">Fortschritt sichern</a><a class="textknopf" href="#mehr/info">Über die App und Datenschutz</a></p>
      <a class="marke" href="/"><img src="mortys-welt.svg" alt="" width="32" height="32"> Mortys Welt</a></footer></div>`;
}

function zeigeGebiete() {
  const g = d.gebiete.find((x) => x.id === gebietId) || d.gebiete[0];
  const auswahl = d.gebiete.map((x) => {
    const liste = mitglieder[x.id];
    return `<button data-t="gebiet" data-id="${x.id}" aria-pressed="${x === g && !suche}">${esc(x.name)}<small>${gebietFertig(x) ? `${symbol('haken')} ` : ''}${zaehle(liste, 1)} von ${liste.length}</small></button>`;
  }).join('');
  return `<div class="kopf">
    <div class="suche"><input id="suche" type="search" placeholder="Monster suchen" aria-label="Monster suchen" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(suche)}"></div>
    <div class="auswahl" role="group" aria-label="Gebiet wählen">${auswahl}</div></div>
    <div id="gebiet" class="stapel">${gebietInhalt(g)}</div>`;
}
function gebietInhalt(g) {
  if (suche) {
    const s = glatt(suche);
    const treffer = d.monster.filter((m) => glatt(m.name).includes(s) || glatt(m.en).includes(s));
    return titel('Suchergebnisse') + (treffer.length ? `<div class="fenster"><ul class="zeilen zwei">${treffer.map((m) => monsterZeile(m)).join('')}</ul></div>` : `<p class="leer">Kein fangbares Monster heißt so. Gesucht wird in den deutschen und englischen Namen.</p>`);
  }
  const liste = mitglieder[g.id];
  const da = zaehle(liste, 1);
  const fertig = da === liste.length;
  return `${titel(esc(g.name))}
    <section class="fenster"><div class="fenster-kopf"><h2>${esc(g.zucht.name)}</h2>${status(fertig, `${da} von ${liste.length}`)}</div>
      <div class="fenster-inhalt"><p>${fertig ? 'Alle Monster hier sind gefangen, die Züchtung steht bereit.' : 'Fang hier jedes Monster einmal, dann wird diese Züchtung freigeschaltet.'}</p>
      <p>Belohnung: <b class="beute">${esc(beute(g.zucht.belohnung))}</b></p>
      ${g.notiz ? `<p class="leise">${esc(g.notiz)}</p>` : ''}
      ${fertig ? haken(g.zucht.id) : ''}</div></section>
    <section class="fenster" aria-label="Monster"><ul class="zeilen zwei">${liste.map((m) => monsterZeile(m)).join('')}</ul></section>`;
}

function zeigeArten() {
  return `<div class="stapel">${titel('Artensammlung')}<p class="leise">Fang von jeder Art genug, egal in welchem Gebiet. Tippe eine Art an, um die Monster zu sehen.</p>` +
    raster(d.arten.map((a) => {
      const liste = mitglieder[a.id];
      const fertig = artFertig(a);
      const auf = offen.has(a.id);
      return `<section class="fenster"><h2><button class="fenster-kopf${auf ? ' auf' : ''}" data-t="klappen" data-id="${a.id}" aria-expanded="${auf}"><span>${esc(a.zucht.name)}</span>${status(fertig, `${zaehle(liste, a.ziel)} von ${liste.length}`)}${symbol('auf')}</button></h2>
        <div class="fenster-inhalt"><p>Alle ${esc(a.mehrzahl)} je ${a.ziel}-mal fangen.</p><p>Belohnung: <b class="beute">${esc(beute(a.zucht.belohnung))}</b></p>
        ${a.notiz && auf ? `<p class="leise">${esc(a.notiz)}</p>` : ''}${fertig ? haken(a.zucht.id) : ''}</div>
        ${auf ? `<ul class="zeilen trenner">${liste.map((m) => monsterZeile(m, true)).join('')}</ul>` : ''}</section>`;
    })) + '</div>';
}

function regelBlock(s, mitBesiegt) {
  const [ist, soll, was] = fortschritt(s.regel);
  const fertig = ist >= soll;
  return `<section class="fenster"><div class="fenster-kopf"><h2>${esc(s.name)}</h2>${status(fertig, `${zahl(ist)} von ${zahl(soll)}`)}</div>
    <div class="fenster-inhalt"><p>${esc(s.bedingung)}</p>
    ${s.belohnung ? `<p>Belohnung: <b class="beute">${esc(beute(s.belohnung))}</b></p>` : ''}
    ${fertig ? '' : `${balken(ist, soll)}<p class="leise">${zahl(ist)} von ${zahl(soll)} ${was}</p>`}
    ${s.notiz ? `<p class="leise">${esc(s.notiz)}</p>` : ''}
    ${fertig ? (mitBesiegt ? haken(s.id) : `<div class="haken"><button data-t="abgeholt" data-id="${s.id}" aria-pressed="${!!stand.abgeholt[s.id]}">${stand.abgeholt[s.id] ? symbol('haken') : ''}Abgeholt</button></div>`) : ''}</div></section>`;
}
const zeigeSpezial = () => `<div class="stapel">${titel('Spezialzüchtungen')}<p class="leise">Die stärksten Gegner der Farm. Für Deus musst du alle anderen Züchtungen einmal besiegt haben, deshalb gibt es überall den Knopf Besiegt.</p>` +
  raster(d.spezial.map((s) => regelBlock(s, true))) + '</div>';

function zeigeUeberblick() {
  const summe = gefangen();
  const soll = d.monster.length * d.maxFang;
  const abholbar = alleZuchten().filter((z) => z.fertig() && !stand.abgeholt[z.id]);
  const zuchten = alleZuchten();
  return `<div class="stapel">${titel('Überblick')}${raster([
    `<section class="fenster"><div class="fenster-kopf"><h2>Fortschritt</h2><span class="stand">${zahl(summe)} von ${zahl(soll)}</span></div>
      <div class="fenster-inhalt">${balken(summe, soll)}
      <p>${zuchten.filter((z) => z.fertig()).length} von ${zuchten.length} Züchtungen freigeschaltet, ${zuchten.filter((z) => stand.besiegt[z.id]).length} besiegt.</p></div></section>`,
    `<section class="fenster"><div class="fenster-kopf"><h2>Belohnungen zum Abholen</h2><span class="stand">${abholbar.length}</span></div>
      ${abholbar.length ? `<ul class="liste">${abholbar.map((z) => `<li><span><b class="beute">${esc(beute(z.belohnung))}</b><br>${esc(z.name)}</span><button class="knopf" data-t="abgeholt" data-id="${z.id}">Abgeholt</button></li>`).join('')}</ul>` : `<div class="fenster-inhalt"><p class="leise">Gerade liegt nichts bereit. Sobald du eine Sammlung abschließt, steht die Belohnung hier.</p></div>`}</section>`,
    ...d.extras.map((x) => regelBlock(x, false)),
    `<section class="fenster"><div class="fenster-kopf"><h2>Gut zu wissen</h2></div>
      <ul class="tipps">
      <li>Gefangen wird nur, wenn der letzte Schlag mit einer Käfig-Waffe trifft. Die verkauft der Besitzer der Farm.</li>
      <li>Von jedem Item passen 99 Stück ins Inventar. Verbrauch deinen Vorrat, bevor du 99 Stück abholst, sonst verfällt der Rest.</li>
      <li>Der erste Kampf gegen eine Züchtung ist gratis. Danach kosten Gebiete ${zahl(d.kosten.gebiet)}, Arten ${zahl(d.kosten.art)}, Spezial ${zahl(d.kosten.spezial)} und Deus ${zahl(d.kosten.deus)} Gil.</li>
      <li>Die Ringe um die Punkte zeigen die Ziele: 1-mal fürs Gebiet, 3- bis 10-mal für die Art, 10-mal für Deus.</li>
      </ul></section>`,
    `<section class="fenster"><div class="fenster-kopf"><h2>Fortschritt sichern</h2></div>
      <div class="fenster-inhalt"><p>Nimm deinen Stand auf ein anderes Gerät mit oder leg dir eine Sicherung an.</p><div class="knoepfe"><a class="knopf" href="#mehr/sichern">Zur Sicherung</a></div></div></section>`,
  ])}</div>`;
}

/* ---------- Sichern und Info ---------- */
let installieren = null; // Angebot des Browsers, die App zu installieren
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installieren = e; if (d && seite()[1] === 'sichern') zeichnen(); });

function zeigeSichern() {
  const zuletztGesichert = erinnern('gesichert', null);
  return `<div class="stapel">${titel('Fortschritt sichern')}
    <p class="leise">Gespeichert wird automatisch bei jedem Tippen, und zwar nur in diesem Browser auf diesem Gerät.</p>
    ${raster([
    `<section class="fenster"><div class="fenster-kopf"><h2>Auf ein anderes Gerät</h2></div>
      <div class="fenster-inhalt"><p>Kopiere den Code und füge ihn auf dem anderen Gerät hier wieder ein.</p>
      <div class="knoepfe"><button class="knopf haupt" data-t="code-kopieren" data-sakuga="tap">Code kopieren</button></div>
      <textarea id="code-aus" readonly hidden rows="4" aria-label="Dein Code"></textarea>
      <label class="feld"><span>Code von einem anderen Gerät</span><textarea id="code-ein" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="FFX1..."></textarea></label>
      <div class="knoepfe"><button class="knopf" data-t="code-einspielen">Code übernehmen</button></div></div></section>`,
    `<section class="fenster"><div class="fenster-kopf"><h2>Als Datei</h2></div>
      <div class="fenster-inhalt"><p>Eine Datei hilft dir, falls der Browser seine Daten verliert.</p>
      <div class="knoepfe"><button class="knopf" data-t="datei-laden">Sicherung laden</button>
      <label class="knopf">Sicherung einspielen<input id="einspielen" type="file" accept="application/json,.json"></label></div>
      <p class="leise">${zuletztGesichert ? `Zuletzt gesichert am ${new Date(zuletztGesichert).toLocaleDateString('de-DE')}.` : 'Du hast noch keine Sicherung gemacht.'}</p></div></section>`,
    installiert ? '' : `<section class="fenster"><div class="fenster-kopf"><h2>Auf den Home-Bildschirm</h2></div>
      <div class="fenster-inhalt"><p>Dann startet der FFX-Helfer wie eine App und läuft auch ohne Internet.</p>
      ${installieren ? '<div class="knoepfe"><button class="knopf" data-t="installieren">App installieren</button></div>' : '<p>Am iPhone tippst du in Safari auf Teilen und dann auf Zum Home-Bildschirm. Unter Android steht im Menü von Chrome der Punkt Zum Startbildschirm hinzufügen.</p>'}
      ${safari ? '<p class="leise">Safari kann den Fortschritt einer Webseite löschen, wenn du sie sieben Tage lang nicht benutzt. Auf dem Home-Bildschirm passiert das nicht. Dort fängt die App leer an, also kopiere vorher den Code.</p>' : ''}</div></section>`,
    `<section class="fenster"><div class="fenster-kopf"><h2>Neu anfangen</h2></div>
      <div class="fenster-inhalt"><p>Setzt Fänge, Belohnungen und Waffen auf 0.</p>
      <div class="knoepfe"><button class="knopf gefahr" data-t="zurueck">Alles zurücksetzen</button>
      ${speicher.vorher() ? '<button class="knopf" data-t="zurueckholen">Vorherigen Stand zurückholen</button>' : ''}</div></div></section>`,
    ])}</div>`;
}

const link = (adresse, text) => `<a href="${adresse}" target="_blank" rel="noopener noreferrer">${text}</a>`;
const zeigeInfo = () => `<div class="stapel">${titel('Über den FFX-Helfer')}
  ${raster([
  `<section class="fenster"><div class="fenster-kopf"><h2>Inoffizielles Fanprojekt</h2></div>
    <div class="fenster-inhalt"><p>Der FFX-Helfer ist ein kostenloses Projekt von Mortys Welt und hat nichts mit Square Enix zu tun. Final Fantasy ist eine Marke von Square Enix.</p>
    <p>Fehler gefunden? Sag mir im ${link('https://www.twitch.tv/mortys_welt', 'Stream auf Twitch')} Bescheid.</p></div></section>`,
  `<section class="fenster"><div class="fenster-kopf"><h2>Datenschutz</h2></div>
    <div class="fenster-inhalt"><p>Dein Fortschritt bleibt in deinem Browser. Er wird nirgendwohin geschickt und niemand außer dir kann ihn sehen. Es gibt keine Konten, keine Werbung und keine Statistik.</p>
    <p>Im Browserspeicher liegen dein Fortschritt und ein paar Einstellungen wie das zuletzt geöffnete Gebiet, dazu eine Kopie der App für die Nutzung ohne Internet. Du löschst alles, indem du in deinem Browser die Daten dieser Webseite entfernst.</p>
    <p>Die Seite liegt bei GitHub Pages. GitHub speichert beim Aufruf aus Sicherheitsgründen deine IP-Adresse, mehr dazu steht in der ${link('https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement', 'Datenschutzerklärung von GitHub')}.</p>
    <p>${link('https://rahft.com/talents/mortys_welt/#imprint', 'Impressum')}</p></div></section>`,
  `<section class="fenster"><div class="fenster-kopf"><h2>Woher die Angaben stammen</h2></div>
    <div class="fenster-inhalt"><p>Die Listen sind aus mehreren Lösungen abgeglichen. Wo sie sich deutlich widersprechen, steht in der App ein Hinweis.</p>
    <p>Monsterfarm: ${link('https://www.icksmehl.de/spiele/final-fantasy-10/', 'icksmehl.de')}, Final Fantasy Almanach, trophies.de, Gamer Guides und jegged.com.</p>
    <p>Mischungen: ${link('https://finalfantasy.fandom.com/wiki/Mix', 'Final Fantasy Wiki')} und ${link('https://finalfantasy.fandom.com/de/', 'Final Fantasy Almanach')}, beide unter ${link('https://www.fandom.com/licensing', 'CC BY-SA')}, verglichen mit den Tabellen aus dem Lösungsbuch von Piggyback.</p>
    <p>Solaris-Waffen: ${link('https://www.icksmehl.de/spiele/final-fantasy-10/solaris-waffen/', 'icksmehl.de')}, ${link('https://crystaluniverse.de/guides/final-fantasy/ffx-waffen-des-solaris/', 'Crystal Universe')}, GIGA, PC Games, ${link('https://jegged.com/Games/Final-Fantasy-X/Celestial-Weapons/', 'jegged.com')}, Gamer Guides und RPG Site.</p></div></section>`,
  ])}</div>`;

/* ---------- Seiten ---------- */
// Die Adresse hinter dem # bestimmt die Seite, zum Beispiel #farm/arten. So funktioniert auch die Zurück-Taste am Handy.
const SEITEN = {
  farm: { gebiete: ['Gebiete', zeigeGebiete], arten: ['Arten', zeigeArten], spezial: ['Spezial', zeigeSpezial], ueberblick: ['Überblick', zeigeUeberblick] },
  waffen: { liste: ['Waffen', () => waffen.zeigeWaffen(stand, (id) => fortschritt(d.extras.find((x) => x.id === id).regel))], spiegel: ['Spiegel', () => waffen.zeigeSpiegel(stand)] },
  basteln: { liste: ['Ergebnisse', basteln.zeigeErgebnisse], mischen: ['Mischen', basteln.zeigeMischen] },
  mehr: { sichern: ['Sichern', zeigeSichern], info: ['Info', zeigeInfo] },
};
const BEREICHE = { farm: ['Monsterfarm', 'kaefig'], waffen: ['Solaris-Waffen', 'schwert'], basteln: ['Rikkus Mischungen', 'kolben'], mehr: ['Dein Fortschritt', 'sichern'] };

function zahlen(bereich) {
  if (bereich === 'farm') return {
    gebiete: `${d.gebiete.filter(gebietFertig).length}/${d.gebiete.length}`,
    arten: `${d.arten.filter(artFertig).length}/${d.arten.length}`,
    spezial: `${d.spezial.filter((s) => erfuellt(s.regel)).length}/${d.spezial.length}`,
    ueberblick: `${Math.floor((gefangen() / (d.monster.length * d.maxFang)) * 100)} %`,
  };
  if (bereich === 'waffen') return { liste: `${waffen.fertigeWaffen(stand)}/7`, spiegel: waffen.spiegelZahl(stand).join('/') };
  if (bereich === 'basteln') return { liste: '64', mischen: '2 Items' };
  return {};
}
const verweise = (bereich, ansicht, aktiv) => Object.entries(SEITEN[bereich]).map(([id, [name]]) => {
  const z = zahlen(bereich)[id];
  return `<a href="#${bereich}/${id}"${aktiv && id === ansicht ? ' aria-current="page"' : ''}>${name}${z ? `<small>${z}</small>` : ''}</a>`;
}).join('');
// Am breiten Bildschirm stehen alle Bereiche links, am Handy nur der offene Bereich in der unteren Leiste.
function navigation(bereich, ansicht) {
  $('#leiste').innerHTML = bereich === 'menue' ? '' : `<a href="#">Menü${symbol('menue')}</a>${verweise(bereich, ansicht, true)}`;
  $('#seitenleiste').innerHTML = `<a class="name" href="#"${bereich === 'menue' ? ' aria-current="page"' : ''}>FFX-<em>Helfer</em></a>
    ${Object.entries(BEREICHE).map(([id, [name, bild]]) => `<div class="gruppe"><h2>${symbol(bild)} ${name}</h2>${verweise(id, ansicht, id === bereich)}</div>`).join('')}
    <button class="textknopf" data-t="stream-fenster">${symbol('fenster')} Fenster für den Stream</button>`;
}
const seite = () => {
  const [bereich, ansicht] = location.hash.slice(1).split('/');
  return Object.hasOwn(SEITEN, bereich) ? [bereich, Object.hasOwn(SEITEN[bereich], ansicht) ? ansicht : Object.keys(SEITEN[bereich])[0]] : ['menue', ''];
};
// Zuletzt offene Ansicht eines Bereichs, damit das Menü dort weitermacht.
const ziel = (bereich) => { const a = erinnern(`ansicht-${bereich}`, ''); return Object.hasOwn(SEITEN[bereich], a) ? a : Object.keys(SEITEN[bereich])[0]; };

function zeichnen() {
  const [bereich, ansicht] = seite();
  const leiste = $('.auswahl')?.scrollLeft;
  const code = $('#code-ein')?.value;
  const f = document.activeElement;
  const fokus = f?.dataset?.t ? `[data-t="${f.dataset.t}"]${f.dataset.id ? `[data-id="${f.dataset.id}"]` : ''}` : f?.matches?.('a[href^="#"]') ? `a[href="${f.getAttribute('href')}"]` : null;
  $('#inhalt').innerHTML = bereich === 'menue' ? zeigeMenue() : SEITEN[bereich][ansicht][1]();
  document.title = bereich === 'menue' ? 'FFX-Helfer' : `${SEITEN[bereich][ansicht][0]} | FFX-Helfer`;
  if (leiste !== undefined && $('.auswahl')) $('.auswahl').scrollLeft = leiste;
  $('#leiste').hidden = bereich === 'menue';
  document.body.classList.toggle('ohne-leiste', bereich === 'menue');
  navigation(bereich, ansicht);
  if (code && $('#code-ein')) $('#code-ein').value = code;
  if (fokus) {
    // Ist der Knopf jetzt gesperrt oder weg, bekommt sein Nachbar den Fokus, sonst fängt die Tastatur wieder oben an.
    const knopf = $(fokus);
    (knopf && !knopf.disabled ? knopf : knopf?.parentElement.querySelector('button:enabled') || $('#inhalt')).focus({ preventScroll: true });
  }
  zuletzt = null;
}
const auswahlInsBild = () => { const a = $('.auswahl [aria-pressed="true"]'); if (a) a.parentElement.scrollLeft = a.offsetLeft - 16; };
function seitenwechsel() {
  const [bereich, ansicht] = seite();
  if (bereich !== 'menue') merken(`ansicht-${bereich}`, ansicht);
  suche = '';
  basteln.sucheLeeren();
  if (!d) return;
  $('#inhalt').innerHTML = ''; // nichts von der alten Seite übernehmen, auch keinen Rollstand
  zeichnen();
  auswahlInsBild();
  window.scrollTo(0, 0);
  $('#inhalt').focus({ preventScroll: true });
}
window.addEventListener('hashchange', seitenwechsel);
// Tippen auf den offenen Reiter leert die Suche und springt nach oben. Die Adresse ändert sich dabei nicht.
for (const id of ['#leiste', '#seitenleiste']) $(id).addEventListener('click', (e) => { if (e.target.closest('[aria-current]')) seitenwechsel(); });

let meldungUhr;
function melden(text) {
  $('#meldung').textContent = text;
  $('#meldung').classList.add('da');
  clearTimeout(meldungUhr);
  meldungUhr = setTimeout(() => $('#meldung').classList.remove('da'), 4500);
}

/* ---------- Speichern ---------- */
function stoerung(text) {
  $('#stoerung').hidden = !text;
  $('#stoerung').textContent = text || '';
}
function uebernehmen(neu) {
  stand = neu;
  stoerung(speicher.dauerhaft() ? '' : 'Dein Browser speichert hier nichts. Ohne privaten Modus oder mit einem anderen Browser bleibt dein Fortschritt erhalten.');
}
const aendern = (feld, id, wert) => uebernehmen(speicher.aendern(feld, id, wert));

// Ein zweites offenes Fenster hat etwas geändert, zum Beispiel das kleine Fenster für den Stream.
function abgleichen() {
  if (!d || !speicher.dauerhaft()) return;
  const neu = speicher.laden();
  if (JSON.stringify(neu) === JSON.stringify(stand)) return;
  stand = neu;
  if (document.activeElement?.id === 'suche') gebietFuellen();
  else if (!['mischsuche', 'code-ein'].includes(document.activeElement?.id)) zeichnen();
}

function ersetzen(neu, text) {
  uebernehmen(speicher.ersetzen(neu));
  zeichnen();
  melden(text);
}

/* ---------- Bedienung ---------- */
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-t]');
  if (!b || b.disabled) return;
  const { t, id } = b.dataset;
  if (t === 'plus' || t === 'minus') {
    const wert = Math.max(0, Math.min(d.maxFang, n(id) + (t === 'plus' ? 1 : -1)));
    const vorher = new Set(alleZuchten().filter((z) => z.fertig()).map((z) => z.id));
    aendern('gefangen', id, wert);
    if (t === 'plus') zuletzt = id;
    const neu = alleZuchten().filter((z) => z.fertig() && !vorher.has(z.id));
    if (neu.length) window.MWSakuga?.hit(b);
    if (neu.length) melden(`${neu.map((z) => z.name).join(' und ')} gezüchtet! Hol dir ab: ${neu.map((z) => beute(z.belohnung)).join(' und ')}.`);
    zeichnen();
  } else if (['besiegt', 'abgeholt', 'waffen'].includes(t)) {
    aendern(t, id, !stand[t][id]);
    zeichnen();
  } else if (t === 'gebiet') {
    gebietId = id;
    suche = '';
    merken('gebiet', id);
    zeichnen();
    window.scrollTo(0, 0);
  } else if (t === 'klappen') {
    offen.has(id) ? offen.delete(id) : offen.add(id);
    zeichnen();
  } else if (t === 'zurueck') {
    if (confirm('Wirklich den ganzen Fortschritt auf 0 setzen?')) ersetzen(speicher.leer(), 'Alles steht wieder auf 0.');
  } else if (t === 'zurueckholen') {
    if (!darfErsetzen()) return;
    const alt = speicher.zurueckholen();
    if (alt) uebernehmen(alt);
    zeichnen();
    if (alt) melden('Dein vorheriger Stand ist wieder da.');
  } else if (t === 'merke-gebiet') {
    gebietId = id; // der Link selbst wechselt danach die Seite
    merken('gebiet', id);
  } else if (t === 'hinweis-weg') {
    merken('hinweis-safari', true);
    zeichnen();
  } else if (t === 'stream-fenster') {
    const klein = window.open(location.href, 'ffx-helfer-klein', 'popup,width=420,height=860');
    if (klein) klein.focus();
    else melden('Dein Browser hat das Fenster blockiert. Erlaube Pop-ups für diese Seite.');
  } else if (t === 'installieren') {
    installieren?.prompt();
    installieren = null;
    zeichnen();
  } else if (t === 'code-kopieren') {
    codeKopieren();
  } else if (t === 'code-einspielen') {
    const neu = speicher.ausCode($('#code-ein').value);
    if (!neu) melden('Dieser Code ist unvollständig oder stammt nicht aus dem FFX-Helfer. Kopiere ihn noch einmal ganz.');
    else if (darfErsetzen()) ersetzen(neu, 'Fortschritt übernommen.');
  } else if (t === 'datei-laden') {
    dateiLaden();
  } else if (waffen.klick(t, id) || basteln.klick(t, id)) {
    zeichnen();
  }
});

const darfErsetzen = () => speicher.istLeer(stand) || confirm('Deinen jetzigen Fortschritt auf diesem Gerät ersetzen?');

async function codeKopieren() {
  const feld = $('#code-aus');
  feld.value = speicher.alsCode(stand);
  try {
    await navigator.clipboard.writeText(feld.value);
    melden('Code kopiert. Füge ihn auf dem anderen Gerät unter Fortschritt sichern ein.');
  } catch {
    feld.hidden = false;
    feld.focus();
    feld.select();
    melden('Der Code ist markiert. Kopiere ihn von Hand.');
  }
}

function dateiLaden() {
  const adresse = URL.createObjectURL(new Blob([JSON.stringify(stand, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = adresse;
  a.download = `ffx-helfer-${new Date().toLocaleDateString('sv-SE')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(adresse), 60000);
  merken('gesichert', new Date().toISOString());
  zeichnen();
}

// Nur den Inhalt tauschen, damit die Tastatur offen bleibt.
function gebietFuellen() {
  $('#gebiet').innerHTML = gebietInhalt(d.gebiete.find((g) => g.id === gebietId) || d.gebiete[0]);
  document.querySelectorAll('.auswahl button').forEach((b) => b.setAttribute('aria-pressed', !suche && b.dataset.id === gebietId));
}
document.addEventListener('input', (e) => {
  if (e.target.id !== 'suche') return;
  suche = e.target.value.trim();
  gebietFuellen();
});
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'einspielen' || !e.target.files[0]) return;
  try {
    const roh = JSON.parse(await e.target.files[0].text());
    const neu = speicher.bereinigen(roh);
    if (!neu) throw new Error('unbekanntes Format');
    if (!roh.waffen) neu.waffen = { ...stand.waffen }; // ältere Sicherungen kennen die Solaris-Waffen noch nicht
    if (darfErsetzen()) ersetzen(neu, 'Sicherung eingespielt.');
  } catch {
    melden('Diese Datei ist keine lesbare Sicherung.');
  }
  e.target.value = '';
});
breit.addEventListener('change', () => { if (d) zeichnen(); });
window.addEventListener('storage', (e) => { if (e.key === null || e.key === `${VORSATZ}stand`) abgleichen(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) abgleichen(); });

/* ---------- Start ---------- */
try {
  const holen = async (weg) => { const antwort = await fetch(weg); if (!antwort.ok) throw new Error(weg); return antwort.json(); };
  // Fehlen die Mischungen, läuft der Rest trotzdem.
  const [daten, waffenDaten] = await Promise.all([holen('daten.json'), holen('waffen.json'), holen('mischungen.json').then(basteln.vorbereiten).catch(console.error)]);
  for (const g of daten.gebiete) mitglieder[g.id] = daten.monster.filter((m) => m.gebiet === g.id);
  for (const a of daten.arten) mitglieder[a.id] = daten.monster.filter((m) => m.art === a.id);
  waffen.vorbereiten(waffenDaten);
  speicher.einrichten(daten, waffenDaten);
  d = daten;
  stand = speicher.laden();
  zeichnen();
  auswahlInsBild();
} catch (fehler) {
  console.error(fehler);
  $('#inhalt').innerHTML = '<p class="leer">Die Liste konnte nicht geladen werden. Prüfe deine Internetverbindung und lade die Seite neu.</p>';
}

if (installiert) navigator.storage?.persist?.(); // bittet den Browser, die Daten nie von sich aus zu löschen
// Eine neue Fassung lädt im Hintergrund und wird beim nächsten Start als Ganzes übernommen. Weitere offene Fenster laden dabei neu.
if (navigator.serviceWorker) {
  const hatteFassung = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatteFassung) location.reload(); }, { once: true });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => {
    if (r?.waiting) r.waiting.postMessage('uebernehmen');
    else return r?.update(); // Safari sucht sonst nicht zuverlässig nach einer neuen Fassung
  }).catch(console.info); // ohne Internet ganz normal
}
