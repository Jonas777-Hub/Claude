// Baut at-remind.ts (eine Datei zum Einfügen im Supabase-Dashboard) aus logic.js + at-remind.src.ts.
// Aufruf: node aufgaben-termine/edge/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('.', import.meta.url);
const logic = readFileSync(new URL('../logic.js', dir), 'utf8');
const src = readFileSync(new URL('at-remind.src.ts', dir), 'utf8');
const [head, ...rest] = src.split('\nconst sb = ');
const out = `// @ts-nocheck\n// ERZEUGT von edge/build.mjs – nicht von Hand ändern (Quelle: at-remind.src.ts + ../logic.js)\n${head}\n\n// ---------- Logik aus logic.js (dieselbe wie in der App) ----------\n${logic}\n// ---------- Server ----------\nconst sb = ${rest.join('\nconst sb = ')}`;
writeFileSync(new URL('at-remind.ts', dir), out);
console.log('at-remind.ts geschrieben,', out.split('\n').length, 'Zeilen');
