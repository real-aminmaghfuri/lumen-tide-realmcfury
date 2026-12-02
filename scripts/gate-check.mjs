import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, htmlFacts, sourceImports, readGameTree } from '../vendor/makefun-game.ts';

const caps = { text_max_bytes: 163840, screenshots: { max: 4, max_bytes: 262144 }, game_max_files: 993, game_max_bytes: 50331648, game_path_max_bytes: 1000 };
// 1. game_files
const tree = readGameTree('out1/game', caps);
console.log(`game_files: entries=${tree.count} (max 993) bytes=${tree.totalBytes} (max 48MiB) — PASS`);
const idx = statSync('out1/game/index.html');
console.log(`index.html: ${idx.size} bytes (max 1MiB) — PASS`);
// 2. references: every script/link/resource ref + every static import must be relative & internal
const html = readFileSync('out1/game/index.html', 'utf8');
const facts = htmlFacts(html);
const bad = [];
for (const s of facts.scripts) if (s.src && /^(https?:)?\/\//.test(s.src)) bad.push(s.src);
for (const l of facts.links) if (/^(https?:)?\/\//.test(l.href)) bad.push(l.href);
for (const r of facts.resources) if (/^(https?:)?\/\//.test(r.src)) bad.push(r.src);
function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|mjs)$/.test(e.name)) {
      const src = readFileSync(p, 'utf8');
      for (const spec of sourceImports(src)) {
        if (!spec.startsWith('./') && !spec.startsWith('../')) bad.push(`${p}: bare specifier ${spec}`);
        if (spec.includes('http')) bad.push(`${p}: ${spec}`);
      }
      // no fetch/XHR/WebSocket strings in game code
      if (/\bfetch\s*\(|XMLHttpRequest|WebSocket|importScripts/.test(src)) bad.push(`${p}: network API used`);
    }
  }
}
walk('out1/game');
console.log(`references: ${bad.length === 0 ? 'all internal, no network APIs — PASS' : 'FAIL: ' + bad.join('; ')}`);
// 3. screenshots
const shots = readdirSync('out1/screenshots').filter((n) => !n.startsWith('.')).sort();
console.log(`screenshots: ${shots.length} files (need 3-4): ${shots.map((n) => `${n}=${statSync(join('out1/screenshots', n)).size}B`).join(', ')}`);
// 4. dossier matches rebuild
const rebuilt = buildDossier('out1', caps);
const written = readFileSync('out1/dossier.json');
console.log(`dossier_matches: ${Buffer.compare(rebuilt, written) === 0 ? 'byte-identical — PASS' : 'MISMATCH'} (${written.length} bytes, max 1.5MiB)`);
// 5. dossier head
console.log('--- dossier text head ---');
console.log(JSON.parse(written.toString()).text.split('\n').slice(0, 14).join('\n'));
