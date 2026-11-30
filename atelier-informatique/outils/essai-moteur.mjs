#!/usr/bin/env node
/*
 * Essais du moteur de compatibilité.
 *   node outils/essai-moteur.mjs
 * 1. chaque configuration conseillée doit exister pièce par pièce et passer sans erreur ni alerte ;
 * 2. des associations volontairement fausses doivent être refusées pour la bonne raison.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const moteurLib = require(path.join(RACINE, 'site/ressources/js/moteur.js'));
const dossier = path.join(RACINE, 'site/ressources/catalogue');
const lire = (n) => JSON.parse(fs.readFileSync(path.join(dossier, n + '.json'), 'utf8'));
const categories = lire('categories');
const catalogue = { 'gpu-puces': lire('gpu-puces') };
for (const c of categories) catalogue[c.id] = fs.existsSync(path.join(dossier, c.id + '.json')) ? lire(c.id) : [];
const m = moteurLib.creer(catalogue);
let echecs = 0;
const verbeux = process.argv.includes('--detail');

console.log('— Configurations conseillées');
for (const config of lire('configs')) {
  const absents = [];
  for (const [cat, ids] of Object.entries(config.pieces)) {
    for (const v of [].concat(ids)) { const id = typeof v === 'string' ? v : v.id; if (!m.piece(cat, id)) absents.push(`${cat}:${id}`); }
  }
  const a = m.analyser(config.pieces);
  const soucis = a.controles.filter((c) => c.niveau === 'erreur' || c.niveau === 'alerte');
  const ok = !absents.length && !soucis.length && !a.manquants.length;
  if (!ok) echecs++;
  const jeu = a.jeu ? a.jeu.map((j) => `${j.definition} ${j.niveau}/5`).join(' · ') : '';
  console.log(`${ok ? '✓' : '✗'} ${config.nom.padEnd(18)} ${String(a.consommation).padStart(4)} W, alim conseillée ${a.alimentationConseillee} W (choisie ${a.pieces.alimentation ? a.pieces.alimentation.puissance : '?'}) | ${jeu}`);
  absents.forEach((x) => console.log('    absent du catalogue : ' + x));
  if (a.manquants.length) console.log('    manquants : ' + a.manquants.join(', '));
  soucis.forEach((c) => console.log(`    [${c.niveau}] ${c.titre} — ${c.texte}`));
  if (verbeux) a.controles.filter((c) => c.niveau === 'info').forEach((c) => console.log(`    (info) ${c.titre}`));
}

console.log('\n— Associations fausses (doivent être refusées)');
const cas = [
  ['Ryzen AM5 sur carte mère AM4', { cpu: 'r7-9800x3d', 'carte-mere': 'msi-b550m-pro-vdh-wifi' }, 'socket', 'erreur'],
  ['DDR4 sur carte mère DDR5', { cpu: 'r5-7500f', 'carte-mere': 'msi-mag-b850-tomahawk-max-wifi', memoire: 'corsair-vengeance-lpx-ddr4-16-3200-cl16' }, 'ddr', 'erreur'],
  ['Processeur sans puce graphique ni carte graphique', { cpu: 'r5-7500f', 'carte-mere': 'msi-mag-b850-tomahawk-max-wifi' }, 'video', 'erreur'],
  ['Processeur vendu sans ventirad', { cpu: 'r7-9800x3d' }, 'ventirad', 'erreur'],
  ['RTX 5090 de 360 mm dans un Fractal Terra', { gpu: 'gigabyte-aorus-rtx-5090-master', boitier: 'fractal-terra' }, 'gpu-longueur', 'erreur'],
  ['NH-D15 dans un Fractal Terra', { refroidissement: 'noctua-nh-d15', boitier: 'fractal-terra' }, 'froid-hauteur', 'erreur'],
  ['Radiateur de 420 mm dans un Fractal North', { refroidissement: 'arctic-liquid-freezer-iii-420', boitier: 'fractal-north' }, 'radiateur', 'erreur'],
  ['Carte mère ATX dans un boîtier micro-ATX', { 'carte-mere': 'msi-mag-b850-tomahawk-max-wifi', boitier: 'deepcool-ch360' }, 'format', 'erreur'],
  ['Alimentation ATX dans un boîtier SFX', { alimentation: 'corsair-rm850x-2024', boitier: 'fractal-terra' }, 'alim-format', 'erreur'],
  ['550 W pour un 9800X3D et une RTX 5090', { cpu: 'r7-9800x3d', gpu: 'asus-tuf-rtx-5090-oc', alimentation: 'corsair-cx550-2023' }, 'alim-puissance', 'erreur'],
  ['Ryzen 5 5600 avec une RTX 5090', { cpu: 'r5-5600', gpu: 'asus-tuf-rtx-5090-oc' }, 'duo', 'alerte'],
  ['Core i9-14900K sous un petit ventirad', { cpu: 'i9-14900k', refroidissement: 'deepcool-ak400' }, 'froid-capacite', 'alerte'],
  ['Trois SSD M.2 sur une carte à deux emplacements', { 'carte-mere': 'msi-b550m-pro-vdh-wifi', stockage: ['kingston-nv3-1to', 'lexar-nm790-1to', 'samsung-990-pro-2to'] }, 'm2', 'erreur'],
  ['Boîtier sans ventilateur', { boitier: 'lian-li-a3-matx' }, 'ventilation', 'alerte'],
  ['Watercooling en façade et carte de 338 mm dans un Fractal North', { gpu: 'msi-rtx-5080-gaming-trio-oc', refroidissement: 'arctic-liquid-freezer-iii-360', boitier: 'fractal-north' }, 'gpu-radiateur', 'alerte'],
];
for (const [nom, config, code, niveau] of cas) {
  const a = m.analyser(config);
  const trouve = a.controles.find((c) => c.code === code && c.niveau === niveau);
  if (!trouve) echecs++;
  console.log(`${trouve ? '✓' : '✗'} ${nom}${trouve ? '' : ` : attendu [${niveau}] ${code}, obtenu ${a.controles.map((c) => c.niveau + ':' + c.code).join(', ')}`}`);
}

console.log('\n— Filtre de compatibilité');
const p = m.resoudre({ cpu: 'r7-9800x3d' });
const cartes = catalogue['carte-mere'];
const compatibles = cartes.filter((c) => m.incompatibilite('carte-mere', c, p) === null);
const fausses = compatibles.filter((c) => c.socket !== 'AM5');
if (fausses.length || !compatibles.length) echecs++;
console.log(`${fausses.length ? '✗' : '✓'} ${compatibles.length} cartes mères sur ${cartes.length} proposées pour un 9800X3D, toutes en AM5`);

const total = Object.entries(catalogue).filter(([k]) => k !== 'gpu-puces').reduce((s, [, v]) => s + v.length, 0);
console.log(`\n${total} composants au catalogue. ${echecs ? echecs + ' essai(s) en échec.' : 'Tous les essais passent.'}`);
process.exit(echecs ? 1 : 0);
