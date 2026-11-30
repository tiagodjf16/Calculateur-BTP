#!/usr/bin/env node
/*
 * Fabrique l'aperçu sans serveur : un dossier apercu/ qui contient toutes les pages du site
 * réunies dans un seul index.html, consultable sans PHP (c'est ce qui est publié comme lien de démonstration).
 *
 *   node outils/apercu.mjs
 *
 * Le site en ligne, lui, se trouve dans site/ et n'a pas besoin de cette étape.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(RACINE, 'site');
const SORTIE = path.join(RACINE, 'apercu');
const PAGES = ['', 'services', 'tarifs', 'pc-sur-mesure', 'configurateur', 'sites-web', 'reservation', 'contact', 'mentions-legales', 'admin'];

const donneesVides = fs.mkdtempSync(path.join(os.tmpdir(), 'apercu-'));
function rendre(page) {
  const fichier = path.join(SITE, page, 'index.php');
  if (!fs.existsSync(fichier)) return null;
  return execFileSync('php', ['-d', 'display_errors=stderr', fichier], {
    env: { ...process.env, ATELIER_APERCU: '1', ATELIER_DONNEES: donneesVides },
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  });
}
const entre = (html, debut, fin) => { const a = html.indexOf(debut); const b = html.indexOf(fin, a); return a < 0 || b < 0 ? '' : html.slice(a, b + fin.length); };
const attribut = (balise, nom) => (balise.match(new RegExp(nom + '="([^"]*)"')) || [])[1] || '';

const accueil = rendre('');
const styles = new Set(), scripts = new Set();
let gabarits = '';
for (const page of PAGES) {
  const html = page === '' ? accueil : rendre(page);
  if (html === null) { console.log(`· ${page} : pas encore de page`); continue; }
  const main = entre(html, '<main', '</main>');
  const ouverture = main.slice(0, main.indexOf('>') + 1);
  const contenu = main.slice(ouverture.length, main.length - '</main>'.length);
  const corps = html.match(/<body[^>]*>/)[0];
  const titre = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  const route = page === '' ? 'accueil' : (page === 'admin' ? 'gestion' : page);
  for (const m of html.matchAll(/<link rel="stylesheet" href="([^"]+)" data-style-page>/g)) styles.add(m[1]);
  for (const m of html.matchAll(/<script src="([^"]+)" defer data-script-page><\/script>/g)) scripts.add(m[1]);
  gabarits += `<template data-route="${route}" data-page="${attribut(ouverture, 'data-page')}" data-titre="${titre}" data-classe="${attribut(corps, 'class')}" data-prive="${/class="entete"/.test(html) ? '0' : '1'}">${contenu}</template>\n`;
  console.log(`✓ ${route} (${Math.round(contenu.length / 1024)} Ko)`);
}

const tete = accueil.slice(0, accueil.indexOf('<main'));
const pied = accueil.slice(accueil.indexOf('</main>') + '</main>'.length);
let page = tete
  .replace('</head>', [...styles].map((s) => `<link rel="stylesheet" href="${s}">`).join('\n') + '\n</head>')
  + '<main id="contenu" data-page="accueil"></main>\n' + gabarits
  + pied.replace('</body>', [...scripts, 'ressources/js/demo.js', 'ressources/js/apercu.js'].map((s) => `<script src="${s}" defer></script>`).join('\n') + '\n</body>');
page = page.replace(/<script src="[^"]+" defer data-script-page><\/script>\n?/g, '').replace(/<link rel="stylesheet" href="[^"]+" data-style-page>\n?/g, '');

fs.rmSync(SORTIE, { recursive: true, force: true });
fs.mkdirSync(SORTIE, { recursive: true });
// les JPEG de secours des images 3D restent sur le site ; l'aperçu, lu par des navigateurs récents, se contente des WebP
fs.cpSync(path.join(SITE, 'ressources'), path.join(SORTIE, 'ressources'), { recursive: true, filter: (src) => !/LICENCE-|\.map$/.test(src) && !/images[\\/]3d[\\/][^\\/]+\.jpg$/.test(src) });
fs.writeFileSync(path.join(SORTIE, 'index.html'), page);
fs.rmSync(donneesVides, { recursive: true, force: true });

const fichiers = [];
(function parcourir(dossier) { for (const f of fs.readdirSync(dossier, { withFileTypes: true })) { const p = path.join(dossier, f.name); f.isDirectory() ? parcourir(p) : fichiers.push(p); } })(SORTIE);
const poids = fichiers.reduce((s, f) => s + fs.statSync(f).size, 0);
fs.writeFileSync(path.join(RACINE, '.essais-apercu.json'), JSON.stringify(fichiers.map((f) => ({ as: path.relative(SORTIE, f).split(path.sep).join('/'), path: f })), null, 1));
console.log(`\nAperçu écrit dans ${SORTIE} : ${fichiers.length} fichiers, ${(poids / 1048576).toFixed(1)} Mo`);
