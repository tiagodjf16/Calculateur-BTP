// Assemble l'application en un seul fichier autonome : ppf-app.html
// Usage : node outils/build.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const lis = (...p) => readFileSync(join(racine, ...p), 'utf8');
const uri = (type, ...p) => `data:${type};base64,${readFileSync(join(racine, ...p)).toString('base64')}`;
const img = (...p) => (existsSync(join(racine, 'assets', 'img', ...p)) ? uri('image/webp', 'assets', 'img', ...p) : '');
const dossier = (d) => Object.fromEntries(readdirSync(join(racine, 'assets', 'img', d)).filter(f => f.endsWith('.webp')).sort().map(f => [f.replace('.webp', ''), img(d, f)]));

const IMG = { yt: dossier('yt'), prod: dossier('prod') };
for (const n of ['logo', 'boule', 'tour', 'or', 'podium', 'macro', 'etape1', 'etape2']) IMG[n] = img(`${n}.webp`);
const ORBITE = Object.values(dossier('orbite'));
const FRANCE = JSON.parse(lis('assets', 'geo', 'france.json'));

const css = lis('src', 'styles.css')
  .replace('__FONT_NORMAL__', uri('font/woff2', 'assets', 'fonts', 'archivo-normal.woff2'))
  .replace('__FONT_ITALIC__', uri('font/woff2', 'assets', 'fonts', 'archivo-italic.woff2'));
const assets = `const IMG = ${JSON.stringify(IMG)};\nconst ORBITE = ${JSON.stringify(ORBITE)};\nconst FRANCE = ${JSON.stringify(FRANCE)};`;

const html = lis('src', 'index.html')
  .replace('/*__CSS__*/', () => css)
  .replace('/*__DATA__*/', () => lis('src', 'data.js'))
  .replace('/*__ASSETS__*/', () => assets)
  .replace('/*__JS__*/', () => lis('src', 'app.js'));

writeFileSync(join(racine, 'ppf-app.html'), html);
console.log(`ppf-app.html : ${(html.length / 1048576).toFixed(2)} Mo, ${ORBITE.length} vues en orbite`);
