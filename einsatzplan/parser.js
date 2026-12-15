// Liest einen Einsatzplan-PDF (Gantt-Export) direkt im Browser aus.
// Texte (Namen, Firmen, Balken-Beschriftungen) kommen aus der Textebene,
// die Balken selbst werden aus den Farben der gerenderten Seite erkannt.
// Es wird nichts hochgeladen: alles passiert lokal im Browser.
import * as pdfjs from './vendor/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;

const MONTHS = { januar: 0, februar: 1, 'märz': 2, maerz: 2, april: 3, mai: 4, juni: 5, juli: 6, august: 7, september: 8, oktober: 9, november: 10, dezember: 11 };
const SCALE = 5;

// Farben im Plan (RGB)
const PALETTE = [
  ['work', [255, 153, 255]],      // rosa Balken = Einsatz
  ['other', [230, 153, 77]],      // orange Balken = Sonderprojekt
  ['abs', [242, 242, 242]],       // hellgrauer Balken = Abwesenheit
  ['bg', [255, 255, 255]],
  ['bgwe', [204, 204, 204]],
  ['bgbr', [180, 230, 180]],      // hellgrün = Brückentag
  ['bghol', [102, 12, 35]],       // dunkelrot = Feiertag
  ['ink', [0, 0, 0]],
];
const STRIPS = [['genehmigt', [0, 255, 0]], ['rot', [255, 0, 0]], ['offen', [230, 230, 230]]];

function nearest(rgb, list, max = 40) {
  let best = null, bd = 1e9;
  for (const [n, c] of list) {
    const d = Math.hypot(rgb[0] - c[0], rgb[1] - c[1], rgb[2] - c[2]);
    if (d < bd) { bd = d; best = n; }
  }
  return bd <= max ? best : null;
}
const iso = d => d.toISOString().slice(0, 10);

export async function parsePlanPdf(arrayBuffer, onProgress = () => {}) {
  onProgress('PDF wird geöffnet …');
  const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const meta = await doc.getMetadata().catch(() => ({ info: {} }));
  const people = [];
  const calVotes = {};
  let days = null;

  for (let pn = 1; pn <= doc.numPages; pn++) {
    onProgress(`Seite ${pn} von ${doc.numPages} wird gelesen …`);
    const page = await doc.getPage(pn);
    const vp1 = page.getViewport({ scale: 1 });
    const H = vp1.height;
    const tc = await page.getTextContent();
    const items = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str.trim(), x: i.transform[4], y: H - i.transform[5], w: i.width }));

    // --- Zeitachse: "Woche 52 - 21 Dezember 2026" + "Mo. 21"
    const weeks = items.map(i => ({ i, m: i.s.match(/^Woche\s+(\d+)\s*-\s*(\d{1,2})\.?\s+([A-Za-zÄÖÜäöü]+)\s+(\d{4})/) })).filter(o => o.m)
      .map(({ i, m }) => ({ x: i.x, y: i.y, kw: +m[1], date: new Date(Date.UTC(+m[4], MONTHS[m[3].toLowerCase()], +m[2])) }))
      .sort((a, b) => a.x - b.x);
    let mons = items.filter(i => /^Mo\.\s*\d+$/.test(i.s)).sort((a, b) => a.x - b.x);
    // neueres Format: Tageskopf „14.12.2026“ statt „Mo. 14“
    const dates = items.map(i => ({ i, m: i.s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/) })).filter(o => o.m)
      .map(({ i, m }) => ({ ...i, t: Date.UTC(+m[3], +m[2] - 1, +m[1]) })).sort((a, b) => a.x - b.x);
    const byDate = !(weeks.length && mons.length >= 2) && weeks.length && dates.length >= 2;
    if (!weeks.length || (mons.length < 2 && !byDate)) { if (pn === 1) throw new Error('In der PDF wurde keine Zeitachse („Woche …“ mit „Mo. 14“ oder „14.12.2026“) gefunden.'); continue; }
    const start = weeks[0].date;
    let DW, X0;
    if (byDate) {
      const a = dates[0], b = dates[dates.length - 1];
      DW = (b.x - a.x) / ((b.t - a.t) / 864e5);
      X0 = a.x - 0.132 * DW - ((a.t - start.getTime()) / 864e5) * DW;   // linke Kante des ersten Tages
      mons = dates;
    } else {
      DW = (mons[mons.length - 1].x - mons[0].x) / ((mons.length - 1) * 7);
      X0 = mons[0].x - 0.21 * DW;           // linke Kante des ersten Montags
    }
    const nDays = weeks.length * 7;
    const pageDays = Array.from({ length: nDays }, (_, k) => iso(new Date(start.getTime() + k * 864e5)));
    if (!days) days = pageDays;
    const headY = Math.max(...mons.map(m => m.y));
    const dayAreaX = X0 - 0.5;

    // --- Spaltenköpfe für die Stammdaten
    // Spaltenköpfe stehen zentriert über den Werten → Grenze knapp links davon
    const hx = (re, def) => { const h = items.find(i => re.test(i.s) && i.y < headY + 1); return h ? h.x - 2.5 : def; };
    const cVor = hx(/Vorname/, 51), cKst = hx(/Kostenstelle/, 64), cTzug = hx(/^\d*_?\*?T-Zug$/, 97);

    // --- Zeilen: laufende Nummer ganz links
    const rowNums = items.filter(i => i.x < 24 && /^\d+$/.test(i.s) && i.y > headY + 1).sort((a, b) => a.y - b.y);
    if (!rowNums.length) continue;

    // --- Seite rendern für die Balkenfarben
    onProgress(`Seite ${pn}: Balken werden erkannt …`);
    const vp = page.getViewport({ scale: SCALE });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const vote = (pts, list, max) => { const c = {}; for (const [x, y] of pts) { const n = nearest(px(x, y), list, max); if (n && n !== 'ink') c[n] = (c[n] || 0) + 1; } let b = null, bn = 0; for (const k in c) if (c[k] > bn) { b = k; bn = c[k]; } return b; };
    const px = (x, y) => { const X = Math.round(x * SCALE), Y = Math.round(y * SCALE); if (X < 0 || Y < 0 || X >= img.width || Y >= img.height) return [255, 255, 255]; const o = (Y * img.width + X) * 4; return [img.data[o], img.data[o + 1], img.data[o + 2]]; };

    rowNums.forEach((rn, ri) => {
      const yTop = rn.y - 3.2, yBot = ri + 1 < rowNums.length ? rowNums[ri + 1].y - 3.2 : rn.y + 3;
      // Texte auf Höhe einer Zeilen-Grundlinie gehören immer zu der nächstgelegenen Zeile (bei eng stehenden Zeilen liegt die Grenze sonst genau auf den Daten)
      const near = i => { let b = null, bd = 1.2; for (const r of rowNums) { const d = Math.abs(i.y - r.y); if (d < bd) { bd = d; b = r; } } return b; };
      const rowItems = items.filter(i => { if (i.y <= headY + 0.5) return false; const n = near(i); return n ? n === rn : i.y >= yTop && i.y < yBot; });
      const line = rowItems.filter(i => Math.abs(i.y - rn.y) < 1.2 && i.x < dayAreaX).sort((a, b) => a.x - b.x);
      const pick = (a, b) => line.filter(i => i.x >= a - 1 && i.x < b - 1).map(i => i.s).join(' ').trim();
      const pnrNach = pick(rn.x + rn.w + 1, cVor);
      const m = pnrNach.match(/^(\d+)\s*(.*)$/);
      const pnr = m ? m[1] : '', nach = (m ? m[2] : pnrNach).trim();
      const vor = pick(cVor, cKst);
      let firma = pick(cKst, cTzug).replace(/^\d{3,}\s*/, '');
      firma = firma.replace(/\s+(d\.o\.o\.|s\.r\.o\.|gmbh|ag|sp\. z o\.o\.)$/i, '').trim();
      const nums = line.filter(i => i.x >= cTzug && i.x < dayAreaX - 4).map(i => i.s);
      if (!nach && !pnr) return;

      // Spuren (Lanes): Zeilen-Grundlinie + Grundlinien der Balkentexte
      const lanes = [];
      const addLane = y => { if (!lanes.some(l => Math.abs(l - y) < 1.2)) lanes.push(y); };
      rowItems.filter(i => i.x >= dayAreaX - 1).forEach(i => addLane(i.y));
      if (!lanes.length) addLane(rn.y + 0.2);

      const dayMap = {};
      for (const ly of lanes) {
        const labels = rowItems.filter(i => Math.abs(i.y - ly) < 1.2 && i.x >= dayAreaX - 1).sort((a, b) => a.x - b.x);
        // Halbtags-Slots klassifizieren
        const slots = [];
        for (let k = 0; k < nDays * 2; k++) {
          const x = X0 + (k + 0.5) * DW / 2;
          const xs = [-1.6, -0.8, 0, 0.8, 1.6].map(o => x + o * DW / 10.03);
          // Balkenfarbe: nur Balken-Farben zählen (der graue Balkenrand ist kein Hintergrund), mind. 4 von 15 Punkten
          const fc = {}; for (const xx of xs) for (const dy of [-1.95, -1.3, -0.6]) { const n = nearest(px(xx, ly + dy), PALETTE, 45); if (n === 'work' || n === 'other' || n === 'abs') fc[n] = (fc[n] || 0) + 1; }
          let kind = null, kn = 3; for (const k in fc) if (fc[k] > kn) { kind = k; kn = fc[k]; }
          // Statusstreifen: unter dem Balken (älteres Format) oder im Balken unten (neueres Format)
          const strip = kind === 'abs' ? (() => { const a = vote(xs.map(xx => [xx, ly + 0.3]), STRIPS, 60), b = vote(xs.map(xx => [xx, ly - 0.6]), STRIPS.filter(x => x[0] !== 'offen'), 60); return a && a !== 'offen' ? a : b || a; })() : null;
          slots.push(kind ? { kind, strip } : null);
        }
        // Läufe bilden und Beschriftung zuordnen
        let runStart = -1;
        for (let k = 0; k < slots.length; k++) {
          const s = slots[k], prev = slots[k - 1];
          if (!s) { runStart = -1; continue; }
          if (!prev || prev.kind !== s.kind || prev.strip !== s.strip) runStart = k;
          const runX = X0 + runStart * DW / 2 - 1.5, sx = X0 + (k + 1) * DW / 2;
          const lab = labels.filter(l => l.x >= runX && l.x < sx).pop();
          s.label = lab ? lab.s : '';
        }
        for (let d = 0; d < nDays; d++) {
          const a = slots[2 * d], b = slots[2 * d + 1];
          for (const [s, other] of [[a, b], [b, a]]) {
            if (!s) continue;
            const half = !other || other.kind !== s.kind;
            (dayMap[pageDays[d]] ||= []).push({ l: s.label, k: s.kind, s: s.strip, half });
            if (!half) break;
          }
        }
      }
      // Kalender (Feiertag / Brückentag / Wochenende) per Mehrheitsentscheid
      for (let d = 0; d < nDays; d++) {
        const cx = X0 + (d + 0.5) * DW;
        const c = vote([-3, -1.5, 0, 1.5, 3].flatMap(o => [[cx + o, rn.y - 2.6], [cx + o, rn.y - 2.2]]), PALETTE, 45);
        if (c && c.startsWith('bg')) ((calVotes[pageDays[d]] ||= {})[c] = (calVotes[pageDays[d]][c] || 0) + 1);
      }
      people.push(buildPerson({ pnr, nach, vor, firma, nums, dayMap }));
    });
    page.cleanup();
  }
  if (!people.length) throw new Error('Keine Mitarbeiterzeilen gefunden. Ist das der richtige Einsatzplan?');

  const cal = {};
  for (const [d, v] of Object.entries(calVotes)) {
    const tot = Object.values(v).reduce((a, b) => a + b, 0);
    if ((v.bghol || 0) > tot * 0.2) cal[d] = 'feiertag';
    else if ((v.bgbr || 0) > tot * 0.2) cal[d] = 'betriebsruhe';
  }
  const cd = (meta.info && meta.info.CreationDate || '').match(/D:(\d{4})(\d{2})(\d{2})/);
  const stand = cd ? `${cd[3]}.${cd[2]}.${cd[1]}` : new Date().toLocaleDateString('de-DE');
  return { days, cal, people, stand };
}

// ---------- Codes aus dem Plan in Status übersetzen ----------
function act(l) {
  const map = [['EM-SP', 'Pult (EM-SP)'], ['EM-SV', 'Verdrahtung (EM-SV)'], ['EM-SA', 'Aufbau (EM-SA)'], ['EM-AV', 'Aufbau (EM-AV)'], ['EM-SÄ', 'HW-Änderung (EM-SÄ)'],
    ['Meister', 'Meister'], ['Gruppenleiter', 'Gruppenleiter'], ['Vorarbeiter', 'Vorarbeiter'], ['KEK', 'EM-KEK']];
  for (const [k, v] of map) if (l.includes(k)) return v;
  return l ? l.replace(/^H\d\s*/, '').replace(/[_\s]+$/, '').slice(0, 40) : 'Einsatz';
}
function absCode(x) {
  const l = x.l || '';
  if (x.s === 'rot') return 'K';
  if (/Allgemein/i.test(l) || /^AB_/.test(l)) return 'AB';
  if (/UUZ/.test(l)) return 'UU';   // unbezahlter Urlaub
  if (/TFR/.test(l)) return 'TZ';   // tariflicher Urlaub (T-ZUG)
  if ((/ZK/.test(l) && !/TU/.test(l)) || /FZA/.test(l)) return 'ZA';
  if (x.s === 'offen' && !/TU/.test(l)) return 'AB';
  return 'U';
}
const NAMES = { U: 'Urlaub', UU: 'Unbezahlter Urlaub', TZ: 'T-ZUG-Urlaub', AB: 'Abwesend (AB allgemein)', ZA: 'Zeitausgleich', K: 'Krank / AU' };
const HALF = { U: 'Urlaub', UU: 'unbezahlter Urlaub', TZ: 'T-ZUG-Urlaub', AB: 'abwesend', ZA: 'Zeitausgleich', K: 'krank' };
function num(s) { if (s == null) return null; const v = parseFloat(String(s).replace(',', '.')); return isNaN(v) || v <= -9999 ? null : v; }

function buildPerson({ pnr, nach, vor, firma, nums, dayMap }) {
  const days = {};
  for (const [d, v] of Object.entries(dayMap)) {
    const ab = v.filter(x => x.k === 'abs'), wk = v.filter(x => x.k !== 'abs');
    const full = ab.filter(x => !x.half);
    let e = null;
    if (full.length) { const c = absCode(full[0]); e = { s: c, t: c === 'ZA' ? 'Zeitausgleich (' + ((full[0].l.match(/FZA|ZK/) || ['ZK'])[0]) + ')' : NAMES[c] }; }
    else if (ab.length) { const c = absCode(ab[0]); e = { s: c, h: 1, t: '½ Tag ' + HALF[c] }; }
    else if (wk.length) {
      const l = wk[0].l || '';
      if (/Erste Hilfe|Bediener|Mitgänger|Schulung|Kurs/i.test(l)) e = { s: 'S', t: 'Schulung' };
      else e = { s: 'X', t: wk[0].k === 'other' && l ? l.slice(0, 40) : act(l) };
    }
    if (e) days[d] = e;
  }
  // nums: [T-Zug, T-Zug geplant, Urlaub ab heute, Urlaub bestätigt, Stand ZK, …]
  const info = { urlaub: num(nums[2]), urlaubBest: num(nums[3]), zk: num(nums[4]) };
  // häufigste Tätigkeit → Vorschlag für den Bereich
  const cnt = {};
  Object.values(days).forEach(e => { if (e.s === 'X') { const k = /Pult/.test(e.t) ? 'Pult' : /Verdrahtung/.test(e.t) ? 'Verdrahtung' : /Aufbau/.test(e.t) ? 'Aufbau' : null; if (k) cnt[k] = (cnt[k] || 0) + 1; } });
  const topAct = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  return { id: pnr || (nach + '|' + vor), pnr: pnr || '–', nach, vor, firma, bereich: null, act: topAct, info, days };
}

/* Text einer beliebigen PDF zeilenweise (z. B. Stückliste) */
export async function pdfLines(arrayBuffer) {
  const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const out = [];
  for (let pn = 1; pn <= doc.numPages; pn++) {
    const page = await doc.getPage(pn);
    const tc = await page.getTextContent();
    const items = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str.trim(), x: i.transform[4], y: -i.transform[5] }));
    items.sort((a, b) => a.y - b.y || a.x - b.x);
    let cur = null;
    for (const it of items) {
      if (!cur || Math.abs(it.y - cur.y) > 3) { cur = { y: it.y, parts: [] }; out.push(cur); }
      cur.parts.push(it);
    }
  }
  return out.map(l => l.parts.sort((a, b) => a.x - b.x).map(p => p.s));
}
