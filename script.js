/* ==========================================================================
   Dreihundert, Bowlinganlagen aus Herford (Beispielseite)
   --------------------------------------------------------------------------
   1  Hilfen
   2  Szenen messen
   3  Die Kugel: Kugel mit Marmor und Fingerlöchern, Pixel für Pixel gerechnet
   4  Die Bahn: Draufsicht, Kugel rollt mit dem Scrollen, Physik für den Strike
   5  Wiederholung: Einzelbilder eines Videos, vom Scrollen abgespielt
   6  Ablauf: Spielzettel mit zehn Frames
   7  Modernisierung: die Kugel rollt quer und deckt das Neue auf
   8  Licht: Schwarzlicht unter der Lampe
   9  Platzrechner
   10 Hallen-Video und Anfrage-Formular
   11 Takt und Start
   ========================================================================== */
"use strict";

/* ---------- 1 Hilfen ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const klemm = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const glatt = t => { t = klemm(t); return t * t * (3 - 2 * t); };
const misch = (a, b, t) => a + (b - a) * t;
const komma = (v, n = 1) => v.toFixed(n).replace(".", ",");
const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;

let B = innerWidth, H = innerHeight, schmal = B < 760, dpr = Math.min(2, devicePixelRatio || 1);
let takt = 1; // vergangene Zeit seit dem letzten Bild, in 60stel Sekunden
const nach = k => 1 - Math.pow(1 - k, takt); // Glätten unabhängig von der Bildrate

function bildLaden(src, fertig) { const img = new Image(); img.decoding = "async"; img.onload = () => fertig(img); img.src = src; return img; }

/* ---------- 2 Szenen messen ---------- */
const szenen = {};
$$("[data-szene]").forEach(el => { szenen[el.dataset.szene] = { el, top: 0, h: 0 }; });
const fort = k => { const s = szenen[k]; return klemm((scrollY - s.top) / Math.max(1, s.h - H)); };
const sichtbar = (k, rand = 0) => { const s = szenen[k]; return scrollY + H > s.top - rand && scrollY < s.top + s.h + rand; };

/* ---------- 3 Die Kugel ---------- */
function kugelMaler(cv) {
  const g = cv.getContext("2d");
  let D = 0, bild = null, punkte = null, tex = null;
  const TW = 256;
  // Orientierung: Matrix, die Kugel-Koordinaten in Welt-Koordinaten dreht (x rechts, y oben, z zum Betrachter)
  let M = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const norm = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  // Zwei Fingerlöcher, ein Daumenloch
  const LOECHER = [[...norm(-.2, .36, .91), Math.cos(.19)], [...norm(.2, .36, .91), Math.cos(.19)], [...norm(0, -.5, .866), Math.cos(.23)]];
  const L = norm(-.42, .52, .74), HV = norm(L[0], L[1], L[2] + 1);

  function textur(img) {
    const c = document.createElement("canvas"); c.width = c.height = TW;
    const cg = c.getContext("2d", { willReadFrequently: true });
    cg.drawImage(img, 0, 0, TW, TW);
    tex = cg.getImageData(0, 0, TW, TW).data;
  }
  function groesse(d) {
    D = Math.max(12, Math.round(d));
    cv.width = cv.height = D;
    bild = g.createImageData(D, D);
    const liste = [];
    for (let py = 0; py < D; py++) for (let px = 0; px < D; px++) {
      const u = (px + .5) / D * 2 - 1, v = -((py + .5) / D * 2 - 1), r2 = u * u + v * v;
      if (r2 > 1.02) continue;
      const r = Math.sqrt(r2), z = Math.sqrt(Math.max(0, 1 - r2));
      const a = klemm((1 - r) * D / 2 + .5);
      const nl = u * L[0] + v * L[1] + z * L[2], nh = Math.max(0, u * HV[0] + v * HV[1] + z * HV[2]);
      const licht = (.5 + 1.05 * Math.max(0, nl)) * (.55 + .45 * Math.sqrt(z));
      const glanz = Math.pow(nh, 90) * 1.25 + Math.pow(nh, 9) * .1;
      liste.push(py * D + px, u, v, z, a, licht, glanz);
    }
    punkte = new Float32Array(liste);
  }
  function drehen(ax, ay, az, w) {
    if (!w) return;
    const c = Math.cos(w), s = Math.sin(w), t = 1 - c;
    const R = [t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay,
               t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax,
               t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c];
    const m = M, n = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) n[i * 3 + j] = R[i * 3] * m[j] + R[i * 3 + 1] * m[3 + j] + R[i * 3 + 2] * m[6 + j];
    // Spalten neu ausrichten, damit sich keine Rundungsfehler aufschaukeln
    let [a0, a1, a2] = norm(n[0], n[3], n[6]);
    let b0 = n[1], b1 = n[4], b2 = n[7]; const d = a0 * b0 + a1 * b1 + a2 * b2;
    [b0, b1, b2] = norm(b0 - d * a0, b1 - d * a1, b2 - d * a2);
    const c0 = a1 * b2 - a2 * b1, c1 = a2 * b0 - a0 * b2, c2 = a0 * b1 - a1 * b0;
    M = [a0, b0, c0, a1, b1, c1, a2, b2, c2];
  }
  function malen() {
    if (!punkte) return;
    const d = bild.data, m = M, P = punkte;
    d.fill(0);
    for (let k = 0; k < P.length; k += 7) {
      const i = P[k] * 4, u = P[k + 1], v = P[k + 2], z = P[k + 3];
      // Welt-Normale in Kugel-Koordinaten
      const lx = m[0] * u + m[3] * v + m[6] * z, ly = m[1] * u + m[4] * v + m[7] * z, lz = m[2] * u + m[5] * v + m[8] * z;
      let r, gr, b;
      if (tex) { // Marmor von drei Seiten projiziert und weich gemischt, ohne Naht
        let wx = lx * lx, wy = ly * ly, wz = lz * lz; wx *= wx; wy *= wy; wz *= wz;
        const sum = wx + wy + wz; wx /= sum; wy /= sum; wz /= sum;
        const t1 = ((((ly * .34 + .5) * 255) | 0) * TW + (((lz * .34 + .5) * 255) | 0)) * 4;
        const t2 = ((((lx * .34 + .5) * 255) | 0) * TW + (((lz * (ly < 0 ? -.34 : .34) + .5) * 255) | 0)) * 4;
        const t3 = ((((ly * .34 + .5) * 255) | 0) * TW + (((lx * (lz < 0 ? -.34 : .34) + .5) * 255) | 0)) * 4;
        r = tex[t1] * wx + tex[t2] * wy + tex[t3] * wz;
        gr = tex[t1 + 1] * wx + tex[t2 + 1] * wy + tex[t3 + 1] * wz;
        b = tex[t1 + 2] * wx + tex[t2 + 2] * wy + tex[t3 + 2] * wz;
      } else { r = 150; gr = 28; b = 34; }
      // Fingerlöcher
      for (let j = 0; j < 3; j++) {
        const h = LOECHER[j], dot = lx * h[0] + ly * h[1] + lz * h[2];
        if (dot > h[3]) {
          const t = (dot - h[3]) / (1 - h[3]);
          if (t < .14) { const f = 1.25; r *= f; gr *= f; b *= f; } // heller Rand
          else { const f = .07 + .12 * (1 - t); r = 40 * f * 3; gr = 22 * f * 3; b = 24 * f * 3; }
          break;
        }
      }
      const li = P[k + 5], gl = P[k + 6] * 255;
      d[i] = r * li + gl; d[i + 1] = gr * li + gl; d[i + 2] = b * li + gl * .95; d[i + 3] = P[k + 4] * 255;
    }
    g.putImageData(bild, 0, 0);
  }
  return { textur, groesse, drehen, malen, durchmesser: () => D };
}

/* ---------- 4 Die Bahn ---------- */
const bahn = (() => {
  const sektion = $("#bahn"), buehne = $(".bahn-buehne", sektion);
  const cv = $("#bahnBild"), g = cv.getContext("2d");
  const kv = $("#kugelBild"), kugel = kugelMaler(kv);
  const held = $("#held"), titel = $("#titel");
  const messung = $("#messung"), mTempo = $("#mTempo"), mBrett = $("#mBrett"), mStrecke = $("#mStrecke"), mWinkel = $("#mWinkel");
  const karte = $("#karte"), karteKugel = $("#karteKugel"), karteKnoepfe = $$("#karte button");
  const stationen = $$(".station").map(el => ({ el, m: +el.dataset.meter, links: el.dataset.seite === "links", o: -1, w: 0 }));

  // Maße in Metern, nach Bowling-Norm gerundet
  const BAHN = 1.054, RINNE = .235, KAPPE = .13, TEILUNG = BAHN + 2 * RINNE + KAPPE;
  const BRETT = BAHN / 39, KR = .108, PR = .06;
  const KOPFPIN = 18.29, DECK = 17.98, GRUBE = 19.36, OEL = 12.19;
  const START = -.9, D0 = 17.45, P_SIM = .86, T_SIM = .8;
  const PINS = [[0, 18.29], [.1524, 18.554], [-.1524, 18.554], [.3048, 18.818], [0, 18.818], [-.3048, 18.818],
    [.4572, 19.082], [.1524, 19.082], [-.1524, 19.082], [-.4572, 19.082]];
  // Pin von der Seite: Höhe und Radius in Metern
  const PROFIL = [[0, .027], [.03, .045], [.065, .057], [.105, .0605], [.145, .058], [.18, .049], [.21, .038], [.235, .028],
    [.25, .0235, 1], [.262, .023], [.276, .024, 1], [.292, .027], [.312, .031], [.334, .032], [.354, .028], [.372, .017]];

  // Die Linie der Kugel: Brett über Strecke. Bretter zählen von rechts aus Sicht des Spielers.
  const HAKEN = .425;
  const brett = d => d <= 0 ? 12.5 : d <= OEL ? 12.5 - .55 * d : 12.5 - .55 * OEL - .55 * (d - OEL) + HAKEN * (d - OEL) ** 2;
  const steigung = d => d <= 0 ? 0 : d <= OEL ? -.55 : -.55 + 2 * HAKEN * (d - OEL);
  const brettX = b => -BAHN / 2 + (b - .5) * BRETT;
  let versatz = 0;
  const linieX = d => brettX(brett(d)) + versatz * glatt((d - 13.5) / 3.9);
  const tempo = d => 29.4 - 2.6 * klemm(d / KOPFPIN);
  const winkel = d => Math.atan(Math.abs(steigung(d)) * BRETT) * 180 / Math.PI;

  /* Physik: die Kugel läuft ab D0 in die Pins. Einmal vorab gerechnet, danach spielt das Scrollen den Film vor und zurück. */
  const BILDER_SIM = 120;
  let film = null;
  function simulieren(xv, tf) {
    const v = tempo(D0) / 3.6 * tf, st = steigung(D0) * BRETT;
    const k = { x: linieX(D0) + xv, y: D0, vx: 0, vy: 0 };
    k.vy = v / Math.hypot(1, st); k.vx = k.vy * st;
    const pins = PINS.map(([x, y]) => ({ x, y, vx: 0, vy: 0, k: 0, w: 0, faellt: false }));
    const SCHRITTE = 960, dt = T_SIM / SCHRITTE, je = SCHRITTE / BILDER_SIM;
    const daten = new Float32Array((BILDER_SIM + 1) * 44);
    const mitte = p => [p.x + Math.cos(p.w) * .16 * p.k, p.y + Math.sin(p.w) * .16 * p.k];
    function stoss(a, ma, ax, ay, b, mb, bx, by, rsum, e) {
      const dx = bx - ax, dy = by - ay, ab = Math.hypot(dx, dy);
      if (ab >= rsum || ab < 1e-6) return 0;
      const nx = dx / ab, ny = dy / ab, ueber = rsum - ab;
      a.x -= nx * ueber * mb / (ma + mb); a.y -= ny * ueber * mb / (ma + mb);
      b.x += nx * ueber * ma / (ma + mb); b.y += ny * ueber * ma / (ma + mb);
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv > 0) return 0;
      const j = -(1 + e) * rv / (1 / ma + 1 / mb);
      a.vx -= j * nx / ma; a.vy -= j * ny / ma; b.vx += j * nx / mb; b.vy += j * ny / mb;
      return j;
    }
    const kippen = (p, j) => { if (!p.faellt && j > .18) { p.faellt = true; p.w = Math.atan2(p.vy, p.vx); } };
    const WAND = BAHN / 2 + RINNE + .02;
    for (let s = 0; s <= SCHRITTE; s++) {
      if (s % je === 0) {
        const o = (s / je) * 44;
        daten[o] = k.x; daten[o + 1] = k.y; daten[o + 2] = k.vx; daten[o + 3] = k.vy;
        pins.forEach((p, i) => { daten[o + 4 + i * 4] = p.x; daten[o + 5 + i * 4] = p.y; daten[o + 6 + i * 4] = p.k; daten[o + 7 + i * 4] = p.w; });
      }
      k.x += k.vx * dt; k.y += k.vy * dt;
      for (const p of pins) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        const f = Math.exp(-(p.faellt ? 2.2 : 6) * dt); p.vx *= f; p.vy *= f;
        if (p.faellt) p.k = Math.min(1, p.k + dt / .2);
        if (Math.abs(p.x) > WAND - PR && p.y < GRUBE + .3) { p.x = Math.sign(p.x) * (WAND - PR); p.vx *= -.45; }
      }
      for (const p of pins) {
        if (p.y > GRUBE + .4) continue;
        const [cx, cy] = mitte(p);
        kippen(p, stoss(k, 7, k.x, k.y, p, 1.55, cx, cy, KR + PR, .55));
      }
      for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) {
        const a = pins[i], b = pins[j];
        if (a.y > GRUBE + .4 || b.y > GRUBE + .4) continue;
        const [ax, ay] = mitte(a), [bx, by] = mitte(b);
        const imp = stoss(a, 1.55, ax, ay, b, 1.55, bx, by, PR * 2 + .01 * (a.k + b.k), .5);
        kippen(a, imp); kippen(b, imp);
      }
    }
    return { daten, gefallen: pins.filter(p => p.faellt).length };
  }
  // Kleine Abweichungen probieren, bis alle zehn fallen
  (function suchen() {
    let bester = null;
    for (const tf of [1, .96, 1.04]) for (const xv of [0, -.004, .004, -.008, .008, -.012, .012, -.016, .016, -.02, .02]) {
      const r = simulieren(xv, tf);
      if (!bester || r.gefallen > bester.gefallen) { bester = r; versatz = xv; }
      if (r.gefallen === 10) { film = r.daten; versatz = xv; return; }
    }
    film = bester.daten;
  })();
  function filmBild(t) { // t in Sekunden, weich zwischen zwei Bildern
    const f = klemm(t / T_SIM) * BILDER_SIM, i = Math.min(BILDER_SIM - 1, Math.floor(f)), a = f - i;
    const o = i * 44, n = o + 44, w = new Float32Array(44);
    for (let q = 0; q < 44; q++) w[q] = film[o + q] + (film[n + q] - film[o + q]) * a;
    // Winkel nicht mischen, sie springen nur einmal beim ersten Treffer
    for (let p = 0; p < 10; p++) w[7 + p * 4] = film[(a < .5 ? o : n) + 7 + p * 4];
    return w;
  }

  /* Holz: Kachel nahtlos machen und auf Bahnbreite vorrechnen */
  let holz = null, kachel = null, kachelM = 3.7;
  let s = 300, laneW = 316;
  function kachelBauen() {
    if (!holz) return;
    const iw = holz.naturalWidth, ih = holz.naturalHeight, uebergang = Math.round(ih * .12), periode = ih - uebergang;
    const w = Math.max(16, Math.round(laneW * dpr)), h = Math.round(w * periode / iw), ue = Math.round(w * uebergang / iw);
    kachel = document.createElement("canvas"); kachel.width = w; kachel.height = h;
    const kg = kachel.getContext("2d");
    kg.drawImage(holz, 0, 0, iw, periode, 0, 0, w, h);
    const band = document.createElement("canvas"); band.width = w; band.height = ue;
    const bg = band.getContext("2d");
    bg.drawImage(holz, 0, periode, iw, uebergang, 0, 0, w, ue);
    bg.globalCompositeOperation = "destination-in";
    const verlauf = bg.createLinearGradient(0, 0, 0, ue); verlauf.addColorStop(0, "#000"); verlauf.addColorStop(1, "rgba(0,0,0,0)");
    bg.fillStyle = verlauf; bg.fillRect(0, 0, w, ue);
    kg.drawImage(band, 0, 0);
    kachelM = BAHN * periode / iw;
  }

  let jetzt = 0, schluessel = "", letzteX = null, letzteY = null, karteH = 0, vignette = null;
  function groesse() {
    cv.width = Math.round(B * dpr); cv.height = Math.round(H * dpr);
    laneW = schmal ? Math.min(B * .74, 330) : klemm(B * .29, 300, 470);
    s = laneW / BAHN;
    kachelBauen();
    const D = KR * 2 * s * dpr;
    kugel.groesse(D);
    kv.style.width = kv.style.height = (kugel.durchmesser() / dpr) + "px";
    stationen.forEach(st => { st.w = st.el.offsetWidth; st.h = st.el.offsetHeight; });
    // Titel so setzen, dass die Kugel genau in der Lücke unter dem Wort liegt
    held.style.setProperty("--kugel", (KR * 2 * s).toFixed(1) + "px");
    const luecke = $("#heldLuecke"), kugelY = H * (schmal ? .36 : .4);
    held.style.setProperty("--held-top", (kugelY - (luecke.offsetTop + luecke.offsetHeight / 2)).toFixed(1) + "px");
    karteH = karte.offsetHeight;
    karteKnoepfe.forEach(k => {
      k.dataset.name = k.textContent;
      k.parentElement.style.setProperty("--t", ((+k.dataset.ziel - START) / (KOPFPIN - START) * karteH).toFixed(1) + "px");
    });
    vignette = null; schluessel = ""; letzteX = null;
  }

  /* Zeichnen */
  const X = x => B / 2 + x * s;
  let cam = 0;
  const Y = d => (d - cam) * s;

  function holzStreifen(x, dVon, dBis, phase) {
    if (!kachel) { g.fillStyle = "#C89A5E"; g.fillRect(x, Y(dVon), laneW, Y(dBis) - Y(dVon)); return; }
    const von = Math.max(dVon, cam - .1), bis = Math.min(dBis, cam + H / s + .1);
    if (bis <= von) return;
    const kh = kachelM * s;
    let d = Math.floor((von - phase) / kachelM) * kachelM + phase;
    g.save(); g.beginPath(); g.rect(x - 1, Y(von), laneW + 2, Y(bis) - Y(von)); g.clip();
    for (; d < bis; d += kachelM) g.drawImage(kachel, x, Y(d), laneW, kh + .5);
    g.restore();
  }
  function rinne(x, w, dVon, dBis) {
    const y0 = Math.max(Y(dVon), -2), y1 = Math.min(Y(dBis), H + 2);
    if (y1 <= y0) return;
    const v = g.createLinearGradient(x, 0, x + w, 0);
    v.addColorStop(0, "#151211"); v.addColorStop(.12, "#3A3533"); v.addColorStop(.42, "#5E5855"); v.addColorStop(.5, "#6C6662"); v.addColorStop(.58, "#5E5855"); v.addColorStop(.88, "#3A3533"); v.addColorStop(1, "#151211");
    g.fillStyle = v; g.fillRect(x, y0, w, y1 - y0);
    g.fillStyle = "rgba(255, 250, 242, .16)"; g.fillRect(x + w * .47, y0, Math.max(1, w * .05), y1 - y0);
  }
  function markierungen(xl) {
    const xb = b => xl + (b - .5) * BRETT * s;
    g.fillStyle = "rgba(38, 24, 16, .82)";
    // Punkte auf dem Anlauf und auf der Bahn
    const punkte = (d, liste, r) => { const y = Y(d); if (y < -20 || y > H + 20) return; for (const b of liste) { g.beginPath(); g.arc(xb(b), y, r, 0, 7); g.fill(); } };
    const reihe = [3, 5, 8, 11, 14, 26, 29, 32, 35, 37];
    punkte(-4.57, [...reihe, 20], .011 * s); punkte(-3.66, [...reihe, 20], .011 * s); punkte(-.12, [...reihe, 20], .008 * s);
    punkte(2.13, [3, 5, 8, 11, 14, 26, 29, 32, 35, 37], .009 * s);
    // Foul-Linie
    const yf = Y(0);
    if (yf > -10 && yf < H + 10) { g.fillStyle = "#17110E"; g.fillRect(xl, yf - .005 * s, laneW, Math.max(1.5, .01 * s)); }
    // Pfeile: außen näher an der Foul-Linie, in der Mitte am weitesten
    g.fillStyle = "rgba(34, 21, 14, .88)";
    for (const b of [5, 10, 15, 20, 25, 30, 35]) {
      const spitze = { 5: 3.96, 35: 3.96, 10: 4.27, 30: 4.27, 15: 4.57, 25: 4.57, 20: 4.88 }[b];
      const y = Y(spitze); if (y < -60 || y > H + 60) continue;
      const x = xb(b), lang = .19 * s, breit = BRETT * s * .55;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - breit, y - lang); g.lineTo(x, y - lang * .72); g.lineTo(x + breit, y - lang); g.closePath(); g.fill();
    }
    // Entfernungsmarken bei 34 bis 40 Fuß
    for (const b of [10, 30]) {
      const y0 = Y(10.36), y1 = Y(10.9);
      if (y1 < -10 || y0 > H + 10) continue;
      g.fillRect(xb(b) - .5, y0, 1.6, y1 - y0);
    }
    // Pinpunkte auf dem Deck
    g.fillStyle = "rgba(30, 20, 14, .5)";
    for (const [px, py] of PINS) { const y = Y(py); if (y < -10 || y > H + 10) continue; g.beginPath(); g.arc(xl + laneW / 2 + px * s, y, .026 * s, 0, 7); g.fill(); }
  }
  function oel(xl, betont) {
    const y0 = Math.max(Y(0), 0), y1 = Math.min(Y(OEL), H);
    if (y1 <= y0) return;
    const v = g.createLinearGradient(xl, 0, xl + laneW, 0);
    const a = .07 + betont * .1;
    const farbe = betont > .01 ? `rgba(${misch(255, 150, betont) | 0}, ${misch(250, 205, betont) | 0}, 255,` : "rgba(255, 250, 240,";
    v.addColorStop(0, farbe + "0)"); v.addColorStop(.18, farbe + (a * .45) + ")"); v.addColorStop(.5, farbe + a + ")"); v.addColorStop(.82, farbe + (a * .45) + ")"); v.addColorStop(1, farbe + "0)");
    g.fillStyle = v;
    const ende = Y(OEL - .9);
    g.fillRect(xl, y0, laneW, Math.min(ende, y1) - y0);
    // Das Öl läuft weich aus
    for (let i = 0; i < 6; i++) {
      const a0 = Y(OEL - .9 + i * .15), a1 = Y(OEL - .9 + (i + 1) * .15);
      if (a1 < 0 || a0 > H) continue;
      g.globalAlpha = 1 - (i + 1) / 7; g.fillRect(xl, a0, laneW, a1 - a0); g.globalAlpha = 1;
    }
  }
  function pinMalen(x, y, k, w, mx, alpha) {
    // x, y: Bahnmitte in Metern; leichte Perspektive von einer Kamera etwa 3,4 m über der Bildmitte
    const camX = 0, camY = cam + H / s / 2, hoch = 3.4;
    const kip = k * Math.PI / 2, cw = Math.cos(w), sw = Math.sin(w), sk = Math.sin(kip), ck = Math.cos(kip);
    const bx = X(mx + x), by = Y(y);
    if (by < -60 || by > H + 60) return;
    g.globalAlpha = alpha;
    // Schatten
    g.fillStyle = "rgba(10, 6, 4, .38)";
    g.beginPath(); g.ellipse(bx + (.02 + cw * sk * .19) * s, by + (.03 + sw * sk * .19) * s, (.07 + sk * .12) * s, .07 * s, w * sk, 0, 7); g.fill();
    for (let i = 0; i < PROFIL.length; i++) {
      const [h, r, rot] = PROFIL[i];
      const hz = h * ck, f = hz / (hoch - hz);
      const px = (mx + x + cw * h * sk), py = (y + sw * h * sk);
      const sx = X(px + (px - camX) * f), sy = Y(py + (py - camY) * f);
      const hell = 222 + (i / PROFIL.length) * 30;
      g.fillStyle = rot ? "#C8302A" : `rgb(${hell}, ${hell - 6}, ${hell - 14})`;
      g.beginPath(); g.arc(sx, sy, r * s * (1 + f * .6), 0, 7); g.fill();
    }
    // Glanz auf dem Kopf
    const [h] = PROFIL[13], hz = h * ck, f = hz / (hoch - hz);
    const px = (mx + x + cw * h * sk), py = (y + sw * h * sk);
    g.fillStyle = "rgba(255,255,255,.85)";
    g.beginPath(); g.arc(X(px + (px - camX) * f) - .008 * s, Y(py + (py - camY) * f) - .01 * s, .011 * s, 0, 7); g.fill();
    g.globalAlpha = 1;
  }

  function malen(z) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#0E0C0B"; g.fillRect(0, 0, B, H);
    const n = Math.ceil(B / 2 / (TEILUNG * s)) + 1;
    // Anlauf: Holz über die ganze Breite
    if (cam < 0) {
      const xl0 = X(-BAHN / 2);
      const x0 = xl0 - Math.ceil(xl0 / laneW) * laneW;
      for (let x = x0, i = 0; x < B; x += laneW, i++) holzStreifen(x, -8, 0, i * .83);
      const y1 = Math.min(H, Y(0));
      g.fillStyle = "rgba(24, 16, 10, .2)"; g.fillRect(0, 0, B, y1);
      // Kugelrückläufe hinten auf dem Anlauf, je einer zwischen zwei Bahnen
      for (let i = -n; i <= n; i++) {
        if (i % 2 !== 0) continue;
        const xr = X((i + .5) * TEILUNG), breite = .36 * s, ya = Y(-4.5), yb = Y(-2.7);
        if (yb < 0 || ya > H) continue;
        g.fillStyle = "#161211"; g.fillRect(xr - breite / 2, ya, breite, yb - ya);
        g.fillStyle = "#2C2523"; g.fillRect(xr - breite * .3, ya + 6, breite * .6, yb - ya - 12);
      }
    }
    for (let i = -n; i <= n; i++) {
      const xc = X(i * TEILUNG), xl = xc - laneW / 2;
      if (xc + TEILUNG * s < 0 || xc - TEILUNG * s > B) continue;
      holzStreifen(xl, 0, GRUBE, i * 1.37 + .4);
      // Pindeck etwas heller
      const yd0 = Y(DECK), yd1 = Y(GRUBE);
      if (yd1 > 0 && yd0 < H) {
        g.fillStyle = "rgba(255, 246, 230, .12)"; g.fillRect(xl, yd0, laneW, yd1 - yd0);
        g.fillStyle = "rgba(30, 18, 10, .35)"; g.fillRect(xl, yd0, laneW, 1.2);
      }
      rinne(xl - RINNE * s, RINNE * s, 0, GRUBE + .1);
      rinne(xl + laneW, RINNE * s, 0, GRUBE + .1);
      // Kappe zwischen den Bahnen
      const yk0 = Math.max(Y(0), 0), yk1 = Math.min(Y(DECK - .3), H);
      if (yk1 > yk0) {
        g.fillStyle = "#2B2522"; g.fillRect(xl + laneW + RINNE * s, yk0, KAPPE * s, yk1 - yk0);
        g.fillStyle = "rgba(242, 237, 227, .07)"; g.fillRect(xl + laneW + RINNE * s + 1, yk0, 1, yk1 - yk0);
      }
      // Seitenwände am Pindeck
      const ys0 = Math.max(Y(DECK - .3), 0), ys1 = Math.min(Y(GRUBE + 1.2), H);
      if (ys1 > ys0) { g.fillStyle = "#121010"; g.fillRect(xl + laneW + RINNE * s, ys0, KAPPE * s, ys1 - ys0); }
      // Grube
      const yg = Y(GRUBE);
      if (yg < H) {
        const v = g.createLinearGradient(0, yg, 0, yg + .9 * s);
        v.addColorStop(0, "#050404"); v.addColorStop(1, "#0B0909");
        g.fillStyle = v; g.fillRect(xl - RINNE * s, Math.max(0, yg), laneW + 2 * RINNE * s, H - Math.max(0, yg));
      }
      markierungen(xl);
      oel(xl, i === 0 ? z.oel : 0);
    }
    // Lichter über den Bahnen spiegeln sich im Lack
    for (let d = Math.floor((cam - 2) / 4.2) * 4.2 + 1.6; d < cam + H / s + 2; d += 4.2) {
      if (d > GRUBE - .5) break;
      const y = Y(d), r = 1.1 * s;
      const v = g.createLinearGradient(0, y - r, 0, y + r);
      v.addColorStop(0, "rgba(255, 248, 236, 0)"); v.addColorStop(.5, "rgba(255, 248, 236, .085)"); v.addColorStop(1, "rgba(255, 248, 236, 0)");
      g.fillStyle = v; g.fillRect(0, Math.max(y - r, Y(Math.max(0, cam))), B, 2 * r);
    }
    // Spur der Kugel, so wie das Scoring sie aufzeichnet
    if (z.spur > 0) {
      g.strokeStyle = "rgba(226, 65, 58, .85)"; g.lineWidth = 2; g.lineCap = "round"; g.setLineDash([]);
      g.beginPath();
      const bis = Math.min(z.dSpur, D0);
      let erster = true;
      for (let d = 0; d <= bis + .001; d += .12) {
        const dd = Math.min(d, bis), y = Y(dd);
        if (y < -40 || y > H + 40) { erster = true; continue; }
        if (erster) { g.moveTo(X(linieX(dd)), y); erster = false; } else g.lineTo(X(linieX(dd)), y);
      }
      g.globalAlpha = z.spur; g.stroke(); g.globalAlpha = 1;
      // Wendepunkt am Ende des Öls
      if (z.dSpur > OEL) { g.fillStyle = "#E2413A"; g.beginPath(); g.arc(X(linieX(OEL)), Y(OEL), 4, 0, 7); g.fill(); }
    }
    // Pins der Nachbarbahnen stehen still, unsere bewegen sich nach der Physik
    for (let i = -n; i <= n; i++) {
      if (i === 0) continue;
      const mx = i * TEILUNG; if (X(mx) < -TEILUNG * s || X(mx) > B + TEILUNG * s) continue;
      for (const [px, py] of PINS) pinMalen(px, py, 0, 0, mx, 1);
    }
    // Schatten der Kugel
    const kx = X(z.bx), ky = Y(z.by);
    if (z.kugelA > 0) {
      const v = g.createRadialGradient(kx + .03 * s, ky + .04 * s, KR * s * .2, kx + .03 * s, ky + .04 * s, KR * s * 1.5);
      v.addColorStop(0, `rgba(8, 4, 2, ${.55 * z.kugelA})`); v.addColorStop(1, "rgba(8, 4, 2, 0)");
      g.fillStyle = v; g.beginPath(); g.arc(kx + .03 * s, ky + .04 * s, KR * s * 1.5, 0, 7); g.fill();
    }
    // Unsere Pins, von hinten nach vorn gemalt
    const reihen = z.pins.map((p, i) => i).sort((a, b) => z.pins[a][1] - z.pins[b][1]);
    for (const i of reihen) {
      const [px, py, pk, pw] = z.pins[i];
      pinMalen(px, py, pk, pw, 0, 1 - glatt((py - GRUBE - .05) / .35));
    }
    // Abdunkeln: Nachbarn ruhiger, Ränder dunkel
    if (!vignette) {
      vignette = g.createRadialGradient(B / 2, H * .46, Math.min(B, H) * .3, B / 2, H * .46, Math.max(B, H) * .8);
      vignette.addColorStop(0, "rgba(10, 8, 7, 0)"); vignette.addColorStop(1, "rgba(10, 8, 7, .78)");
    }
    g.fillStyle = vignette; g.fillRect(0, 0, B, H);
    const seite = (x0, x1, links) => {
      const v = g.createLinearGradient(x0, 0, x1, 0);
      v.addColorStop(0, `rgba(12, 10, 9, ${links ? .62 : .08})`); v.addColorStop(1, `rgba(12, 10, 9, ${links ? .08 : .62})`);
      g.fillStyle = v; g.fillRect(x0, 0, x1 - x0, H);
    };
    const xl = X(-BAHN / 2 - RINNE), xr = X(BAHN / 2 + RINNE);
    if (xl > 0) seite(0, xl, true);
    if (xr < B) seite(xr, B, false);
    // Zu Beginn ist die Halle noch dunkel, nur die Kugel liegt im Licht
    if (z.dunkel > .005) {
      const v = g.createRadialGradient(kx, ky, KR * s * 1.6, kx, ky, Math.max(B, H) * .7);
      v.addColorStop(0, `rgba(10, 8, 7, ${z.dunkel * .15})`); v.addColorStop(.35, `rgba(10, 8, 7, ${z.dunkel * .75})`); v.addColorStop(1, `rgba(10, 8, 7, ${z.dunkel * .92})`);
      g.fillStyle = v; g.fillRect(0, 0, B, H);
    }
  }

  /* Zustand aus dem Scroll-Fortschritt */
  function zustand(p) {
    const z = { pins: PINS.map(([x, y]) => [x, y, 0, 0]), kugelA: 1 };
    let vx = 0, vy = 0;
    if (p < P_SIM) {
      const d = START + (D0 - START) * (p / P_SIM);
      z.by = d; z.bx = linieX(d); z.sim = -1;
      z.tempo = d < 0 ? tempo(0) * glatt((d - START) / .5) : tempo(d);
    } else {
      const t = (p - P_SIM) / (1 - P_SIM) * T_SIM, w = filmBild(t);
      z.bx = w[0]; z.by = w[1]; vx = w[2]; vy = w[3]; z.sim = t;
      z.tempo = Math.hypot(vx, vy) * 3.6;
      for (let i = 0; i < 10; i++) z.pins[i] = [w[4 + i * 4], w[5 + i * 4], w[6 + i * 4], w[7 + i * 4]];
    }
    z.dSpur = Math.max(0, z.by); z.spur = glatt(z.by / .6);
    z.dunkel = 1 - glatt((z.by - START) / 1.1);
    z.oel = glatt((z.by - 9.6) / 1.2) * (1 - glatt((z.by - 13.6) / 1.2));
    z.kugelA = 1 - glatt((z.by - GRUBE - .05) / .3);
    // Kamera: die Kugel bleibt bei 40 % der Höhe, am Ende hält das Bild die Pins in der Mitte
    const sicht = H / s, a = z.by - (schmal ? .36 : .4) * sicht, b = 18.7 - .56 * sicht, k = .3;
    z.cam = -k * Math.log(Math.exp(-a / k) + Math.exp(-b / k));
    return z;
  }

  function stationenSetzen(z) {
    const xLinks = X(-BAHN / 2 - RINNE), xRechts = X(BAHN / 2 + RINNE);
    const anfang = glatt((z.by - START - .25) / .5);
    for (const st of stationen) {
      // Das Schild wandert mit seiner Markierung, bleibt aber ein Stück lang auf Lesehöhe stehen
      const marke = (st.m - z.cam) * s, halt = Math.max(H * .38, st.h / 2 + 84);
      const y = marke + klemm(halt - marke, 0, 1.5 * s);
      let o;
      // am Handy wie am Computer: erst nach dem ersten Scrollen, damit Titel und KI-Hinweis frei stehen
      if (schmal) o = glatt((z.by - (st.m - 1.1)) / .5) * (1 - glatt((z.by - (st.m + 1.7)) / .5)) * anfang;
      else {
        const f = y / H;
        o = glatt((f - .06) / .14) * (1 - glatt((f - .66) / .16)) * anfang;
        let x = st.links ? xLinks - 56 - st.w : xRechts + 56;
        x = klemm(x, 18, B - st.w - 18);
        const linie = st.links ? xLinks - (x + st.w) : x - xRechts;
        st.el.style.setProperty("--x", x.toFixed(1) + "px");
        st.el.style.setProperty("--y", y.toFixed(1) + "px");
        st.el.style.setProperty("--linie", Math.max(0, linie).toFixed(1) + "px");
      }
      if (Math.abs(o - st.o) > .002) { st.o = o; st.el.style.setProperty("--o", o.toFixed(3)); }
    }
  }

  let altBx = null, altBy = null, alteWerte = "";
  function schritt(p) {
    jetzt = ruhig ? p : jetzt + (p - jetzt) * nach(.14);
    if (Math.abs(p - jetzt) < .00005) jetzt = p;
    const z = zustand(jetzt);
    cam = z.cam;
    // Kugel drehen: abrollen in Laufrichtung und ein wenig um die eigene Achse, wie beim Haken
    if (altBx !== null) {
      const dx = z.bx - altBx, dy = -(z.by - altBy), weg = Math.hypot(dx, dy);
      if (weg > 1e-5 && weg < 2) {
        const ax = -dy / weg, ay = dx / weg, rx = ax + dx / weg * .3, ry = ay + dy / weg * .3, l = Math.hypot(rx, ry);
        kugel.drehen(rx / l, ry / l, 0, weg / KR);
      }
    }
    const kschl = z.bx.toFixed(4) + "|" + z.by.toFixed(4);
    const sch = z.cam.toFixed(4) + "|" + kschl + "|" + (z.sim >= 0 ? z.sim.toFixed(4) : "");
    if (sch !== schluessel) {
      malen(z);
      if (z.bx !== altBx || z.by !== altBy || letzteX === null) kugel.malen();
      schluessel = sch;
    }
    altBx = z.bx; altBy = z.by;
    // Kugel-Leinwand an die richtige Stelle
    const D = kugel.durchmesser() / dpr, kx = X(z.bx), ky = Y(z.by);
    if (kx !== letzteX || ky !== letzteY) {
      kv.style.transform = `translate(${(kx - D / 2).toFixed(1)}px, ${(ky - D / 2).toFixed(1)}px) scale(${(1 - (1 - z.kugelA) * .25).toFixed(3)})`;
      kv.style.opacity = z.kugelA.toFixed(3);
      letzteX = kx; letzteY = ky;
    }
    // Titel: zieht mit dem Anlauf nach oben und wird schmaler
    const raus = glatt((z.by - START) / 1.5);
    held.style.setProperty("--held-weg", ((z.by - START) * s).toFixed(1) + "px");
    held.style.setProperty("--o", (1 - raus).toFixed(3));
    titel.style.setProperty("--breite", misch(schmal ? 124 : 150, schmal ? 100 : 112, raus).toFixed(1) + "%");
    held.style.visibility = raus > .995 ? "hidden" : "";
    stationenSetzen(z);
    // Messwerte
    const werte = komma(z.tempo) + "|" + Math.round(brettVon(z.bx)) + "|" + komma(Math.max(0, z.by), 2) + "|" + komma(winkel(Math.min(z.by, 18.1)));
    if (werte !== alteWerte) {
      const [t, b, st, w] = werte.split("|");
      mTempo.textContent = t; mBrett.textContent = b; mStrecke.textContent = st; mWinkel.textContent = w;
      alteWerte = werte;
    }
    messung.style.setProperty("--o", glatt((z.by - .1) / .5).toFixed(3));
    messung.style.setProperty("--winkel", z.by > 16.8 ? "1" : ".25");
    // Karte
    karteKugel.style.setProperty("--k", (klemm((z.by - START) / (KOPFPIN - START)) * karteH).toFixed(1) + "px");
    karteKnoepfe.forEach(k => k.classList.toggle("vorbei", z.by >= +k.dataset.ziel - .05));
  }
  const brettVon = x => klemm((x + BAHN / 2) / BRETT + .5, 1, 39);

  // Sprungmarken: zur Stelle scrollen, an der das Schild gut zu lesen ist
  karteKnoepfe.forEach(k => k.addEventListener("click", () => {
    const m = +k.dataset.ziel;
    const d = m <= START + .4 ? START : schmal ? m + .3 : m - .1 * H / s;
    const p = klemm((d - START) / (D0 - START) * P_SIM);
    const sz = szenen.bahn;
    scrollTo({ top: sz.top + p * (sz.h - H), behavior: ruhig ? "auto" : "smooth" });
  }));

  bildLaden("bilder/holz.avif", img => { holz = img; kachelBauen(); schluessel = ""; });
  bildLaden("bilder/kugel-textur.avif", img => { kugel.textur(img); letzteX = null; schluessel = ""; });
  return { groesse, schritt };
})();

/* ---------- 5 Wiederholung ---------- */
const wiederholung = (() => {
  const sektion = $("#strike"), buehne = $(".strike-buehne", sektion);
  const cv = $("#strikeBild"), g = cv.getContext("2d");
  const N = +sektion.dataset.bilder || 120, bilder = new Array(N).fill(null);
  const wort = $("#strike-titel"), text = $("#strikeText"), zeitEl = $("#strikeZeit");
  let jetzt = 0, schluessel = "", gestartet = false, geladen = 0;
  function laden() {
    if (gestartet) return; gestartet = true;
    const minSchritt = schmal ? 2 : 1, reihe = [], drin = new Set();
    for (let s = 16; s >= minSchritt; s /= 2) for (let i = 0; i < N; i += s) if (!drin.has(i)) { drin.add(i); reihe.push(i); }
    if (!drin.has(N - 1)) reihe.push(N - 1);
    let pos = 0;
    const weiter = () => {
      if (pos >= reihe.length) return;
      const i = reihe[pos++], img = new Image();
      img.decoding = "async";
      img.onload = () => { bilder[i] = img; geladen++; if (geladen === 1) cv.classList.add("bereit"); schluessel = ""; weiter(); };
      img.onerror = weiter;
      img.src = `wurf/${String(i).padStart(3, "0")}.avif`;
    };
    for (let k = 0; k < 5; k++) weiter();
  }
  const naechstes = i => { if (bilder[i]) return i; for (let d = 1; d < N; d++) { if (bilder[i - d]) return i - d; if (bilder[i + d]) return i + d; } return -1; };
  function groesse() { cv.width = Math.round(B * dpr); cv.height = Math.round(H * dpr); schluessel = ""; }
  function malen(f, zoom) {
    const i = Math.floor(f), t = f - i, a = naechstes(i);
    if (a < 0) return;
    const img = bilder[a], W = cv.width, Hh = cv.height;
    const sk = Math.max(W / img.naturalWidth, Hh / img.naturalHeight) * zoom;
    const w = img.naturalWidth * sk, h = img.naturalHeight * sk, x = (W - w) / 2, y = (Hh - h) * .45;
    g.globalAlpha = 1; g.drawImage(img, x, y, w, h);
    if (t > .02 && a === i && bilder[i + 1]) { g.globalAlpha = t; g.drawImage(bilder[i + 1], x, y, w, h); g.globalAlpha = 1; }
  }
  function schritt(p) {
    jetzt = ruhig ? p : jetzt + (p - jetzt) * nach(.14);
    if (Math.abs(p - jetzt) < .0002) jetzt = p;
    const lauf = klemm((jetzt - .04) / .66), f = lauf * (N - 1), zoom = 1.02 + lauf * .06;
    const k = f.toFixed(3);
    if (k !== schluessel) { malen(f, zoom); schluessel = k; }
    const sek = f / 24;
    zeitEl.textContent = "00:0" + Math.floor(sek) + "," + String(Math.floor((sek % 1) * 100)).padStart(2, "0");
    buehne.style.setProperty("--rauschen", (1 - glatt(jetzt / .05)).toFixed(3));
    // Das Wort Strike geht auf, wenn die Pins fliegen
    const auf = glatt((jetzt - .28) / .26), weg = glatt((jetzt - .66) / .08);
    wort.style.setProperty("--o", (auf * (1 - weg)).toFixed(3));
    wort.style.setProperty("--breite", misch(50, 150, auf).toFixed(1) + "%");
    wort.style.setProperty("--gross", misch(.86, 1, auf).toFixed(3));
    buehne.style.setProperty("--dunkel", glatt((jetzt - .7) / .12).toFixed(3));
    text.style.setProperty("--o", glatt((jetzt - .74) / .1).toFixed(3));
  }
  return { laden, groesse, schritt };
})();

/* ---------- 6 Ablauf: Spielzettel ---------- */
const ablauf = (() => {
  const zettel = $("#zettel"), eintraege = $$("#frames li");
  const X = '<svg viewBox="0 0 20 20"><path d="M3 3L17 17"/><path d="M17 3L3 17"/></svg>';
  let html = '<div class="z-name"><span>Spieler</span><b>Ihr Projekt</b></div>';
  for (let i = 0; i < 10; i++) {
    const wuerfe = i === 9 ? [X, X, X] : ["", X];
    html += `<div class="z-frame"><span class="z-nr">${i + 1}</span><span class="z-wuerfe">${wuerfe.map(w => `<span class="z-wurf${w ? "" : " leer"}">${w}</span>`).join("")}</span><span class="z-summe">${(i + 1) * 30}</span></div>`;
  }
  zettel.innerHTML = html;
  const frames = $$(".z-frame", zettel).map(el => ({ el, wuerfe: $$(".z-wurf:not(.leer)", el), summe: $(".z-summe", el), werte: [] }));
  let aktiv = -1;
  const setzen = (el, name, v, alt) => { if (alt !== undefined && Math.abs(v - alt) < .003) return alt; el.style.setProperty(name, v.toFixed(3)); return v; };
  function schritt(p) {
    const q = p * 10.6 - .3;
    frames.forEach((f, i) => {
      f.wuerfe.forEach((w, j) => {
        const t = f.wuerfe.length === 1 ? glatt((q - i - .05) / .3) : glatt((q - i - .05 - j * .22) / .2);
        f.werte[j] = setzen(w, "--zug", t, f.werte[j]);
      });
      f.werte[5] = setzen(f.summe, "--o", glatt((q - i - .45) / .2), f.werte[5]);
    });
    const a = klemm(Math.floor(q + .05), 0, 9);
    if (a !== aktiv) { aktiv = a; frames.forEach((f, i) => f.el.classList.toggle("aktiv", i === a)); }
    eintraege.forEach((li, i) => {
      // erst geht der alte Frame nach oben weg, dann kommt der neue von unten
      const rein = i === 0 ? 1 : glatt((q - i + .06) / .12), raus = i === 9 ? 0 : glatt((q - i - .82) / .12);
      li.style.setProperty("--o", (rein * (1 - raus)).toFixed(3));
      li.style.setProperty("--y", ((1 - rein) * 22 - raus * 22).toFixed(1) + "px");
    });
  }
  return { schritt };
})();

/* ---------- 7 Modernisierung ---------- */
const modern = (() => {
  const buehne = $(".modern-buehne"), kugel = $(".modern-kugel"), jahrAlt = $(".modern-jahr-alt"), jahrNeu = $(".modern-jahr-neu");
  let jetzt = 0, alt = -1;
  function schritt(p) {
    jetzt = ruhig ? p : jetzt + (p - jetzt) * nach(.12);
    if (Math.abs(jetzt - alt) < .0002) return;
    alt = jetzt;
    const kb = kugel.offsetWidth || 120, t = klemm((jetzt - .1) / .78);
    const x = misch(-kb * .6, B + kb * .6, t);
    buehne.style.setProperty("--x", x.toFixed(1) + "px");
    kugel.style.setProperty("--dreh", (x / (kb / 2) * 57.2958).toFixed(1) + "deg");
    jahrNeu.style.setProperty("--o", glatt((x - 160) / 120).toFixed(3));
    jahrAlt.style.setProperty("--o", (1 - glatt((x - (B - 260)) / 120)).toFixed(3));
  }
  return { schritt };
})();

/* ---------- 8 Licht ---------- */
const licht = (() => {
  const box = $("#lichtBild"), uv = $(".licht-uv", box), knoepfe = $$(".schalter-knopf");
  let modus = "liga", r = 0, mx = .62, my = .58, zx = .62, zy = .58, eigen = false, bw = 1, bh = 1, sicht = false;
  const setzen = e => { const b = box.getBoundingClientRect(); zx = klemm((e.clientX - b.left) / b.width); zy = klemm((e.clientY - b.top) / b.height); eigen = true; };
  box.addEventListener("pointermove", setzen);
  box.addEventListener("pointerdown", setzen);
  box.addEventListener("pointerleave", () => { eigen = false; });
  knoepfe.forEach(k => k.addEventListener("click", () => {
    modus = k.dataset.licht;
    knoepfe.forEach(x => x.setAttribute("aria-pressed", String(x === k)));
  }));
  if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => { sicht = e.isIntersecting; }, { rootMargin: "100px" }).observe(box);
  function groesse() { bw = box.offsetWidth; bh = box.offsetHeight; }
  function schritt(zeit) {
    if (!sicht) return;
    const ziel = modus === "schwarz" ? Math.hypot(bw, bh) * 1.1 : Math.max(110, bw * .17);
    if (!eigen && !ruhig && modus === "liga") { zx = .5 + .3 * Math.sin(zeit * .00037); zy = .58 + .2 * Math.sin(zeit * .00061 + 1.3); }
    const k = ruhig ? 1 : nach(.1);
    r += (ziel - r) * k; mx += (zx - mx) * (ruhig ? 1 : nach(.16)); my += (zy - my) * (ruhig ? 1 : nach(.16));
    uv.style.setProperty("--r", r.toFixed(1) + "px");
    uv.style.setProperty("--mx", (mx * 100).toFixed(2) + "%");
    uv.style.setProperty("--my", (my * 100).toFixed(2) + "%");
  }
  return { groesse, schritt };
})();

/* ---------- 9 Platzrechner ---------- */
const platz = (() => {
  const regler = $("#rBahnen"), zahl = $("#rBahnenZahl"), arten = $$("input[name=art]");
  const svg = $("#plan"), text = $("#planText");
  const aus = { laenge: $("#rLaenge"), breite: $("#rBreite"), flaeche: $("#rFlaeche"), montage: $("#rMontage") };
  const ART = {
    turnier: { name: "Turnierbahnen", sitz: 4.1, anlauf: 4.6, bahn: 18.29, technik: 3, paar: 3.45, bahnB: 1.054, wochen: n => Math.ceil(2 + n * .5) },
    kompakt: { name: "Kompaktbahnen", sitz: 3.4, anlauf: 2.6, bahn: 10, technik: 1.6, paar: 2.7, bahnB: .86, wochen: n => Math.ceil(1.5 + n * .35) }
  };
  const VB = { w: 46, h: 34.2 };
  const m = v => komma(v, 1).replace(",0", "");
  function zeichnen() {
    const n = +regler.value, art = arten.find(a => a.checked).value, a = ART[art];
    const L = a.sitz + a.anlauf + a.bahn + a.technik, W = n / 2 * a.paar + 1;
    zahl.textContent = n;
    regler.setAttribute("aria-valuetext", n + " Bahnen");
    aus.laenge.textContent = m(L) + " m";
    aus.breite.textContent = m(W) + " m";
    aus.flaeche.textContent = (Math.round(L * W / 10) * 10).toLocaleString("de-DE") + " m²";
    const wo = a.wochen(n); aus.montage.textContent = wo + " Wochen";
    text.textContent = `Grundriss von oben: ${n} ${a.name} nebeneinander, mit Sitzbereich, Anlauf und Pinsetter. Etwa ${m(L)} mal ${m(W)} Meter.`;
    // Schriftgröße so wählen, dass sie auch auf dem Handy lesbar bleibt
    const pxProM = (svg.clientWidth || 600) / VB.w, fs = Math.max(.9, 11.5 / pxProM);
    const x0 = (VB.w - W) / 2 + .2, y0 = 2.6, tasche = a.paar / 2;
    let o = `<defs><pattern id="schraffur" width="1" height="1" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1" height="1" fill="#F4EFE6"/><line x1="0" y1="0" x2="0" y2="1" stroke="#D9CFC1" stroke-width=".35"/></pattern></defs>`;
    o += `<rect x="${x0}" y="${y0}" width="${W}" height="${L}" fill="#FBF8F2" stroke="#1B1716" stroke-width=".18"/>`;
    o += `<rect x="${x0}" y="${y0}" width="${W}" height="${a.sitz}" fill="url(#schraffur)"/>`;
    const ya = y0 + a.sitz, yb = ya + a.anlauf, yt = yb + a.bahn;
    o += `<rect x="${x0}" y="${ya}" width="${W}" height="${a.anlauf}" fill="#EBD3AE"/>`;
    o += `<rect x="${x0}" y="${yt}" width="${W}" height="${a.technik}" fill="#2A2321"/>`;
    for (let i = 0; i < n; i++) {
      const xm = x0 + .5 + tasche * i + tasche / 2, xl = xm - a.bahnB / 2;
      o += `<rect x="${xl - .2}" y="${yb}" width="${a.bahnB + .4}" height="${a.bahn}" fill="#3A3330"/>`;
      o += `<rect x="${xl}" y="${yb}" width="${a.bahnB}" height="${a.bahn}" fill="#E0B57A"/>`;
      // Pins als kleine Punkte
      for (const [px, py] of [[0, 0], [-.15, .26], [.15, .26], [-.3, .52], [0, .52], [.3, .52], [-.45, .78], [-.15, .78], [.15, .78], [.45, .78]])
        o += `<circle cx="${xm + px * a.bahnB}" cy="${yt - 1.1 + py}" r=".07" fill="#1B1716"/>`;
      if (i % 2 === 1) o += `<rect x="${x0 + .5 + tasche * i - .22}" y="${ya + .4}" width=".44" height="${a.anlauf - .8}" rx=".2" fill="#1B1716"/>`;
    }
    o += `<line x1="${x0}" y1="${yb}" x2="${x0 + W}" y2="${yb}" stroke="#C8302A" stroke-width=".16"/>`;
    // Maßketten
    const yM = y0 - 1.3, xM = x0 - 1.1;
    o += `<g stroke="#1B1716" stroke-width=".09"><line x1="${x0}" y1="${yM}" x2="${x0 + W}" y2="${yM}"/><line x1="${x0}" y1="${yM - .4}" x2="${x0}" y2="${yM + .4}"/><line x1="${x0 + W}" y1="${yM - .4}" x2="${x0 + W}" y2="${yM + .4}"/>`;
    o += `<line x1="${xM}" y1="${y0}" x2="${xM}" y2="${y0 + L}"/><line x1="${xM - .4}" y1="${y0}" x2="${xM + .4}" y2="${y0}"/><line x1="${xM - .4}" y1="${y0 + L}" x2="${xM + .4}" y2="${y0 + L}"/></g>`;
    const schrift = `font-family="Instrument Sans, system-ui, sans-serif" font-size="${fs}"`;
    o += `<text x="${x0 + W / 2}" y="${yM - .55}" text-anchor="middle" ${schrift} font-weight="700" fill="#1B1716">${m(W)} m</text>`;
    o += `<text transform="translate(${xM - .55} ${y0 + L / 2}) rotate(-90)" text-anchor="middle" ${schrift} font-weight="700" fill="#1B1716">${m(L)} m</text>`;
    // Beschriftung der Zonen: daneben, wenn Platz ist, sonst innen
    const aussen = x0 + W + 1 + fs * 6.5 < VB.w;
    const tx = aussen ? x0 + W + .8 : x0 + .7, anker = "start";
    const zone = (y, t, hell) => `<text x="${tx}" y="${y}" text-anchor="${anker}" ${schrift} fill="${!aussen && hell ? "#F2EDE3" : "#5C544E"}" ${!aussen ? 'paint-order="stroke" stroke="' + (hell ? "#2A2321" : "#FBF8F2") + '" stroke-width="' + fs * .35 + '"' : ""}>${t}</text>`;
    o += zone(y0 + a.sitz / 2 + fs * .35, "Sitzbereich") + zone(ya + a.anlauf / 2 + fs * .35, "Anlauf") + zone(yb + a.bahn / 2, "Bahnen, " + komma(a.bahn, a.bahn % 1 ? 2 : 0) + " m") + zone(yt + a.technik / 2 + fs * .35, "Pinsetter", true);
    svg.setAttribute("viewBox", `0 0 ${VB.w} ${VB.h}`);
    svg.innerHTML = o;
  }
  regler.addEventListener("input", zeichnen);
  arten.forEach(a => a.addEventListener("change", zeichnen));
  return { zeichnen };
})();

/* ---------- 10 Hallen-Video und Anfrage ---------- */
const halle = $("#hallenVideo");
if (!ruhig && "IntersectionObserver" in window) {
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { halle.preload = "auto"; halle.play().catch(() => {}); } else halle.pause();
  }, { rootMargin: "200px" }).observe(halle);
}

const anfrage = $("#anfrage"), danke = $("#anfrageDanke");
const pruefungen = [
  { feld: $("#fName"), fehler: $("#fNameFehler"), ok: v => v.trim().length > 1, text: "Bitte geben Sie Ihren Namen an." },
  { feld: $("#fMail"), fehler: $("#fMailFehler"), ok: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()), text: "Bitte geben Sie eine E-Mail-Adresse an, unter der wir Sie erreichen." },
  { feld: $("#fText"), fehler: $("#fTextFehler"), ok: v => v.trim().length > 9, text: "Erzählen Sie uns in ein, zwei Sätzen, worum es geht." }
];
pruefungen.forEach(p => {
  p.feld.setAttribute("aria-describedby", p.fehler.id);
  p.feld.addEventListener("input", () => { if (p.feld.getAttribute("aria-invalid") === "true" && p.ok(p.feld.value)) { p.feld.removeAttribute("aria-invalid"); p.fehler.textContent = ""; } });
});
anfrage.addEventListener("submit", e => {
  e.preventDefault();
  let erstes = null;
  for (const p of pruefungen) {
    const ok = p.ok(p.feld.value);
    if (ok) p.feld.removeAttribute("aria-invalid"); else p.feld.setAttribute("aria-invalid", "true");
    p.fehler.textContent = ok ? "" : p.text;
    if (!ok && !erstes) erstes = p.feld;
  }
  if (erstes) { erstes.focus(); danke.hidden = true; return; }
  const name = $("#fName").value.trim().split(/\s+/)[0];
  const anliegen = $("input[name=anliegen]:checked", anfrage).value;
  const bahnen = $("#fBahnen").value;
  danke.textContent = `Danke, ${name}! Thema: ${anliegen}, Bahnen: ${bahnen}. Dreihundert ist eine Beispielseite, deshalb wurde nichts verschickt. Bei einer echten Firma käme jetzt innerhalb von zwei Werktagen eine Antwort.`;
  danke.hidden = false;
  anfrage.reset();
});

/* ---------- 11 Takt und Start ---------- */
const kopf = $("#kopf");
function messen() {
  B = innerWidth; H = innerHeight; schmal = B < 760; dpr = Math.min(2, devicePixelRatio || 1);
  for (const k in szenen) { const s = szenen[k]; s.top = s.el.getBoundingClientRect().top + scrollY; s.h = s.el.offsetHeight; }
  bahn.groesse(); wiederholung.groesse(); licht.groesse(); platz.zeichnen();
}
let altZeit = 0;
function rahmen(zeit) {
  takt = altZeit ? klemm((zeit - altZeit) / 16.7, .25, 40) : 1; altZeit = zeit;
  kopf.classList.toggle("fest", scrollY > 40);
  if (sichtbar("bahn")) bahn.schritt(fort("bahn"));
  if (fort("bahn") > .45 || sichtbar("strike", H * 2)) wiederholung.laden();
  if (sichtbar("strike")) wiederholung.schritt(fort("strike"));
  if (sichtbar("ablauf")) ablauf.schritt(fort("ablauf"));
  if (sichtbar("modern")) modern.schritt(fort("modern"));
  licht.schritt(zeit);
  requestAnimationFrame(rahmen);
}
let warte, alteBreite = innerWidth;
addEventListener("resize", () => {
  clearTimeout(warte);
  // Auf dem Handy ändert sich die Höhe beim Scrollen (Adressleiste); dann nur kurz neu messen
  warte = setTimeout(messen, innerWidth === alteBreite ? 250 : 120);
  alteBreite = innerWidth;
});
messen();
if (document.fonts) document.fonts.ready.then(messen);
addEventListener("load", messen);
requestAnimationFrame(rahmen);
