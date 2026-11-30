#!/usr/bin/env node
/*
 * Contrôle du catalogue de composants.
 *
 *   node outils/valider-catalogue.mjs              -> contrôle tous les fichiers présents
 *   node outils/valider-catalogue.mjs boitier gpu  -> contrôle seulement ces catégories
 *
 * Un fichier par catégorie dans site/ressources/catalogue/<categorie>.json.
 * Chaque fichier est UN tableau JSON, UN composant par ligne :
 *
 *   [
 *   {"id":"r7-9800x3d","marque":"AMD","nom":"Ryzen 7 9800X3D", ...},
 *   {"id":"r5-9600x","marque":"AMD","nom":"Ryzen 5 9600X", ...}
 *   ]
 *
 * RÈGLES COMMUNES À TOUTES LES CATÉGORIES
 *   id      identifiant stable, minuscules/chiffres/tirets, unique dans le fichier.
 *           Il sert dans les liens partagés et les prix : ne jamais le changer ensuite.
 *   marque  marque telle qu'elle s'écrit ("be quiet!", "G.Skill", "ASUS", "MSI"...).
 *   nom     nom commercial SANS la marque ("Ryzen 7 9800X3D", "MAG B850 Tomahawk Max WiFi").
 *   gamme   1 à 5 = position de prix DANS la catégorie
 *           (1 entrée de gamme, 2 abordable, 3 milieu, 4 haut de gamme, 5 très haut de gamme).
 *   note    (facultatif) remarque courte en français, 110 caractères max, sans point final.
 *           Uniquement si elle apprend quelque chose d'utile au choix.
 *   annee   (facultatif sauf cpu et gpu-puces) année de sortie.
 *
 * EXACTITUDE : ne mettre que des produits qui existent vraiment, avec leurs vraies
 * caractéristiques. Dans le doute sur une valeur secondaire (longueur d'une carte à
 * quelques millimètres près), mettre la meilleure valeur connue ; dans le doute sur
 * l'existence d'un produit, ne pas le mettre.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const DOSSIER = path.resolve(ICI, '../site/ressources/catalogue');

export const SOCKETS = ['AM5', 'AM4', 'LGA1851', 'LGA1700'];
export const FORMATS_CM = ['E-ATX', 'ATX', 'mATX', 'ITX'];
export const COULEURS = ['noir', 'blanc', 'gris', 'argent', 'autre'];
export const TAILLES_RAD = [120, 140, 240, 280, 360, 420];

/* ---------- petits contrôleurs de type ---------- */
const texte = (max = 90) => Object.assign(
  v => typeof v === 'string' && v.length > 0 && v.length <= max && v.trim() === v && !/\s{2,}/.test(v),
  { attendu: `texte de 1 à ${max} caractères, sans espaces en trop` });
const entier = (min, max) => Object.assign(
  v => Number.isInteger(v) && v >= min && v <= max, { attendu: `entier de ${min} à ${max}` });
const nombre = (min, max) => Object.assign(
  v => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max, { attendu: `nombre de ${min} à ${max}` });
const parmi = (...l) => Object.assign(v => l.includes(v), { attendu: `une valeur parmi ${JSON.stringify(l)}` });
const liste = (pred, min = 1) => Object.assign(
  v => Array.isArray(v) && v.length >= min && v.every(pred) && new Set(v).size === v.length,
  { attendu: `liste sans doublon (${min}+ éléments) de : ${pred.attendu}` });
const bool = Object.assign(v => typeof v === 'boolean', { attendu: 'true ou false' });
const ouNul = pred => Object.assign(v => v === null || pred(v), { attendu: `null ou ${pred.attendu}` });

const COMMUNS = {
  requis: {
    id: Object.assign(v => typeof v === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) && v.length <= 60,
      { attendu: 'minuscules, chiffres et tirets (60 max)' }),
    marque: texte(30),
    nom: texte(80),
    gamme: entier(1, 5),
  },
  optionnels: { note: texte(110), annee: entier(2015, 2027) },
};

/* ---------- schéma de chaque catégorie ---------- */
export const SCHEMAS = {

  /* PROCESSEURS */
  cpu: {
    requis: {
      generation: texte(40),        // ex. "Ryzen 9000 (Zen 5)", "Core Ultra 200S Plus"
      socket: parmi(...SOCKETS),
      coeurs: entier(2, 32),         // cœurs au total
      threads: entier(2, 64),
      freqBase: nombre(1.5, 6.5),    // GHz
      freqBoost: nombre(2, 6.5),     // GHz
      tdp: entier(35, 250),          // W annoncés
      conso: entier(45, 350),        // W : puissance maximale soutenue (PPT chez AMD, PL2 chez Intel)
      igpu: ouNul(texte(40)),        // nom de la partie graphique intégrée, ou null
      ventirad: ouNul(texte(40)),    // ventirad livré dans la boîte, ou null
      ddr: liste(parmi('DDR4', 'DDR5')),
      jeu: entier(20, 110),          // indice en jeu, Ryzen 7 9800X3D = 100
      multi: entier(10, 110),        // indice en calcul multi-cœur, Ryzen 9 9950X = 100
      annee: entier(2019, 2027),
    },
    optionnels: { archi: texte(30), x3d: bool },   // archi : "8P + 16E" chez Intel
  },

  /* PUCES GRAPHIQUES (une ligne par puce, les cartes du commerce sont dans gpu.json) */
  'gpu-puces': {
    requis: {
      fabricant: parmi('NVIDIA', 'AMD', 'Intel'),
      vram: entier(4, 48),            // Go
      tgp: entier(50, 600),           // W consommés par la carte
      alimConseillee: entier(300, 1200), // W conseillés par le fabricant de la puce
      perf: entier(5, 100),           // indice en 1440p sans ray tracing, RTX 5090 = 100
      rt: entier(1, 5),               // aisance en ray tracing
      upscaling: texte(20),           // "DLSS 4", "FSR 4", "XeSS 2"...
      annee: entier(2019, 2027),
    },
    optionnels: {},
    sansMarque: true,                 // ici "marque" n'est pas demandé, "fabricant" suffit
  },

  /* CARTES GRAPHIQUES DU COMMERCE */
  gpu: {
    requis: {
      puce: texte(40),                // id d'une ligne de gpu-puces.json
      longueur: entier(150, 380),     // mm
      emplacements: nombre(1, 4.5),   // épaisseur en emplacements (2, 2.5, 3...)
      ventilateurs: entier(1, 4),
      connecteur: parmi('aucun', '1x 6 broches', '1x 8 broches', '2x 8 broches', '3x 8 broches', '12V-2x6', '2x 12V-2x6'),
      couleur: parmi(...COULEURS),
    },
    optionnels: { rgb: bool, compacte: bool },  // compacte : carte courte pensée pour les petits boîtiers
  },

  /* CARTES MÈRES */
  'carte-mere': {
    requis: {
      socket: parmi(...SOCKETS),
      chipset: texte(10),             // "B850", "X870E", "Z890", "B760"...
      format: parmi(...FORMATS_CM),
      ddr: parmi('DDR4', 'DDR5'),
      slotsRam: parmi(2, 4),
      ramMax: entier(32, 256),        // Go
      m2: entier(1, 7),               // emplacements M.2 pour SSD
      m2Gen5: entier(0, 5),           // dont emplacements PCIe 5.0
      sata: entier(0, 8),
      wifi: ouNul(parmi('Wi-Fi 5', 'Wi-Fi 6', 'Wi-Fi 6E', 'Wi-Fi 7')),
      lan: parmi('1G', '2.5G', '5G', '10G'),
      pcieGpu: parmi('3.0', '4.0', '5.0'),  // génération du port de la carte graphique
      vrm: entier(1, 5),              // tenue de l'étage d'alimentation : 1 = processeurs 65 W seulement,
                                      // 2 = jusqu'à 8 cœurs sans souci, 3 = tout processeur grand public courant,
                                      // 4 = 16 cœurs / Core i9 en charge longue, 5 = très haut de gamme
      flashback: bool,                // mise à jour du BIOS possible sans processeur
      couleur: parmi(...COULEURS),
    },
    optionnels: { usb4: bool, rgb: bool },
  },

  /* MÉMOIRE VIVE */
  memoire: {
    requis: {
      ddr: parmi('DDR4', 'DDR5'),
      modules: parmi(1, 2, 4),
      capacite: parmi(8, 16, 24, 32, 48, 64, 96, 128, 192),  // Go au total du kit
      frequence: entier(2133, 9600),  // MHz
      cl: entier(12, 60),
      profil: parmi('XMP', 'EXPO', 'XMP + EXPO'),
      rgb: bool,
      couleur: parmi(...COULEURS),
    },
    optionnels: { cudimm: bool, hauteur: entier(25, 70) },   // hauteur des barrettes en mm
  },

  /* STOCKAGE : une ligne par capacité */
  stockage: {
    requis: {
      type: parmi('NVMe', 'SATA', 'HDD'),
      format: parmi('M.2 2280', 'M.2 2230', '2,5 pouces', '3,5 pouces'),
      capacite: entier(240, 24000),   // Go (1 To = 1000)
      interface: parmi('PCIe 3.0', 'PCIe 4.0', 'PCIe 5.0', 'SATA III'),
      lecture: entier(80, 15000),     // Mo/s en lecture séquentielle
      ecriture: entier(80, 15000),    // Mo/s en écriture séquentielle
    },
    optionnels: { dram: bool, nand: parmi('TLC', 'QLC'), tpm: parmi(5400, 5640, 5900, 7200), dissipateur: bool },
  },

  /* ALIMENTATIONS : une ligne par puissance */
  alimentation: {
    requis: {
      puissance: entier(400, 1650),   // W
      certification: parmi('80 Plus', '80 Plus Bronze', '80 Plus Silver', '80 Plus Gold', '80 Plus Platinum', '80 Plus Titanium'),
      modulaire: parmi('non', 'semi', 'oui'),
      format: parmi('ATX', 'SFX', 'SFX-L'),
      atx3: ouNul(parmi('3.0', '3.1')),
      c12v: entier(0, 2),             // connecteurs 12V-2x6 (ou 12VHPWR) natifs
      pcie8: entier(0, 8),            // connecteurs PCIe 6+2 broches disponibles
      longueur: entier(100, 230),     // mm
      garantie: entier(2, 12),        // années
      qualite: entier(1, 5),          // 5 = plateforme de référence, 4 = très bonne, 3 = bonne,
                                      // 2 = correcte pour une config sobre, 1 = à réserver à la bureautique
      couleur: parmi(...COULEURS),
    },
    optionnels: {},
  },

  /* BOÎTIERS */
  boitier: {
    requis: {
      type: parmi('Grand tour', 'Moyen tour', 'Micro-ATX', 'Mini-ITX'),
      formatsCarteMere: liste(parmi(...FORMATS_CM)),
      dimensions: Object.assign(v => Array.isArray(v) && v.length === 3 && v.every(x => Number.isInteger(x) && x >= 100 && x <= 750),
        { attendu: '[hauteur, largeur, profondeur] en mm' }),
      gpuMax: entier(150, 520),       // longueur maximale de carte graphique, mm
      ventiradMax: entier(35, 200),   // hauteur maximale de ventirad, mm
      formatsAlim: liste(parmi('ATX', 'SFX', 'SFX-L')),
      radiateurs: Object.assign(v => v && typeof v === 'object' && !Array.isArray(v)
        && Object.keys(v).every(k => ['haut', 'avant', 'lateral', 'bas', 'arriere'].includes(k))
        && Object.values(v).every(l => Array.isArray(l) && l.length > 0 && l.every(t => TAILLES_RAD.includes(t))),
        { attendu: 'objet {haut:[240,280,360], avant:[...], lateral:[...], bas:[...], arriere:[120]} : tailles de radiateur acceptées à chaque emplacement, emplacements absents omis' }),
      ventilateursInclus: entier(0, 10),
      facade: parmi('mesh', 'verre', 'pleine', 'bois'),
      vitre: bool,                    // panneau latéral vitré
      couleur: parmi(...COULEURS),
    },
    optionnels: { alimMax: entier(100, 300), rgb: bool, volume: nombre(5, 120) },
  },

  /* REFROIDISSEMENT DU PROCESSEUR */
  refroidissement: {
    requis: {
      type: parmi('air', 'aio'),
      sockets: liste(parmi(...SOCKETS)),
      capacite: entier(60, 400),      // W : dissipation tenue confortablement (à comparer à "conso" du processeur)
      rgb: bool,
      couleur: parmi(...COULEURS),
    },
    optionnels: {
      hauteur: entier(30, 175),       // air : hauteur en mm (obligatoire pour type "air")
      tours: parmi(1, 2),             // air : simple ou double tour
      radiateur: parmi(...TAILLES_RAD), // aio : taille du radiateur (obligatoire pour type "aio")
      ecran: bool,                    // aio : écran sur la pompe
    },
  },

  /* VENTILATEURS DE BOÎTIER */
  ventilateur: {
    requis: {
      taille: parmi(92, 120, 140, 200),
      lot: entier(1, 5),              // nombre de ventilateurs dans la boîte
      pwm: bool,
      rgb: bool,
      couleur: parmi(...COULEURS),
    },
    optionnels: { inverse: bool },   // pales inversées (pour une façade visible côté vitre)
  },

  /* ÉCRANS */
  ecran: {
    requis: {
      taille: nombre(21, 57),         // pouces
      definition: parmi('1920x1080', '2560x1440', '3440x1440', '3840x2160', '5120x1440', '5120x2160', '3840x1600', '2560x1080'),
      frequence: entier(60, 600),     // Hz
      dalle: parmi('IPS', 'VA', 'TN', 'OLED', 'QD-OLED', 'Mini-LED'),
      incurve: bool,
    },
    optionnels: { reponse: nombre(0.03, 5) },  // temps de réponse annoncé, ms
  },

  /* PÉRIPHÉRIQUES */
  peripherique: {
    requis: {
      type: parmi('clavier', 'souris', 'casque', 'tapis', 'micro', 'webcam', 'manette', 'enceintes'),
      details: texte(90),             // ex. "Mécanique 75 %, switchs linéaires, hot-swap"
      sansFil: bool,
    },
    optionnels: { couleur: parmi(...COULEURS) },
  },

  /* SYSTÈME D'EXPLOITATION */
  systeme: { requis: { details: texte(110) }, optionnels: {} },

  /* ACCESSOIRES (pâte thermique, carte Wi-Fi, support de carte graphique...) */
  accessoire: {
    requis: { type: parmi('pate-thermique', 'reseau', 'support-gpu', 'cable', 'controleur', 'divers'), details: texte(110) },
    optionnels: {},
  },
};

/* ---------- lecture et contrôle ---------- */
export function lireCategorie(cat, dossier = DOSSIER) {
  const fichier = path.join(dossier, `${cat}.json`);
  if (!fs.existsSync(fichier)) return null;
  return JSON.parse(fs.readFileSync(fichier, 'utf8'));
}

export function controler(cat, donnees) {
  const erreurs = [];
  const schema = SCHEMAS[cat];
  if (!Array.isArray(donnees)) return ['le fichier doit contenir un tableau JSON'];
  const requis = { ...COMMUNS.requis, ...schema.requis };
  if (schema.sansMarque) delete requis.marque;
  const optionnels = { ...COMMUNS.optionnels, ...schema.optionnels };
  const vus = new Map();
  const nomsVus = new Map();
  donnees.forEach((c, i) => {
    const ou = `${cat}[${i}]${c && c.id ? ' ' + c.id : ''}`;
    if (!c || typeof c !== 'object' || Array.isArray(c)) { erreurs.push(`${ou} : doit être un objet`); return; }
    for (const [cle, pred] of Object.entries(requis)) {
      if (!(cle in c)) erreurs.push(`${ou} : champ « ${cle} » manquant`);
      else if (!pred(c[cle])) erreurs.push(`${ou} : « ${cle} » = ${JSON.stringify(c[cle])}, attendu ${pred.attendu}`);
    }
    for (const cle of Object.keys(c)) {
      if (cle in requis) continue;
      if (!(cle in optionnels)) erreurs.push(`${ou} : champ inconnu « ${cle} »`);
      else if (!optionnels[cle](c[cle])) erreurs.push(`${ou} : « ${cle} » = ${JSON.stringify(c[cle])}, attendu ${optionnels[cle].attendu}`);
    }
    if (c.id) { if (vus.has(c.id)) erreurs.push(`${ou} : id déjà utilisé ligne ${vus.get(c.id)}`); vus.set(c.id, i); }
    const cleNom = `${c.marque || c.fabricant || ''}|${c.nom || ''}|${c.capacite || ''}|${c.puissance || ''}|${c.couleur || ''}|${c.frequence || ''}|${c.cl || ''}|${c.lot || ''}`.toLowerCase();
    if (nomsVus.has(cleNom)) erreurs.push(`${ou} : même produit que ${nomsVus.get(cleNom)}`);
    nomsVus.set(cleNom, c.id);

    /* cohérences propres à chaque catégorie */
    if (cat === 'cpu') {
      if (c.threads < c.coeurs) erreurs.push(`${ou} : moins de threads que de cœurs`);
      if (c.freqBoost < c.freqBase) erreurs.push(`${ou} : fréquence boost inférieure à la base`);
      if (c.conso < c.tdp) erreurs.push(`${ou} : conso inférieure au TDP`);
      if (c.socket === 'AM5' && c.ddr.join() !== 'DDR5') erreurs.push(`${ou} : AM5 = DDR5 uniquement`);
      if (c.socket === 'LGA1851' && c.ddr.join() !== 'DDR5') erreurs.push(`${ou} : LGA1851 = DDR5 uniquement`);
      if (c.socket === 'AM4' && c.ddr.join() !== 'DDR4') erreurs.push(`${ou} : AM4 = DDR4 uniquement`);
    }
    if (cat === 'carte-mere') {
      if (c.m2Gen5 > c.m2) erreurs.push(`${ou} : plus de M.2 Gen5 que de M.2`);
      if ((c.socket === 'AM5' || c.socket === 'LGA1851') && c.ddr !== 'DDR5') erreurs.push(`${ou} : ce socket impose la DDR5`);
      if (c.socket === 'AM4' && c.ddr !== 'DDR4') erreurs.push(`${ou} : AM4 impose la DDR4`);
      if (c.format === 'ITX' && c.slotsRam !== 2) erreurs.push(`${ou} : une carte ITX a 2 emplacements mémoire`);
    }
    if (cat === 'memoire') {
      if (![8, 12, 16, 24, 32, 48, 64].includes(c.capacite / c.modules)) erreurs.push(`${ou} : capacité par barrette incohérente`);
      if (c.ddr === 'DDR4' && c.frequence > 5333) erreurs.push(`${ou} : fréquence trop haute pour de la DDR4`);
      if (c.ddr === 'DDR5' && c.frequence < 4400) erreurs.push(`${ou} : fréquence trop basse pour de la DDR5`);
    }
    if (cat === 'stockage') {
      if (c.type === 'NVMe' && !c.format.startsWith('M.2')) erreurs.push(`${ou} : un NVMe est au format M.2`);
      if (c.type === 'NVMe' && !c.interface.startsWith('PCIe')) erreurs.push(`${ou} : un NVMe est en PCIe`);
      if (c.type !== 'NVMe' && c.interface !== 'SATA III') erreurs.push(`${ou} : SATA et HDD sont en SATA III`);
      if (c.type === 'HDD' && !c.tpm) erreurs.push(`${ou} : indiquer « tpm » pour un disque dur`);
    }
    if (cat === 'refroidissement') {
      if (c.type === 'air' && !(c.hauteur && c.tours)) erreurs.push(`${ou} : « hauteur » et « tours » obligatoires pour un ventirad`);
      if (c.type === 'aio' && !c.radiateur) erreurs.push(`${ou} : « radiateur » obligatoire pour un watercooling`);
      if (c.type === 'aio' && (c.hauteur || c.tours)) erreurs.push(`${ou} : pas de « hauteur » ni « tours » pour un watercooling`);
    }
    if (cat === 'alimentation') {
      if (c.atx3 === null && c.c12v > 0) erreurs.push(`${ou} : connecteur 12V-2x6 natif sans norme ATX 3.x`);
    }
    if (cat === 'boitier') {
      if (c.type === 'Mini-ITX' && c.formatsCarteMere.join() !== 'ITX') erreurs.push(`${ou} : un boîtier Mini-ITX n'accepte que l'ITX`);
    }
  });
  return erreurs;
}

function principal() {
  const demandes = process.argv.slice(2);
  const cats = demandes.length ? demandes : Object.keys(SCHEMAS);
  let total = 0, nbErreurs = 0;
  const charge = {};
  for (const cat of cats) {
    if (!SCHEMAS[cat]) { console.log(`✗ ${cat} : catégorie inconnue`); nbErreurs++; continue; }
    let donnees;
    try { donnees = lireCategorie(cat); } catch (e) { console.log(`✗ ${cat} : JSON illisible (${e.message})`); nbErreurs++; continue; }
    if (donnees === null) { console.log(`· ${cat} : fichier absent`); if (demandes.length) nbErreurs++; continue; }
    charge[cat] = donnees;
    const erreurs = controler(cat, donnees);
    total += donnees.length; nbErreurs += erreurs.length;
    console.log(`${erreurs.length ? '✗' : '✓'} ${cat} : ${donnees.length} composants${erreurs.length ? `, ${erreurs.length} erreur(s)` : ''}`);
    erreurs.slice(0, 40).forEach(e => console.log('    ' + e));
    if (erreurs.length > 40) console.log(`    … et ${erreurs.length - 40} autres`);
  }
  /* références croisées */
  const puces = charge['gpu-puces'] || lireCategorieSilencieux('gpu-puces');
  if (charge.gpu && puces) {
    const ids = new Set(puces.map(p => p.id));
    const inconnues = charge.gpu.filter(g => !ids.has(g.puce));
    inconnues.slice(0, 20).forEach(g => console.log(`    gpu ${g.id} : puce « ${g.puce} » absente de gpu-puces.json`));
    nbErreurs += inconnues.length;
    const sansCarte = puces.filter(p => !charge.gpu.some(g => g.puce === p.id));
    if (sansCarte.length) console.log(`    (information) puces sans carte du commerce : ${sansCarte.map(p => p.id).join(', ')}`);
  }
  console.log(`\n${total} composants contrôlés, ${nbErreurs} erreur(s).`);
  process.exit(nbErreurs ? 1 : 0);
}
function lireCategorieSilencieux(cat) { try { return lireCategorie(cat); } catch { return null; } }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
