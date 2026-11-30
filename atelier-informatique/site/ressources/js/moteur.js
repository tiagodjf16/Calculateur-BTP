/*
 * Moteur du configurateur : sait ce qui va ensemble.
 * Aucun affichage ici, seulement des règles : compatibilité, consommation, niveau en jeu, conseils.
 * Le même fichier sert dans le navigateur et dans les essais automatiques (node outils/essai-moteur.mjs).
 *
 *   var m = Atelier.moteur.creer(catalogue);      catalogue = { cpu: [...], gpu: [...], 'gpu-puces': [...], ... }
 *   m.analyser(config)                            config = { cpu: 'id', 'carte-mere': 'id', stockage: ['id'], ventilateur: [{id, quantite}], ... }
 */
(function (monde) {
  'use strict';

  var A = monde.Atelier = monde.Atelier || {};

  /* Année de sortie des chipsets : un processeur plus récent que la carte mère demande une mise à jour du BIOS. */
  var ANNEE_CHIPSET = { B450: 2018, X570: 2019, A520: 2020, B550: 2020, A620: 2023, B650: 2022, B650E: 2022, X670: 2022, X670E: 2022,
    B840: 2025, B850: 2025, X870: 2024, X870E: 2024, H610: 2022, B660: 2022, Z690: 2021, B760: 2023, Z790: 2022, H810: 2025, B860: 2025, Z890: 2024 };
  var LONGUEUR_RAD = { 120: 157, 140: 177, 240: 277, 280: 317, 360: 397, 420: 457 };
  var POSITIONS = { haut: 'en haut', avant: 'en façade', lateral: 'sur le côté', bas: 'en bas', arriere: 'à l\'arrière' };
  /* Cartes câblées sur 8 lignes PCIe : elles souffrent sur un port PCIe 3.0. */
  var PUCES_8_LIGNES = ['rtx-5060-ti-8', 'rtx-5060-ti-16', 'rtx-5060', 'rtx-5050', 'rx-9060-xt-8', 'rx-9060-xt-16', 'rx-7600', 'rx-7600-xt', 'rtx-4060', 'arc-b580', 'arc-b570'];

  function arrondi50(n) { return Math.round(n / 50) * 50; }
  function pluriel(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }

  /* Nom affiché d'un composant (même règle que nom_composant() côté serveur). */
  function libelle(categorie, c) {
    if (!c) { return ''; }
    if (categorie === 'systeme' || categorie === 'gpu-puces') { return c.nom; }
    var nom = ((c.marque || '') + ' ' + c.nom).trim();
    if (categorie === 'memoire') { nom += ' ' + c.capacite + ' Go (' + c.modules + ' × ' + (c.capacite / c.modules) + ') ' + c.ddr + '-' + c.frequence + ' CL' + c.cl; }
    if (c.couleur === 'blanc' && !/white|blanc|ice|snow|arctic|pearl|bianc|weiss/i.test(c.nom)) { nom += ', blanc'; }
    return nom;
  }

  /* Caractéristiques résumées en quelques mots, pour les listes. */
  function specs(categorie, c) {
    switch (categorie) {
      case 'cpu': return [c.archi ? c.coeurs + ' cœurs (' + c.archi + ')' : c.coeurs + ' cœurs / ' + c.threads + ' threads', 'jusqu\'à ' + String(c.freqBoost).replace('.', ',') + ' GHz', c.socket, c.tdp + ' W',
        c.igpu ? 'puce graphique intégrée' : 'sans puce graphique', c.ventirad ? 'ventirad fourni' : 'sans ventirad'];
      case 'carte-mere': return [c.socket + ' ' + c.chipset, c.format, c.ddr, pluriel(c.m2, 'M.2'), c.wifi || 'sans Wi-Fi', 'réseau ' + c.lan.replace('G', ' Gb/s')];
      case 'memoire': return [c.capacite + ' Go', c.modules + ' × ' + (c.capacite / c.modules) + ' Go', c.ddr + '-' + c.frequence, 'CL' + c.cl, c.profil, c.rgb ? 'RGB' : null];
      case 'gpu': return [c.puceInfos ? c.puceInfos.vram + ' Go' : null, c.longueur + ' mm', String(c.emplacements).replace('.', ',') + ' emplacements', pluriel(c.ventilateurs, 'ventilateur'),
        c.connecteur === 'aucun' ? 'sans câble d\'alimentation' : c.connecteur, c.puceInfos ? c.puceInfos.tgp + ' W' : null];
      case 'stockage': return [c.capacite >= 1000 ? String(c.capacite / 1000).replace('.', ',') + ' To' : c.capacite + ' Go', c.type === 'HDD' ? 'disque dur ' + c.tpm + ' tr/min' : (c.type === 'SATA' ? 'SSD SATA' : 'SSD NVMe ' + c.interface),
        c.format, c.lecture + ' Mo/s en lecture', c.type === 'NVMe' ? (c.dram ? 'cache DRAM' : 'sans DRAM') : null];
      case 'alimentation': return [c.puissance + ' W', c.certification, c.modulaire === 'oui' ? 'modulaire' : (c.modulaire === 'semi' ? 'semi-modulaire' : 'non modulaire'), c.format,
        c.atx3 ? 'ATX ' + c.atx3 : null, c.c12v ? pluriel(c.c12v, 'câble') + ' 12V-2x6' : null, 'garantie ' + c.garantie + ' ans'];
      case 'boitier': return [c.type, c.formatsCarteMere.join(', '), 'carte graphique jusqu\'à ' + c.gpuMax + ' mm', 'ventirad jusqu\'à ' + c.ventiradMax + ' mm',
        c.ventilateursInclus ? pluriel(c.ventilateursInclus, 'ventilateur') + ' fourni' + (c.ventilateursInclus > 1 ? 's' : '') : 'sans ventilateur', c.vitre ? 'vitre' : 'panneau plein'];
      case 'refroidissement': return c.type === 'aio'
        ? ['Watercooling ' + c.radiateur + ' mm', 'tient ' + c.capacite + ' W', c.sockets.join(', '), c.rgb ? 'RGB' : null, c.ecran ? 'écran' : null]
        : [(c.tours === 2 ? 'Ventirad double tour' : (c.hauteur < 80 ? 'Ventirad bas profil' : 'Ventirad simple tour')), 'hauteur ' + c.hauteur + ' mm', 'tient ' + c.capacite + ' W', c.sockets.join(', '), c.rgb ? 'RGB' : null];
      case 'ventilateur': return [c.taille + ' mm', c.lot > 1 ? 'lot de ' + c.lot : 'à l\'unité', c.pwm ? 'PWM' : null, c.rgb ? 'RGB' : null, c.inverse ? 'pales inversées' : null];
      case 'ecran': return [String(c.taille).replace('.', ',') + ' pouces', c.definition.replace('x', ' × '), c.frequence + ' Hz', c.dalle, c.incurve ? 'incurvé' : null];
      case 'peripherique': return [c.details, c.sansFil ? 'sans fil' : 'filaire'];
      case 'systeme': case 'accessoire': return [c.details];
      default: return [];
    }
  }

  function creer(catalogue) {
    var index = {};
    Object.keys(catalogue).forEach(function (cat) {
      index[cat] = {};
      (catalogue[cat] || []).forEach(function (c) { index[cat][c.id] = c; });
    });
    (catalogue.gpu || []).forEach(function (g) { g.puceInfos = (index['gpu-puces'] || {})[g.puce] || null; });
    Object.keys(catalogue).forEach(function (cat) {
      (catalogue[cat] || []).forEach(function (c) { c.libelle = libelle(cat, c); });
    });

    function piece(cat, id) { return (index[cat] || {})[id] || null; }

    /* Remplace les identifiants par les composants eux-mêmes. */
    function resoudre(config) {
      config = config || {};
      var p = {};
      ['cpu', 'carte-mere', 'memoire', 'gpu', 'refroidissement', 'boitier', 'alimentation', 'systeme'].forEach(function (cat) {
        p[cat] = config[cat] ? piece(cat, config[cat]) : null;
      });
      p.stockage = (config.stockage || []).map(function (id) { return piece('stockage', id); }).filter(Boolean);
      p.ventilateur = (config.ventilateur || []).map(function (v) {
        var c = piece('ventilateur', typeof v === 'string' ? v : v.id);
        return c ? Object.assign({}, c, { quantite: typeof v === 'string' ? 1 : (v.quantite || 1) }) : null;
      }).filter(Boolean);
      ['ecran', 'peripherique', 'accessoire'].forEach(function (cat) {
        p[cat] = (config[cat] || []).map(function (id) { return piece(cat, id); }).filter(Boolean);
      });
      return p;
    }

    function emplacementRadiateur(boitier, taille) {
      if (!boitier) { return 'haut'; }
      var ordre = ['haut', 'avant', 'lateral', 'bas', 'arriere'];
      for (var i = 0; i < ordre.length; i++) {
        if ((boitier.radiateurs[ordre[i]] || []).indexOf(taille) !== -1) { return ordre[i]; }
      }
      return null;
    }

    /* ---------- consommation et alimentation conseillée ---------- */
    function consommation(p) {
      var total = 0;
      if (p.cpu) { total += p.cpu.conso; }
      if (p.gpu && p.gpu.puceInfos) { total += p.gpu.puceInfos.tgp; }
      if (p.cpu || p['carte-mere']) { total += 55; }                       /* carte mère, mémoire, ventilateurs */
      total += p.stockage.length * 8;
      if (p.refroidissement && p.refroidissement.type === 'aio') { total += 12; }
      total += p.ventilateur.reduce(function (s, v) { return s + (v.lot || 1) * v.quantite * 3; }, 0);
      return Math.round(total);
    }
    function alimentationConseillee(p) {
      var conso = consommation(p);
      if (!p.cpu) { return 0; }
      var selonCarte = p.gpu && p.gpu.puceInfos ? p.gpu.puceInfos.alimConseillee + (p.cpu.conso > 200 ? 100 : 0) : 0;
      return Math.max(450, arrondi50(conso * 1.25), selonCarte);
    }

    /* ---------- ce qu'il faut comme processeur pour une carte graphique donnée ---------- */
    function besoinProcesseur(perf) {
      if (perf >= 90) { return { ideal: 88, mini: 78 }; }
      if (perf >= 60) { return { ideal: 76, mini: 68 }; }
      if (perf >= 45) { return { ideal: 70, mini: 60 }; }
      if (perf >= 30) { return { ideal: 60, mini: 52 }; }
      return { ideal: 50, mini: 40 };
    }
    /* Carte graphique la plus rapide qu'un processeur accompagne sans la brider nettement. */
    function plafondCarte(jeu) {
      if (jeu >= 88) { return 100; }
      if (jeu >= 76) { return 89; }
      if (jeu >= 70) { return 59; }
      if (jeu >= 60) { return 44; }
      return 29;
    }

    /* ---------- niveau en jeu ---------- */
    var PALIERS = {
      '1080p': [[55, 5, 'plus de 144 images par seconde'], [36, 4, '100 images par seconde et plus'], [24, 3, '60 à 100 images par seconde'], [16, 2, 'autour de 60 images par seconde en réglages moyens'], [0, 1, 'jeux légers et compétitifs seulement']],
      '1440p': [[72, 5, 'plus de 144 images par seconde'], [52, 4, '100 images par seconde et plus'], [34, 3, '60 à 100 images par seconde'], [23, 2, 'autour de 60 images par seconde avec DLSS ou FSR'], [0, 1, 'trop juste pour cette définition']],
      '4K': [[95, 5, '100 images par seconde et plus'], [66, 4, '60 à 100 images par seconde'], [48, 3, 'autour de 60 images par seconde avec DLSS ou FSR'], [34, 2, 'jouable en baissant les réglages'], [0, 1, 'déconseillé dans cette définition']]
    };
    var MOTS = ['', 'Insuffisant', 'Juste', 'Correct', 'À l\'aise', 'Très à l\'aise'];
    function niveauJeu(p) {
      if (!p.cpu) { return null; }
      var puce = p.gpu ? p.gpu.puceInfos : null;
      var perf = puce ? puce.perf : (p.cpu.igpu ? (/780M|890M|860M/.test(p.cpu.igpu) ? 7 : (/760M|840M/.test(p.cpu.igpu) ? 6 : 3)) : 0);
      var vram = puce ? puce.vram : 0;
      var plafonds = { '1080p': p.cpu.jeu * 1.15, '1440p': p.cpu.jeu * 1.4, '4K': p.cpu.jeu * 2 };
      return ['1080p', '1440p', '4K'].map(function (def) {
        var effectif = Math.min(perf, plafonds[def]);
        var palier = PALIERS[def].filter(function (x) { return effectif >= x[0]; })[0];
        var niveau = palier[1], texte = palier[2], note = '';
        if (puce && def === '4K' && vram < 12 && niveau > 2) { niveau = 2; texte = 'bridé par la mémoire vidéo'; note = vram + ' Go de mémoire vidéo ne suffisent pas en 4K'; }
        if (puce && def === '1440p' && vram <= 8 && niveau > 3) { niveau = 3; note = '8 Go de mémoire vidéo obligent à baisser les textures dans les jeux récents'; }
        if (puce && effectif < perf - 4) { note = 'le processeur limite la carte graphique dans cette définition'; }
        if (!puce) { texte = perf >= 6 ? 'jeux légers en réglages bas, sans carte graphique' : 'bureautique et vidéo, pas de jeu'; niveau = def === '1080p' && perf >= 6 ? 1 : 0; }
        return { definition: def, niveau: niveau, mot: niveau ? MOTS[niveau] : 'Hors sujet', texte: texte, note: note };
      });
    }

    /* ---------- les contrôles ---------- */
    function analyser(config) {
      var p = resoudre(config);
      var liste = [];
      function note(niveau, code, titre, texte, cats) { liste.push({ niveau: niveau, code: code, titre: titre, texte: texte || '', categories: cats || [] }); }
      var cpu = p.cpu, cm = p['carte-mere'], ram = p.memoire, gpu = p.gpu, froid = p.refroidissement, boitier = p.boitier, alim = p.alimentation;
      var puce = gpu ? gpu.puceInfos : null;

      /* processeur et carte mère */
      if (cpu && cm) {
        if (cpu.socket !== cm.socket) {
          note('erreur', 'socket', 'Processeur et carte mère incompatibles', 'Le ' + cpu.nom + ' se monte sur un socket ' + cpu.socket + ', la carte mère est en ' + cm.socket + '.', ['cpu', 'carte-mere']);
        } else {
          note('ok', 'socket', 'Processeur et carte mère vont ensemble', 'Socket ' + cpu.socket + ' des deux côtés.', ['cpu', 'carte-mere']);
          if (cpu.annee > (ANNEE_CHIPSET[cm.chipset] || 2099)) {
            note('info', 'bios', 'Mise à jour du BIOS à prévoir', 'Ce processeur est sorti après la carte mère : elle doit recevoir un BIOS récent pour le reconnaître. On s\'en charge avant le montage.', ['cpu', 'carte-mere']);
          }
          if ((cpu.conso >= 220 && cm.vrm <= 2) || (cpu.conso >= 140 && cm.vrm <= 1)) {
            note('alerte', 'vrm', 'Carte mère légère pour ce processeur', 'Son étage d\'alimentation est prévu pour des processeurs plus sobres. En charge longue, il chauffera et bridera le ' + cpu.nom + '.', ['cpu', 'carte-mere']);
          }
        }
      }

      /* mémoire */
      if (ram && cm) {
        if (ram.ddr !== cm.ddr) {
          note('erreur', 'ddr', 'Mémoire incompatible avec la carte mère', 'La carte mère accepte de la ' + cm.ddr + ', ce kit est en ' + ram.ddr + '. Les deux ne s\'emboîtent pas.', ['memoire', 'carte-mere']);
        } else {
          if (ram.modules > cm.slotsRam) { note('erreur', 'slots', 'Trop de barrettes', 'Le kit compte ' + ram.modules + ' barrettes, la carte mère n\'a que ' + cm.slotsRam + ' emplacements.', ['memoire', 'carte-mere']); }
          if (ram.capacite > cm.ramMax) { note('erreur', 'ram-max', 'Trop de mémoire pour cette carte mère', 'Elle accepte ' + cm.ramMax + ' Go au maximum.', ['memoire', 'carte-mere']); }
          if (ram.modules <= cm.slotsRam && ram.capacite <= cm.ramMax) { note('ok', 'ddr', 'Mémoire acceptée par la carte mère', ram.ddr + ', ' + ram.modules + ' barrettes sur ' + cm.slotsRam + ' emplacements.', ['memoire', 'carte-mere']); }
        }
      }
      if (ram) {
        if (ram.modules === 1) { note('alerte', 'canal', 'Une seule barrette', 'Avec une barrette, la mémoire travaille en simple canal et le processeur perd nettement en jeu. Prenez toujours un kit de deux.', ['memoire']); }
        if (ram.capacite <= 8) { note('alerte', 'ram-8', '8 Go ne suffisent plus', 'Windows et un navigateur les occupent déjà. Comptez 16 Go au minimum, 32 Go pour jouer tranquille.', ['memoire']); }
        else if (ram.capacite === 16 && gpu) { note('info', 'ram-16', '16 Go : suffisant aujourd\'hui', 'Les jeux récents commencent à en demander davantage. 32 Go est le volume conseillé si le budget le permet.', ['memoire']); }
        if (ram.ddr === 'DDR5' && ram.modules === 4 && ram.frequence > 6000) { note('alerte', 'ram-4', 'Quatre barrettes rapides', 'Quatre barrettes de DDR5 tiennent rarement leur profil au-delà de 6000 MHz. Deux barrettes de plus grande capacité sont plus sûres.', ['memoire']); }
        var plateforme = cm ? cm.socket : (cpu ? cpu.socket : null);
        if (ram.cudimm && plateforme && plateforme !== 'LGA1851') { note('alerte', 'cudimm', 'Barrettes CUDIMM hors de leur plateforme', 'Ces barrettes sont pensées pour les Intel Core Ultra. Sur ' + plateforme + ', elles tourneront à vitesse réduite : un kit classique convient mieux.', ['memoire']); }
        if (plateforme === 'AM5' && ram.frequence > 6400 && !ram.cudimm) { note('info', 'ram-am5', 'Au-delà de 6400 MHz, l\'AM5 n\'y gagne rien', 'Les Ryzen donnent leur meilleur autour de 6000 MHz en CL30. Plus rapide coûte plus cher et se stabilise moins bien.', ['memoire']); }
        if (plateforme === 'AM5' && ram.frequence < 5600) { note('info', 'ram-lente', 'Mémoire un peu lente pour un Ryzen', 'Un kit 6000 MHz CL30 fait gagner quelques images par seconde pour un écart de prix faible.', ['memoire']); }
        if (ram.ddr === 'DDR4' && ram.frequence < 3200) { note('info', 'ram-lente', 'Mémoire lente', 'En DDR4, le bon point est 3200 ou 3600 MHz.', ['memoire']); }
      }

      /* carte graphique */
      if (cpu && !gpu && !cpu.igpu) {
        note('erreur', 'video', 'Aucune sortie vidéo', 'Le ' + cpu.nom + ' n\'a pas de puce graphique intégrée : sans carte graphique, l\'écran restera noir.', ['gpu', 'cpu']);
      }
      if (cpu && !gpu && cpu.igpu) {
        note('info', 'igpu', 'Sans carte graphique', 'L\'affichage passe par la puce ' + cpu.igpu + ' du processeur : parfait pour le bureau et la vidéo, limité aux jeux légers.', ['gpu']);
      }
      if (gpu && boitier) {
        var marge = boitier.gpuMax - gpu.longueur;
        var radAvant = froid && froid.type === 'aio' && emplacementRadiateur(boitier, froid.radiateur) === 'avant';
        if (marge < 0) {
          note('erreur', 'gpu-longueur', 'La carte graphique ne rentre pas', 'Elle mesure ' + gpu.longueur + ' mm, le boîtier accepte ' + boitier.gpuMax + ' mm au plus.', ['gpu', 'boitier']);
        } else if (radAvant && marge < 55) {
          note('alerte', 'gpu-radiateur', 'Carte graphique et radiateur se gênent', 'Avec le radiateur du watercooling en façade, il manque de la place pour une carte de ' + gpu.longueur + ' mm. Il faut un boîtier qui accepte le radiateur en haut, ou une carte plus courte.', ['gpu', 'boitier', 'refroidissement']);
        } else if (marge < 15) {
          note('alerte', 'gpu-longueur', 'Carte graphique au millimètre', 'Il reste ' + marge + ' mm de marge : ça passe, mais les câbles d\'alimentation devront être coudés avec soin.', ['gpu', 'boitier']);
        } else {
          note('ok', 'gpu-longueur', 'La carte graphique rentre dans le boîtier', gpu.longueur + ' mm pour ' + boitier.gpuMax + ' mm admis.', ['gpu', 'boitier']);
        }
      }
      if (gpu && cm && cm.pcieGpu === '3.0' && PUCES_8_LIGNES.indexOf(gpu.puce) !== -1) {
        note('alerte', 'pcie', 'Port PCIe 3.0 et carte à 8 lignes', 'Cette carte graphique n\'utilise que la moitié du port. Sur une carte mère PCIe 3.0, elle perd des performances dès que sa mémoire vidéo est pleine.', ['gpu', 'carte-mere']);
      }

      /* refroidissement */
      if (cpu && !froid) {
        if (!cpu.ventirad) {
          note('erreur', 'ventirad', 'Il manque un refroidissement', 'Le ' + cpu.nom + ' est vendu sans ventirad.', ['refroidissement', 'cpu']);
        } else if (cpu.conso > 130) {
          note('alerte', 'ventirad-juste', 'Ventirad fourni trop juste', 'Le ' + cpu.ventirad + ' livré avec le processeur ne tient pas ses ' + cpu.conso + ' W en charge : il sera bruyant et le processeur ralentira. Un ventirad tour règle le problème.', ['refroidissement', 'cpu']);
        } else {
          note('ok', 'ventirad', 'Ventirad fourni avec le processeur', 'Le ' + cpu.ventirad + ' suffit pour ce processeur sobre. Un ventirad tour le rendrait plus silencieux.', ['refroidissement']);
        }
      }
      if (froid && cpu) {
        if (froid.sockets.indexOf(cpu.socket) === -1) {
          note('erreur', 'froid-socket', 'Refroidissement incompatible avec le processeur', 'Ce modèle n\'a pas de fixation ' + cpu.socket + '.', ['refroidissement', 'cpu']);
        } else {
          var ratio = froid.capacite / cpu.conso;
          if (ratio < 0.85) {
            note('alerte', 'froid-capacite', 'Refroidissement sous-dimensionné', 'Le ' + cpu.nom + ' peut dégager ' + cpu.conso + ' W en charge, ce modèle en évacue confortablement ' + froid.capacite + '. Il tiendra en jeu, pas en rendu ou en export.', ['refroidissement', 'cpu']);
          } else {
            note('ok', 'froid-capacite', 'Refroidissement à la hauteur du processeur', froid.capacite + ' W évacués pour ' + cpu.conso + ' W dégagés au maximum.', ['refroidissement', 'cpu']);
          }
        }
      }
      if (froid && boitier) {
        if (froid.type === 'air') {
          var jeuHauteur = boitier.ventiradMax - froid.hauteur;
          if (jeuHauteur < 0) { note('erreur', 'froid-hauteur', 'Le ventirad est trop haut', 'Il mesure ' + froid.hauteur + ' mm, le boîtier accepte ' + boitier.ventiradMax + ' mm : le panneau ne fermera pas.', ['refroidissement', 'boitier']); }
          else if (jeuHauteur < 4) { note('alerte', 'froid-hauteur', 'Ventirad au ras du panneau', 'Il reste ' + jeuHauteur + ' mm sous la vitre : ça ferme, sans marge.', ['refroidissement', 'boitier']); }
          else { note('ok', 'froid-hauteur', 'Le ventirad passe sous le panneau', froid.hauteur + ' mm pour ' + boitier.ventiradMax + ' mm admis.', ['refroidissement', 'boitier']); }
        } else {
          var ou = emplacementRadiateur(boitier, froid.radiateur);
          if (ou === null) { note('erreur', 'radiateur', 'Le radiateur ne se loge pas', 'Ce boîtier n\'a aucun emplacement pour un radiateur de ' + froid.radiateur + ' mm.', ['refroidissement', 'boitier']); }
          else { note('ok', 'radiateur', 'Le radiateur trouve sa place', 'Radiateur de ' + froid.radiateur + ' mm ' + POSITIONS[ou] + ' du boîtier.', ['refroidissement', 'boitier']); }
        }
      }

      /* boîtier */
      if (boitier && cm) {
        if (boitier.formatsCarteMere.indexOf(cm.format) === -1) {
          note('erreur', 'format', 'La carte mère ne rentre pas dans le boîtier', 'Carte mère ' + cm.format + ', boîtier prévu pour ' + boitier.formatsCarteMere.join(', ') + '.', ['boitier', 'carte-mere']);
        } else {
          note('ok', 'format', 'Carte mère au bon format pour le boîtier', cm.format + ' accepté.', ['boitier', 'carte-mere']);
        }
      }
      if (boitier && alim) {
        if (boitier.formatsAlim.indexOf(alim.format) === -1) {
          note('erreur', 'alim-format', 'L\'alimentation n\'est pas au bon format', 'Ce boîtier demande une alimentation ' + boitier.formatsAlim.join(' ou ') + ', celle-ci est en ' + alim.format + '.', ['alimentation', 'boitier']);
        } else if (boitier.alimMax && alim.longueur > boitier.alimMax) {
          note('erreur', 'alim-longueur', 'Alimentation trop longue', 'Elle mesure ' + alim.longueur + ' mm pour ' + boitier.alimMax + ' mm disponibles.', ['alimentation', 'boitier']);
        }
      }
      if (boitier) {
        var ajoutes = p.ventilateur.reduce(function (s, v) { return s + (v.lot || 1) * v.quantite; }, 0);
        var surRadiateur = froid && froid.type === 'aio' ? Math.round(froid.radiateur / (froid.radiateur % 140 === 0 ? 140 : 120)) : 0;
        if (boitier.type !== 'Mini-ITX' && boitier.ventilateursInclus + ajoutes + surRadiateur < 2) {
          note('alerte', 'ventilation', 'Boîtier livré sans ventilation suffisante', 'Il arrive avec ' + (boitier.ventilateursInclus ? pluriel(boitier.ventilateursInclus, 'ventilateur') : 'aucun ventilateur') + '. Prévoyez-en au moins deux ou trois pour faire circuler l\'air.', ['ventilateur', 'boitier']);
        }
      }

      /* alimentation */
      var conso = consommation(p), conseillee = alimentationConseillee(p);
      if (alim && cpu) {
        if (alim.puissance < conso * 1.1) {
          note('erreur', 'alim-puissance', 'Alimentation insuffisante', 'La configuration peut tirer ' + conso + ' W en charge, l\'alimentation en fournit ' + alim.puissance + '. Il en faut au moins ' + conseillee + '.', ['alimentation']);
        } else if (alim.puissance < conseillee) {
          note('alerte', 'alim-puissance', 'Alimentation un peu juste', conseillee + ' W sont conseillés pour cette configuration (' + conso + ' W en charge) : elle travaillera près de sa limite, donc plus chaude et plus bruyante.', ['alimentation']);
        } else {
          note('ok', 'alim-puissance', 'Alimentation bien dimensionnée', alim.puissance + ' W pour ' + conso + ' W en charge, ' + conseillee + ' W conseillés.', ['alimentation']);
        }
        if (gpu) {
          var besoin8 = { '1x 8 broches': 1, '2x 8 broches': 2, '3x 8 broches': 3, '1x 6 broches': 1 }[gpu.connecteur] || 0;
          var besoin12 = gpu.connecteur === '2x 12V-2x6' ? 2 : (gpu.connecteur === '12V-2x6' ? 1 : 0);
          if (besoin8 > alim.pcie8) {
            note('erreur', 'alim-cables', 'Pas assez de câbles pour la carte graphique', 'La carte demande ' + besoin8 + ' connecteurs 8 broches, l\'alimentation en propose ' + alim.pcie8 + '.', ['alimentation', 'gpu']);
          } else if (besoin12 > alim.c12v) {
            if (puce && puce.tgp >= 300) {
              note('alerte', 'alim-12v', 'Câble 12V-2x6 natif conseillé', 'Cette carte graphique consomme ' + puce.tgp + ' W. On la branche de préférence sur une alimentation ATX 3.1 avec son câble 12V-2x6 d\'origine, plutôt que sur un adaptateur.', ['alimentation', 'gpu']);
            } else {
              note('info', 'alim-12v', 'Carte graphique branchée sur adaptateur', 'L\'alimentation n\'a pas de câble 12V-2x6 : on utilisera l\'adaptateur livré avec la carte. C\'est sans risque à cette puissance.', ['alimentation', 'gpu']);
            }
          }
          if (puce && puce.tgp >= 250 && alim.qualite <= 2) {
            note('alerte', 'alim-qualite', 'Alimentation d\'entrée de gamme', 'Pour une carte graphique de ' + puce.tgp + ' W, une alimentation de meilleure facture protège mieux le reste de la machine.', ['alimentation']);
          }
        }
      }

      /* stockage */
      if (p.stockage.length && cm) {
        var nvme = p.stockage.filter(function (d) { return d.type === 'NVMe'; }).length;
        var sata = p.stockage.length - nvme;
        if (nvme > cm.m2) { note('erreur', 'm2', 'Trop de SSD M.2', 'La carte mère a ' + pluriel(cm.m2, 'emplacement') + ' M.2 pour ' + nvme + ' SSD choisis.', ['stockage', 'carte-mere']); }
        if (sata > cm.sata) { note('erreur', 'sata', 'Pas assez de ports SATA', 'La carte mère en a ' + cm.sata + ' pour ' + sata + ' disques.', ['stockage', 'carte-mere']); }
        if (p.stockage.some(function (d) { return d.interface === 'PCIe 5.0'; }) && cm.m2Gen5 === 0) {
          note('info', 'gen5', 'SSD PCIe 5.0 sur carte mère PCIe 4.0', 'Il fonctionnera, à la vitesse d\'un très bon SSD PCIe 4.0. La différence ne se sent pas en jeu.', ['stockage', 'carte-mere']);
        }
        if (nvme <= cm.m2 && sata <= cm.sata) { note('ok', 'm2', 'Tous les disques ont leur emplacement', '', ['stockage', 'carte-mere']); }
      }
      if (p.stockage.length && p.stockage.every(function (d) { return d.type === 'HDD'; })) {
        note('alerte', 'hdd', 'Aucun SSD', 'Un système installé sur disque dur met des minutes à démarrer. Ajoutez un SSD pour Windows et les jeux, le disque dur servira au stockage.', ['stockage']);
      }

      /* équilibre processeur / carte graphique */
      if (cpu && puce) {
        var besoin = besoinProcesseur(puce.perf);
        if (cpu.jeu < besoin.mini) {
          var mieux = (catalogue.cpu || []).filter(function (c) { return c.socket === cpu.socket && c.jeu >= besoin.ideal; }).sort(function (a, b) { return a.gamme - b.gamme || a.jeu - b.jeu; }).slice(0, 2);
          note('alerte', 'duo', 'Le processeur bridera la carte graphique', 'En 1080p et en 1440p, le ' + cpu.nom + ' ne suivra pas une ' + puce.nom + ' : une partie de son prix sera perdue.'
            + (mieux.length ? ' Sur le même socket, ' + mieux.map(function (c) { return 'le ' + c.nom; }).join(' ou ') + ' lui conviendrait.' : ' Une carte un cran en dessous serait plus cohérente.'), ['cpu', 'gpu']);
        } else if (cpu.gamme >= 4 && puce.perf < 34 && cpu.multi < 75) {
          note('info', 'duo', 'Processeur très au-dessus de la carte graphique', 'Pour le jeu seul, mieux vaut un processeur un cran en dessous et mettre la différence dans la carte graphique. Ce choix se défend pour le jeu compétitif à très haute fréquence.', ['cpu', 'gpu']);
        } else if (cpu.jeu >= besoin.ideal) {
          note('ok', 'duo', 'Bon duo processeur et carte graphique', 'Le ' + cpu.nom + ' laisse la ' + puce.nom + ' s\'exprimer pleinement.', ['cpu', 'gpu']);
        } else {
          note('ok', 'duo', 'Duo correct', 'Le processeur suit la carte graphique en 1440p et en 4K. En 1080p à très haute fréquence, c\'est lui qui fixera la limite.', ['cpu', 'gpu']);
        }
      }

      /* écran */
      if (puce && p.ecran.length) {
        var ecran = p.ecran[0];
        var uhd = /^(3840|5120)/.test(ecran.definition), qhd = /^(2560x1440|3440|3840x1600)/.test(ecran.definition);
        if (uhd && puce.perf < 48) { note('alerte', 'ecran', 'Écran trop exigeant pour cette carte', 'En 4K, une ' + puce.nom + ' devra baisser fortement les réglages. Un écran 1440p lui irait bien mieux.', ['ecran', 'gpu']); }
        else if (uhd && puce.vram < 12) { note('alerte', 'ecran', 'Mémoire vidéo courte pour la 4K', puce.vram + ' Go ne suffisent pas aux textures des jeux récents dans cette définition.', ['ecran', 'gpu']); }
        else if (qhd && puce.perf < 30) { note('info', 'ecran', 'Écran 1440p et carte d\'entrée de gamme', 'Il faudra s\'appuyer sur le DLSS ou le FSR dans les jeux lourds.', ['ecran', 'gpu']); }
        else if (!uhd && !qhd && puce.perf >= 60) { note('info', 'ecran', 'Carte graphique surdimensionnée pour le 1080p', 'Une ' + puce.nom + ' donne toute sa mesure en 1440p ou en 4K : un écran plus défini profiterait de ce qu\'elle sait faire.', ['ecran', 'gpu']); }
        else { note('ok', 'ecran', 'Écran en accord avec la carte graphique', '', ['ecran', 'gpu']); }
      }

      /* divers */
      if (cm && !cm.wifi && !p.accessoire.some(function (a) { return a.type === 'reseau'; })) {
        note('info', 'wifi', 'Carte mère sans Wi-Fi ni Bluetooth', 'Il faudra un câble réseau, ou ajouter une carte Wi-Fi dans les accessoires.', ['carte-mere', 'accessoire']);
      }

      /* ---------- bilan ---------- */
      var manquants = [];
      if (!cpu) { manquants.push('cpu'); }
      if (!cm) { manquants.push('carte-mere'); }
      if (!ram) { manquants.push('memoire'); }
      if (!p.stockage.length) { manquants.push('stockage'); }
      if (!boitier) { manquants.push('boitier'); }
      if (!alim) { manquants.push('alimentation'); }
      var erreurs = liste.filter(function (n) { return n.niveau === 'erreur'; }).length;
      var alertes = liste.filter(function (n) { return n.niveau === 'alerte'; }).length;
      var nbPieces = ['cpu', 'carte-mere', 'memoire', 'gpu', 'refroidissement', 'boitier', 'alimentation', 'systeme'].filter(function (c) { return p[c]; }).length
        + p.stockage.length + p.ventilateur.length + p.ecran.length + p.peripherique.length + p.accessoire.length;
      var etat = !nbPieces ? 'vide' : (erreurs ? 'erreur' : (manquants.length ? 'incomplet' : (alertes ? 'alerte' : 'ok')));
      var ordre = { erreur: 0, alerte: 1, info: 2, ok: 3 };
      liste.sort(function (a, b) { return ordre[a.niveau] - ordre[b.niveau]; });
      return {
        pieces: p, controles: liste, erreurs: erreurs, alertes: alertes, manquants: manquants, etat: etat, nbPieces: nbPieces,
        consommation: cpu ? conso : 0, alimentationConseillee: cpu ? conseillee : 0, jeu: niveauJeu(p),
        radiateur: froid && froid.type === 'aio' ? emplacementRadiateur(boitier, froid.radiateur) : null
      };
    }

    /*
     * Un composant est-il montable avec ce qui est déjà choisi ? Renvoie null si oui, sinon la raison en clair.
     * Seules les impossibilités franches comptent ici (les simples conseils sont dans analyser()).
     */
    function incompatibilite(categorie, c, p) {
      var cpu = p.cpu, cm = p['carte-mere'], ram = p.memoire, gpu = p.gpu, froid = p.refroidissement, boitier = p.boitier, alim = p.alimentation;
      switch (categorie) {
        case 'cpu':
          if (cm && cm.socket !== c.socket) { return 'Socket ' + c.socket + ', la carte mère est en ' + cm.socket; }
          if (froid && froid.sockets.indexOf(c.socket) === -1) { return 'Le refroidissement choisi ne se fixe pas sur ' + c.socket; }
          if (ram && c.ddr.indexOf(ram.ddr) === -1) { return 'N\'accepte pas la ' + ram.ddr; }
          return null;
        case 'carte-mere':
          if (cpu && cpu.socket !== c.socket) { return 'Socket ' + c.socket + ', le processeur est en ' + cpu.socket; }
          if (ram && ram.ddr !== c.ddr) { return 'Accepte la ' + c.ddr + ', la mémoire choisie est en ' + ram.ddr; }
          if (ram && ram.modules > c.slotsRam) { return 'Seulement ' + c.slotsRam + ' emplacements mémoire'; }
          if (boitier && boitier.formatsCarteMere.indexOf(c.format) === -1) { return 'Format ' + c.format + ' non accepté par le boîtier'; }
          if (p.stockage.filter(function (d) { return d.type === 'NVMe'; }).length > c.m2) { return 'Pas assez d\'emplacements M.2 pour vos SSD'; }
          return null;
        case 'memoire':
          if (cm && cm.ddr !== c.ddr) { return 'La carte mère demande de la ' + cm.ddr; }
          if (!cm && cpu && cpu.ddr.indexOf(c.ddr) === -1) { return 'Le processeur demande de la ' + cpu.ddr.join(' ou '); }
          if (cm && c.modules > cm.slotsRam) { return 'La carte mère n\'a que ' + cm.slotsRam + ' emplacements'; }
          if (cm && c.capacite > cm.ramMax) { return 'La carte mère accepte ' + cm.ramMax + ' Go au plus'; }
          return null;
        case 'gpu':
          if (boitier && c.longueur > boitier.gpuMax) { return c.longueur + ' mm : trop longue pour le boîtier (' + boitier.gpuMax + ' mm)'; }
          if (alim) {
            var b8 = { '1x 8 broches': 1, '2x 8 broches': 2, '3x 8 broches': 3, '1x 6 broches': 1 }[c.connecteur] || 0;
            if (b8 > alim.pcie8) { return 'Demande ' + b8 + ' connecteurs 8 broches, l\'alimentation en a ' + alim.pcie8; }
            if (c.puceInfos && cpu && alim.puissance < (cpu.conso + c.puceInfos.tgp + 60) * 1.1) { return 'Alimentation de ' + alim.puissance + ' W insuffisante'; }
          }
          return null;
        case 'stockage':
          if (cm && c.type === 'NVMe' && p.stockage.filter(function (d) { return d.type === 'NVMe'; }).length >= cm.m2) { return 'Plus d\'emplacement M.2 libre sur la carte mère'; }
          if (cm && c.type !== 'NVMe' && p.stockage.filter(function (d) { return d.type !== 'NVMe'; }).length >= cm.sata) { return 'Plus de port SATA libre sur la carte mère'; }
          return null;
        case 'refroidissement':
          if (cpu && c.sockets.indexOf(cpu.socket) === -1) { return 'Pas de fixation ' + cpu.socket; }
          if (!cpu && cm && c.sockets.indexOf(cm.socket) === -1) { return 'Pas de fixation ' + cm.socket; }
          if (boitier && c.type === 'air' && c.hauteur > boitier.ventiradMax) { return c.hauteur + ' mm : trop haut pour le boîtier (' + boitier.ventiradMax + ' mm)'; }
          if (boitier && c.type === 'aio' && emplacementRadiateur(boitier, c.radiateur) === null) { return 'Le boîtier n\'accepte pas de radiateur de ' + c.radiateur + ' mm'; }
          return null;
        case 'boitier':
          if (cm && c.formatsCarteMere.indexOf(cm.format) === -1) { return 'N\'accepte pas les cartes mères ' + cm.format; }
          if (gpu && gpu.longueur > c.gpuMax) { return 'Carte graphique de ' + gpu.longueur + ' mm, ' + c.gpuMax + ' mm admis'; }
          if (froid && froid.type === 'air' && froid.hauteur > c.ventiradMax) { return 'Ventirad de ' + froid.hauteur + ' mm, ' + c.ventiradMax + ' mm admis'; }
          if (froid && froid.type === 'aio' && emplacementRadiateur(c, froid.radiateur) === null) { return 'Pas d\'emplacement pour un radiateur de ' + froid.radiateur + ' mm'; }
          if (alim && c.formatsAlim.indexOf(alim.format) === -1) { return 'Demande une alimentation ' + c.formatsAlim.join(' ou '); }
          return null;
        case 'alimentation':
          if (boitier && boitier.formatsAlim.indexOf(c.format) === -1) { return 'Format ' + c.format + ', le boîtier demande ' + boitier.formatsAlim.join(' ou '); }
          if (boitier && boitier.alimMax && c.longueur > boitier.alimMax) { return 'Trop longue pour le boîtier'; }
          if (cpu && c.puissance < consommation(p) * 1.1) { return c.puissance + ' W : insuffisant pour cette configuration'; }
          if (gpu) {
            var n8 = { '1x 8 broches': 1, '2x 8 broches': 2, '3x 8 broches': 3, '1x 6 broches': 1 }[gpu.connecteur] || 0;
            if (n8 > c.pcie8) { return 'Pas assez de connecteurs 8 broches pour la carte graphique'; }
          }
          return null;
        default:
          return null;
      }
    }

    /* Mot sur un composant bien ou mal assorti au reste (ou null). Un « ! » en tête signale une mise en garde. */
    function conseil(categorie, c, p) {
      var cpu = p.cpu, cm = p['carte-mere'], gpu = p.gpu, puce = gpu ? gpu.puceInfos : null;
      switch (categorie) {
        case 'cpu':
          if (puce) {
            var b = besoinProcesseur(puce.perf);
            if (c.jeu < b.mini) { return '!Briderait votre carte graphique'; }
            if (c.jeu >= b.ideal) { return 'Suit votre carte graphique sans la brider'; }
          }
          return null;
        case 'gpu':
          if (cpu && c.puceInfos) {
            var plafond = plafondCarte(cpu.jeu), bb = besoinProcesseur(c.puceInfos.perf);
            if (cpu.jeu < bb.mini) { return '!Votre processeur la briderait'; }
            if (cpu.jeu >= bb.ideal && c.puceInfos.perf >= plafond * 0.5) { return 'Bon duo avec votre processeur'; }
          }
          return null;
        case 'carte-mere':
          if (cpu && cpu.socket === c.socket) {
            var voulu = cpu.conso >= 220 ? 4 : (cpu.conso >= 140 ? 3 : 2);
            if (c.vrm === voulu || (c.vrm === voulu + 1 && c.gamme <= 3)) { return 'Bien proportionnée pour ce processeur'; }
          }
          return null;
        case 'memoire':
          var socket = cm ? cm.socket : (cpu ? cpu.socket : null);
          if (socket === 'AM5' && c.ddr === 'DDR5' && c.frequence === 6000 && c.cl <= 30 && c.modules === 2 && c.capacite === 32) { return 'Le bon réglage pour un Ryzen'; }
          if (socket === 'LGA1851' && c.ddr === 'DDR5' && c.frequence >= 6400 && c.frequence <= 7200 && c.modules === 2 && c.capacite === 32) { return 'Bien assortie à un Core Ultra'; }
          if ((socket === 'AM4' || (socket === 'LGA1700' && cm && cm.ddr === 'DDR4')) && c.ddr === 'DDR4' && c.frequence >= 3200 && c.frequence <= 3600 && c.modules === 2 && c.capacite >= 16 && c.capacite <= 32) { return 'Le bon réglage en DDR4'; }
          return null;
        case 'refroidissement':
          if (cpu && c.sockets.indexOf(cpu.socket) !== -1) {
            var r = c.capacite / cpu.conso;
            if (r >= 1.05 && r <= 1.6) { return 'Bien dimensionné pour ce processeur'; }
          }
          return null;
        case 'alimentation':
          if (cpu) {
            var voulue = alimentationConseillee(p);
            var besoin12 = gpu && /12V-2x6/.test(gpu.connecteur);
            if (c.puissance >= voulue && c.puissance <= voulue + 200 && c.qualite >= 3 && (!besoin12 || c.c12v > 0)) { return 'Bien dimensionnée pour cette configuration'; }
          }
          return null;
        case 'boitier':
          if (gpu && c.gpuMax - gpu.longueur >= 30 && c.ventilateursInclus >= 3 && c.facade === 'mesh') { return 'Bien ventilé, avec de la marge pour votre carte'; }
          return null;
        case 'ecran':
          if (puce) {
            var uhd = /^(3840|5120)/.test(c.definition), qhd = /^(2560x1440|3440|3840x1600)/.test(c.definition);
            if ((uhd && puce.perf >= 62) || (qhd && puce.perf >= 34 && puce.perf < 80) || (!uhd && !qhd && puce.perf < 36)) { return 'À la mesure de votre carte graphique'; }
          }
          return null;
        default:
          return null;
      }
    }

    return {
      catalogue: catalogue, piece: piece, resoudre: resoudre, analyser: analyser, incompatibilite: incompatibilite, conseil: conseil,
      consommation: consommation, alimentationConseillee: alimentationConseillee, emplacementRadiateur: emplacementRadiateur,
      besoinProcesseur: besoinProcesseur, plafondCarte: plafondCarte
    };
  }

  A.moteur = { creer: creer, libelle: libelle, specs: specs, LONGUEUR_RAD: LONGUEUR_RAD };
  if (typeof module !== 'undefined' && module.exports) { module.exports = A.moteur; }
})(typeof window !== 'undefined' ? window : globalThis);
