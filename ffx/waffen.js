// Solaris-Waffen: je Figur Waffe, Marke und Siegel zum Abhaken, dazu der Weg zum Solaris-Spiegel.
import { esc, symbol, titel, raster } from './hilfen.js';

let w;
const offen = new Set();
export function vorbereiten(daten) { w = daten; }

const feld = (teil) => teil.feld || 'waffen';
const hat = (stand, teil) => !!stand[feld(teil)][teil.id];
const knopf = (stand, teil, text) => `<button data-t="${feld(teil)}" data-id="${teil.id}" data-sakuga="tap" aria-pressed="${hat(stand, teil)}">${hat(stand, teil) ? symbol('haken') : ''}${text}</button>`;

export const teileZahl = (stand) => { const alle = w.waffen.flatMap((x) => x.teile); return [alle.filter((t) => hat(stand, t)).length, alle.length]; };
export const fertigeWaffen = (stand) => w.waffen.filter((x) => x.teile.every((t) => hat(stand, t))).length;
export const spiegelZahl = (stand) => [w.spiegel.filter((s) => hat(stand, s)).length, w.spiegel.length];

const status = (ist, soll) => `<span class="stand${ist === soll ? ' fertig' : ''}">${ist === soll ? `${symbol('haken')} Geschafft` : `${ist} von ${soll}`}</span>`;

// farm(id) liefert Stand und Ziel aus der Monsterfarm, damit niemand doppelt zählen muss.
function anleitung(stand, teil, farm) {
  const [ist, soll, was] = teil.farm ? farm(teil.id) : [];
  return `<li class="schritt"><h3>${esc(teil.name)}</h3><p>${esc(teil.text)}</p>
    ${teil.farm && !hat(stand, teil) ? `<a class="textknopf" href="#farm/${teil.farm}"${teil.gebiet ? ` data-t="merke-gebiet" data-id="${teil.gebiet}"` : ''}>${ist >= soll ? 'Liegt in der Farm bereit' : `${ist} von ${soll} ${was} in der Farm`} ${symbol('pfeil')}</a>` : ''}
    ${teil.hinweis ? `<p class="leise">${esc(teil.hinweis)}</p>` : ''}</li>`;
}

export function zeigeWaffen(stand, farm) {
  const [spiegel, schritte] = spiegelZahl(stand);
  return `<div class="stapel">${titel('Solaris-Waffen')}
    <p class="leise">Zu jeder Waffe gehören eine Marke und ein Siegel. Beides setzt du am großen Kristall im Macalania-Wald ein, erst dann hat die Waffe ihre volle Kraft.</p>
    ${spiegel < schritte ? `<p class="hinweis">${symbol('achtung')}<span>Ohne den Solaris-Spiegel kommst du an keine der Waffen. <a href="#waffen/spiegel">So bekommst du ihn</a></span></p>` : ''}
    ${raster(w.waffen.map((x) => {
      const auf = offen.has(x.id);
      return `<section class="fenster"><h2><button class="fenster-kopf${auf ? ' auf' : ''}" data-t="waffe-klappen" data-id="${x.id}" aria-expanded="${auf}"><span>${esc(x.name)}<small>${esc(x.figur)}</small></span>${status(x.teile.filter((t) => hat(stand, t)).length, x.teile.length)}${symbol('auf')}</button></h2>
        <div class="fenster-inhalt"><div class="haken drei" role="group" aria-label="${esc(x.name)}">${x.teile.map((t) => knopf(stand, t, t.art)).join('')}</div></div>
        ${auf ? `<ul class="zeilen trenner">${x.teile.map((t) => anleitung(stand, t, farm)).join('')}
          <li class="schritt"><h3>Mit voller Kraft</h3><p>${x.kann.map(esc).join(', ')}</p>${x.bestia ? `<p class="leise">Auch ${esc(x.bestia)} kann dann mehr als 9.999 Schaden machen.</p>` : ''}<p class="leise">Auf Englisch: ${esc(x.en)}</p></li></ul>` : ''}</section>`;
    }))}</div>`;
}

export function zeigeSpiegel(stand) {
  const [ist, soll] = spiegelZahl(stand);
  return `<div class="stapel">${titel('Solaris-Spiegel')}
    <p class="leise">Der Weg ist frei, sobald du die Stille Ebene erreicht hast.</p>
    <section class="fenster"><div class="fenster-kopf"><h2>In vier Schritten</h2>${status(ist, soll)}</div>
      <ol class="zeilen">${w.spiegel.map((s, i) => `<li class="schritt"><h3>${i + 1}. ${esc(s.name)}</h3><p>${esc(s.text)}</p><div class="haken">${knopf(stand, s, 'Erledigt')}</div></li>`).join('')}</ol></section></div>`;
}

// Gibt true zurück, wenn die Seite neu gezeichnet werden soll.
export function klick(t, id) {
  if (t !== 'waffe-klappen') return false;
  offen.has(id) ? offen.delete(id) : offen.add(id);
  return true;
}
