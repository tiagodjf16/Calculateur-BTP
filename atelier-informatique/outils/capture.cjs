#!/usr/bin/env node
/*
 * Banc d'essai visuel : lance le site avec le serveur PHP intégré, ouvre des pages
 * dans Chromium et enregistre des captures.
 *
 *   node outils/capture.cjs "accueil:/:1440" "accueil-tel:/:390:844:ecran"
 *
 * Chaque cible s'écrit  nom:chemin:largeur[:hauteur][:mode]
 *   mode = plein (page entière, par défaut) | ecran (ce qui tient à l'écran) | tranches (une image par hauteur d'écran)
 * Variables : SORTIE (dossier des images), SCRIPT (fichier .cjs exportant async (page, nom) => {} joué avant la capture),
 *             DONNEES (dossier de données d'essai), MAINTENANT (date simulée, ex. "2026-12-01 10:00"),
 *             PAUSE (attente en ms après chaque défilement en mode tranches, 120 par défaut)
 */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { chromium } = require('playwright');

const RACINE = path.resolve(__dirname, '..');
const SORTIE = process.env.SORTIE || path.join(RACINE, '.essais', 'captures');
const DONNEES = process.env.DONNEES || path.join(RACINE, '.essais', 'donnees');

function portLibre() {
  return new Promise((ok) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
}
async function attendre(port) {
  for (let i = 0; i < 80; i++) {
    const pret = await new Promise((ok) => { const c = net.connect(port, '127.0.0.1', () => { c.end(); ok(true); }); c.on('error', () => ok(false)); });
    if (pret) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('le serveur PHP ne répond pas');
}

async function lancerServeur(extraEnv = {}) {
  const port = await portLibre();
  fs.mkdirSync(DONNEES, { recursive: true });
  const env = { ...process.env, ATELIER_DONNEES: DONNEES, ATELIER_COURRIELS: path.join(DONNEES, 'courriels'), PHP_CLI_SERVER_WORKERS: '4', ...extraEnv };
  if (process.env.MAINTENANT) env.ATELIER_MAINTENANT = process.env.MAINTENANT;
  const php = spawn('php', ['-d', 'display_errors=1', '-d', 'error_reporting=E_ALL', '-S', `127.0.0.1:${port}`, '-t', path.join(RACINE, 'site')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  const journal = [];
  php.stderr.on('data', (d) => { const t = String(d); if (/Warning|Error|Notice|Deprecated|Fatal|Parse/i.test(t)) journal.push(t.trim()); });
  await attendre(port);
  return { port, base: `http://127.0.0.1:${port}`, journal, arreter: () => php.kill('SIGTERM') };
}

/* Sert le dossier apercu/ tel quel, avec les mêmes restrictions qu'une page de démonstration publiée. */
async function lancerStatique() {
  const http = require('node:http');
  const dossier = path.join(RACINE, 'apercu');
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' };
  const serveur = http.createServer((req, res) => {
    const chemin = decodeURIComponent(req.url.split('?')[0]);
    const fichier = path.join(dossier, chemin === '/' ? 'index.html' : chemin);
    if (!fichier.startsWith(dossier) || !fs.existsSync(fichier) || fs.statSync(fichier).isDirectory()) { res.writeHead(404); res.end('absent'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(fichier)] || 'application/octet-stream',
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'none'; object-src 'none'" });
    fs.createReadStream(fichier).pipe(res);
  });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  const port = serveur.address().port;
  return { port, base: `http://127.0.0.1:${port}`, journal: [], arreter: () => serveur.close() };
}

async function principal() {
  const cibles = process.argv.slice(2);
  if (!cibles.length) { console.error('Indiquez au moins une cible, ex. "accueil:/:1440"'); process.exit(2); }
  fs.mkdirSync(SORTIE, { recursive: true });
  const serveur = process.env.APERCU ? await lancerStatique() : await lancerServeur();
  const navigateur = await chromium.launch();
  const script = process.env.SCRIPT ? require(path.resolve(process.env.SCRIPT)) : null;
  let erreurs = 0;
  try {
    for (const cible of cibles) {
      const [nom, chemin, largeur = '1440', hauteur = '900', mode = 'plein'] = cible.split(':');
      const contexte = await navigateur.newContext({ viewport: { width: +largeur, height: +hauteur }, deviceScaleFactor: +(process.env.ECHELLE || 1), locale: 'fr-FR', timezoneId: 'Europe/Paris', isMobile: +largeur < 600, hasTouch: +largeur < 600 });
      const page = await contexte.newPage();
      page.on('console', (m) => { if (m.type() === 'error') { erreurs++; console.log(`  [console] ${nom}: ${m.text()}`); } });
      page.on('pageerror', (e) => { erreurs++; console.log(`  [erreur js] ${nom}: ${e.message}`); });
      page.on('requestfailed', (r) => { erreurs++; console.log(`  [échec] ${nom}: ${r.url()}`); });
      page.on('response', (r) => { if (r.status() >= 400) { erreurs++; console.log(`  [${r.status()}] ${nom}: ${r.url()}`); } });
      await page.goto(serveur.base + chemin, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
      if (script) await script(page, nom, serveur);
      await page.waitForTimeout(250);
      if (mode === 'tranches') {
        const total = await page.evaluate(() => document.documentElement.scrollHeight);
        let n = 0;
        for (let y = 0; y < total; y += +hauteur) {
          await page.evaluate((v) => window.scrollTo(0, v), y);
          await page.waitForTimeout(+process.env.PAUSE || 120);
          await page.screenshot({ path: path.join(SORTIE, `${nom}-${String(++n).padStart(2, '0')}.png`) });
        }
        console.log(`✓ ${nom} : ${n} tranches (${total}px)`);
      } else {
        await page.screenshot({ path: path.join(SORTIE, `${nom}.png`), fullPage: mode === 'plein' });
        const dim = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, debord: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
        console.log(`✓ ${nom} : ${largeur}px, page de ${dim.h}px${dim.debord > 0 ? `, DÉBORDEMENT horizontal de ${dim.debord}px` : ''}`);
      }
      await contexte.close();
    }
  } finally {
    await navigateur.close();
    serveur.arreter();
  }
  [...new Set(serveur.journal)].slice(0, 20).forEach((l) => console.log('  [php] ' + l));
  console.log(`Images dans ${SORTIE}${erreurs ? ` — ${erreurs} anomalie(s)` : ''}`);
}

module.exports = { lancerServeur, lancerStatique, RACINE };
if (require.main === module) principal().catch((e) => { console.error(e); process.exit(1); });
