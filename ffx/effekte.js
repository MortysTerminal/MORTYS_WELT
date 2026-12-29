// Feiern in der Monsterfarm. Gezeichnet wird mit dem Sakuga-Kern, der bei reduzierter Bewegung von selbst still bleibt.
// Alle Funktionen dürfen auch ohne den Kern aufgerufen werden, dann passiert einfach nichts.
const kern = () => window.SakugaFX;
const FARBEN = ['#F5C07C', '#F09346', '#F0F0F0', '#8FD18F'];

// Ohne Kern oder bei reduzierter Bewegung gibt es nichts zu sehen, dann braucht es auch keinen Knopf dafür.
export const moeglich = () => !!kern() && !kern().calm;

// Papierschnipsel in Bildschirmkoordinaten. Sie verschwinden durch Schrumpfen, nicht durch Ausblenden.
// Höchstens vier Ladungen gleichzeitig, sonst ruckelt es auf dem Handy. Die älteste schrumpft dann vorzeitig weg.
let ladungen = [];
function schnipsel(anzahl, start, dauer) {
  const fx = kern();
  if (!fx || fx.calm) return;
  const teile = Array.from({ length: anzahl }, (_, i) => ({
    ...start(i), farbe: FARBEN[(i >> 1) % FARBEN.length], rund: i % 5 === 0,
    breit: fx.rnd(9, 15), hoch: fx.rnd(6, 10), dreh: fx.rnd(6.28), tempo: fx.rnd(-6, 6), kipp: fx.rnd(6.28), pendel: fx.rnd(2, 4), bis: dauer * fx.rnd(0.75, 1),
  }));
  const ladung = { teile, zeit: 0 };
  if (ladungen.length >= 4) { const alt = ladungen.shift(); for (const p of alt.teile) p.bis = Math.min(p.bis, alt.zeit + 0.4); }
  ladungen.push(ladung);
  const film = fx.persist((_, t) => {
    ladung.zeit = t;
    if (teile.every((p) => t > p.bis)) { film.dead = true; ladungen = ladungen.filter((x) => x !== ladung); return; }
    const g = fx.g;
    g.translate(scrollX, scrollY);
    g.lineWidth = 1.5;
    g.strokeStyle = fx.P.line;
    for (const p of teile) {
      const zeit = t - (p.warten || 0);
      if (zeit < 0 || t > p.bis) continue;
      // Luftwiderstand: der Schwung ist nach kurzer Zeit weg, danach segelt der Schnipsel nach unten.
      const schwung = (1 - Math.exp(-2.6 * zeit)) / 2.6;
      const x = p.x + p.vx * schwung + Math.sin(zeit * p.pendel + p.kipp) * 14;
      const y = p.y + p.vy * schwung + 150 * zeit * Math.min(1, zeit);
      const rest = Math.min(1, (p.bis - t) / 0.4);
      const kippen = Math.cos(zeit * 7 + p.kipp);
      g.save();
      g.translate(x, y);
      g.rotate(p.dreh + p.tempo * zeit);
      g.scale(rest, rest * (Math.abs(kippen) < 0.15 ? 0.15 : kippen));
      g.fillStyle = p.farbe;
      g.beginPath();
      if (p.rund) g.arc(0, 0, p.hoch * 0.7, 0, 6.28); else g.rect(-p.breit / 2, -p.hoch / 2, p.breit, p.hoch);
      g.stroke();
      g.fill();
      g.restore();
    }
  });
}
const links = () => document.querySelector('#seitenleiste')?.offsetWidth || 0;
const menge = (n) => Math.round(n * Math.min(1, Math.max(0.55, innerWidth / 1200)));

// Zwei Kanonen aus den unteren Ecken
function kanonen(n) {
  const fx = kern(), weite = innerWidth - links();
  schnipsel(menge(n), (i) => {
    const seite = i % 2 ? 1 : -1, kraft = fx?.rnd(0.55, 1.15);
    return { x: seite < 0 ? links() : innerWidth, y: innerHeight * 0.92, vx: -seite * weite * 1.25 * kraft * fx?.rnd(0.3, 1), vy: -innerHeight * 2.5 * kraft };
  }, 4);
}
function regen(n, dauer) {
  const fx = kern();
  schnipsel(menge(n), () => ({ x: links() + fx?.rnd(innerWidth - links()), y: -20, vx: fx?.rnd(-60, 60), vy: 60, warten: fx?.rnd(dauer * 0.5) }), dauer);
}

// Ein Monster hat ein Ziel erreicht (fürs Gebiet oder für die Art): kleiner Funke an der Sphäre
export function ziel(sphaere) {
  const fx = kern();
  if (!fx || !sphaere) return;
  const c = fx.at(sphaere);
  fx.kira(c.x, c.y, { r: 13, life: 0.7 });
  fx.ticks(c.x, c.y - 8, { dir: -Math.PI / 2, n: 3, r: 6, len: 12, fan: 0.5 });
}
// Ein Monster ist zehnmal gefangen
export function monsterVoll(zeile) {
  const fx = kern();
  const knopf = zeile?.querySelector('.plus'), sphaeren = zeile?.querySelectorAll('.sphaeren i');
  if (!fx || !knopf) return;
  const c = fx.at(knopf);
  fx.ring(c.x, c.y, { rx: 44, ry: 34, life: 0.4, w: 5 });
  fx.shards(c.x, c.y, { n: 9, speed: 220, size: 7, life: 0.85, arc: 6.28, grav: 300 });
  fx.sfx('pon', c.x - 30, c.y - 46, { size: 104, rot: -0.1, life: 0.9 });
  sphaeren.forEach((s, i) => { const p = fx.at(s); if (i % 3 === 0) fx.later(60 * i, () => fx.kira(p.x, p.y, { r: 9 })); });
}
// Alle Monster eines Gebiets sind zehnmal gefangen
export function gebietVoll(zeile) {
  window.MWSakuga?.big(zeile);
  kanonen(150);
}
// 100 Prozent. Wer mehrmals tippt, startet das Finale nicht mehrfach übereinander.
let wieder = 0;
export function alles() {
  const fx = kern();
  if (!moeglich() || performance.now() < wieder) return;
  wieder = performance.now() + 3000;
  const mitte = () => ({ x: scrollX + links() + (innerWidth - links()) / 2, y: scrollY + innerHeight * 0.4 });
  const knall = (dx, dy, wort, size) => {
    const c = mitte(), x = c.x + dx * (innerWidth - links()), y = c.y + dy * innerHeight;
    fx.burst(x, y, { r: size * 0.55, spikes: 15, life: 0.45 });
    fx.ring(x, y, { rx: size, ry: size * 0.6, life: 0.6, w: 8 });
    fx.shards(x, y, { n: 16, speed: 340, size: 10, life: 1.1, arc: 6.28, grav: 260 });
    fx.sfx(wort, x, y - 20, { size, rot: fx.rnd(-0.2, 0.12), life: 1.3 });
  };
  const gross = Math.min(260, (innerWidth - links()) * 0.5);
  knall(0, 0, 'don', gross);
  kanonen(200);
  fx.later(600, () => knall(-0.27, -0.16, 'zuza', gross * 0.7));
  fx.later(1000, () => knall(0.27, 0.12, 'pon', gross * 0.7));
  fx.later(1100, () => kanonen(160));
  fx.later(1500, () => regen(180, 6));
}
export const ueberblickVoll = () => { kanonen(130); regen(90, 4.5); };
export function besiegt(knopf) {
  const fx = kern();
  if (!fx) return;
  const c = fx.at(knopf);
  fx.slash(c.x + 8, c.y, { len: Math.min(260, c.w * 1.3), ang: -0.42, thick: 16, life: 0.5 });
  fx.slash(c.x - 6, c.y + 8, { len: Math.min(200, c.w), ang: 2.72, thick: 9, life: 0.55 });
  fx.shards(c.x, c.y, { n: 9, speed: 230, size: 7, arc: 6.28, grav: 280 });
  fx.sfx('zuza', c.x + 20, c.y - 48, { size: 120, rot: -0.12 });
}
export function abgeholt(knopf) {
  const fx = kern();
  if (!fx) return;
  const c = fx.at(knopf);
  fx.ring(c.x, c.y, { rx: c.w * 0.55, ry: c.h * 0.8, life: 0.4, w: 5 });
  fx.donut(c.x, c.y - 10, { r: 16, vx: 20, vy: -60 });
  for (const [dx, dy, r] of [[-0.35, -0.7, 11], [0.3, -0.9, 14], [0.45, 0.3, 9]]) fx.kira(c.x + dx * c.w, c.y + dy * c.h, { r, life: 0.8 });
}
export function waffeFertig(knopf, alle) {
  window.MWSakuga?.hit(knopf);
  kanonen(alle ? 200 : 70);
}
