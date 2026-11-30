/*
 * Plan de montage : dessine à l'échelle la configuration choisie, façon plan d'atelier.
 * Deux vues comme sur un vrai plan : la vue de côté (ce qu'on voit par la vitre) et la coupe
 * au niveau du processeur (pour juger la hauteur du ventirad). Toutes les cotes sont en millimètres
 * et viennent du catalogue.
 *
 *   Atelier.plan.dessiner(element, { nom, pieces: { boitier, 'carte-mere', cpu, refroidissement, memoire, gpu, alimentation, stockage: [], ventilateur: [] } })
 */
(function (monde) {
  'use strict';

  var A = monde.Atelier = monde.Atelier || {};
  var FORMATS = { 'E-ATX': [305, 277], ATX: [305, 244], mATX: [244, 244], ITX: [170, 170] }; /* [hauteur, profondeur] */
  var ORDRE_FORMATS = ['E-ATX', 'ATX', 'mATX', 'ITX'];
  var LONGUEUR_RAD = { 120: 157, 140: 177, 240: 277, 280: 317, 360: 397, 420: 457 };
  var compteur = 0;

  function arrondi(n) { return Math.round(n * 10) / 10; }
  function borne(v, mini, maxi) { return Math.max(mini, Math.min(maxi, v)); }
  function ech(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* Où va le radiateur d'un watercooling dans ce boîtier ? */
  function emplacementRadiateur(boitier, taille) {
    if (!boitier || !boitier.radiateurs) { return 'haut'; }
    var ordre = ['haut', 'avant', 'lateral', 'bas', 'arriere'];
    for (var i = 0; i < ordre.length; i++) {
      if ((boitier.radiateurs[ordre[i]] || []).indexOf(taille) !== -1) { return ordre[i]; }
    }
    return null;
  }

  /* Calcule toutes les formes du plan (coordonnées en mm, origine en haut à gauche du boîtier). */
  function geometrie(config) {
    var p = (config && config.pieces) || {};
    var boitier = p.boitier || null;
    var cm = p['carte-mere'] || null;
    var cpu = p.cpu || null;
    var froid = p.refroidissement || null;
    var ram = p.memoire || null;
    var gpu = p.gpu || null;
    var alim = p.alimentation || null;
    var stockage = p.stockage || [];
    var ventilos = p.ventilateur || [];

    var dims = boitier ? boitier.dimensions : [470, 225, 450];
    var H = dims[0], W = dims[1], D = dims[2];
    var mini = boitier && boitier.type === 'Mini-ITX';
    var double = !mini && W >= 268;                 /* double chambre : l'alimentation passe derrière la carte mère */
    var carenage = (mini || double) ? 0 : (H >= 380 ? 96 : 0);

    var formatsBoitier = boitier ? boitier.formatsCarteMere : ['ATX', 'mATX', 'ITX'];
    var plusGrand = ORDRE_FORMATS.filter(function (f) { return formatsBoitier.indexOf(f) !== -1; })[0] || 'ATX';
    var format = cm ? cm.format : (plusGrand === 'E-ATX' ? 'ATX' : plusGrand);
    var bh = FORMATS[format][0], bw = FORMATS[format][1];
    var hMax = Math.max(bh, FORMATS[plusGrand][0]);
    var bx = mini ? 14 : 20;
    var by = mini ? 18 : (double ? borne((H - hMax) * 0.42, 30, 90) : Math.max(28, H - carenage - hMax - 14));
    if (by + bh > H - 10) { by = Math.max(10, H - bh - 10); }
    var itx = format === 'ITX';
    var cx = bx + (itx ? 86 : 104), cy = by + (itx ? 62 : 72);

    var formes = [];      /* vue de côté */
    var coupe = [];       /* coupe au niveau du processeur */
    var cotes = [];
    var reperes = [];
    var legende = [];
    var alertes = [];

    function ajoute(liste, f) { liste.push(f); return f; }
    function repere(n, x, y) { reperes.push({ n: n, x: x, y: y }); }

    /* --- boîtier --- */
    ajoute(formes, { t: 'rect', x: 0, y: 0, w: D, h: H, c: 'boitier' + (boitier ? '' : ' fantome') });
    ajoute(formes, { t: 'rect', x: 22, y: H, w: 46, h: 12, c: 'pied' + (boitier ? '' : ' fantome') });
    ajoute(formes, { t: 'rect', x: D - 68, y: H, w: 46, h: 12, c: 'pied' + (boitier ? '' : ' fantome') });
    if (carenage) { ajoute(formes, { t: 'ligne', x1: 0, y1: H - carenage, x2: D, y2: H - carenage, c: 'trait-fin' }); }
    if (boitier && boitier.facade === 'mesh') {
      for (var m = 26; m < H - 26; m += 12) { ajoute(formes, { t: 'ligne', x1: D - 5, y1: m, x2: D, y2: m, c: 'trait-fin' }); }
    }
    legende.push({ n: 0, cat: 'Boîtier', nom: boitier ? boitier.libelle : null, cote: boitier ? H + ' × ' + W + ' × ' + D + ' mm' : '' });

    /* --- carte mère --- */
    ajoute(formes, { t: 'rect', x: bx, y: by, w: bw, h: bh, c: 'piece carte' + (cm ? '' : ' fantome') });
    ajoute(formes, { t: 'rect', x: cx - 24, y: cy - 24, w: 48, h: 48, c: 'piece socket' + (cpu ? '' : ' fantome') });
    repere(1, bx + bw - 18, by + bh - 18);
    legende.push({ n: 1, cat: 'Carte mère', nom: cm ? cm.libelle : null, cote: cm ? cm.format + ', ' + bh + ' × ' + bw + ' mm' : '' });

    /* --- mémoire --- */
    var nbRam = ram ? ram.modules : 2;
    var emplacements = itx ? 2 : (cm ? cm.slotsRam : 4);
    var rx0 = bx + (itx ? 138 : 174), ry0 = by + (itx ? 12 : 16), rl = 134;
    for (var s = 0; s < emplacements; s++) {
      var occupe = ram && (nbRam >= emplacements || (emplacements === 4 && nbRam === 2 ? (s === 1 || s === 3) : s < nbRam));
      ajoute(formes, { t: 'rect', x: rx0 + s * 9, y: ry0, w: 5.5, h: rl, c: 'piece ram' + (occupe ? ' plein' : ' fantome') });
    }
    repere(3, rx0 + emplacements * 9 + 12, ry0 + 14);
    legende.push({ n: 3, cat: 'Mémoire', nom: ram ? ram.libelle : null, cote: ram ? ram.modules + ' × ' + (ram.capacite / ram.modules) + ' Go' : '' });

    /* --- refroidissement --- */
    var xb = W - (double ? Math.round(W * 0.36) : 24) - 9;   /* plan de la carte mère dans la coupe */
    var hauteurMax = boitier ? boitier.ventiradMax : null;
    var froidTexte = '';
    if (froid && froid.type === 'aio') {
      var taille = froid.radiateur;
      var Lr = LONGUEUR_RAD[taille] || 277;
      var largeurRad = (taille === 140 || taille === 280 || taille === 420) ? 140 : 120;
      var nbV = Math.round(taille / largeurRad);
      var ou = emplacementRadiateur(boitier, taille);
      var conflitRad = boitier && ou === null;
      if (conflitRad) { ou = 'haut'; alertes.push('Le boîtier n\'accepte pas de radiateur de ' + taille + ' mm.'); }
      var classeRad = 'piece radiateur' + (conflitRad ? ' conflit' : '');
      ajoute(formes, { t: 'cercle', x: cx, y: cy, r: 36, c: 'piece pompe' });
      ajoute(formes, { t: 'cercle', x: cx, y: cy, r: 22, c: 'trait-fin' });
      var ax, ay;
      if (ou === 'avant') {
        var ry = borne(by - 4, 14, Math.max(14, H - carenage - Lr - 8));
        ajoute(formes, { t: 'rect', x: D - 8 - 27, y: ry, w: 27, h: Lr, c: classeRad + ' hachure' });
        for (var v1 = 0; v1 < nbV; v1++) { ajoute(formes, { t: 'rect', x: D - 8 - 52, y: ry + v1 * (Lr / nbV) + 3, w: 25, h: Lr / nbV - 6, c: 'piece ventilo' }); }
        ax = D - 8 - 52; ay = ry + 40;
      } else if (ou === 'lateral') {
        var lx = Math.min(D - 8 - largeurRad, bx + bw + 16), ly = borne(by, 14, H - Lr - 14);
        ajoute(formes, { t: 'rect', x: lx, y: ly, w: largeurRad, h: Lr, c: classeRad + ' hachure' });
        for (var v2 = 0; v2 < nbV; v2++) { ajoute(formes, { t: 'cercle', x: lx + largeurRad / 2, y: ly + (v2 + 0.5) * (Lr / nbV), r: largeurRad / 2 - 6, c: 'trait-fin' }); }
        ax = lx; ay = ly + 50;
      } else if (ou === 'bas') {
        var bxr = borne((D - Lr) / 2, 10, D - Lr - 10);
        ajoute(formes, { t: 'rect', x: bxr, y: H - 8 - 27, w: Lr, h: 27, c: classeRad + ' hachure' });
        for (var v3 = 0; v3 < nbV; v3++) { ajoute(formes, { t: 'rect', x: bxr + v3 * (Lr / nbV) + 3, y: H - 8 - 52, w: Lr / nbV - 6, h: 25, c: 'piece ventilo' }); }
        ax = bxr + 60; ay = H - 8 - 52;
      } else if (ou === 'arriere') {
        ajoute(formes, { t: 'rect', x: 6, y: by + 4, w: 27, h: Lr, c: classeRad + ' hachure' });
        ajoute(formes, { t: 'rect', x: 33, y: by + 7, w: 25, h: Lr - 6, c: 'piece ventilo' });
        ax = 58; ay = by + 30;
      } else {
        var tx = borne((D - Lr) / 2 + 6, 36, Math.max(36, D - Lr - 12));
        ajoute(formes, { t: 'rect', x: tx, y: 7, w: Lr, h: 27, c: classeRad + ' hachure' });
        for (var v4 = 0; v4 < nbV; v4++) { ajoute(formes, { t: 'rect', x: tx + v4 * (Lr / nbV) + 3, y: 34, w: Lr / nbV - 6, h: 25, c: 'piece ventilo' }); }
        ax = tx + Lr * 0.5; ay = 59;
        ajoute(coupe, { t: 'rect', x: (W - 24 - largeurRad) / 2, y: 7, w: largeurRad, h: 27, c: classeRad + ' hachure' });
        ajoute(coupe, { t: 'rect', x: (W - 24 - largeurRad) / 2 + 3, y: 34, w: largeurRad - 6, h: 25, c: 'piece ventilo' });
      }
      ajoute(formes, { t: 'chemin', d: 'M' + arrondi(cx + 20) + ' ' + arrondi(cy - 30) + ' C' + arrondi(cx + 60) + ' ' + arrondi(cy - 80) + ' ' + arrondi(ax - 30) + ' ' + arrondi(ay + 60) + ' ' + arrondi(ax) + ' ' + arrondi(ay), c: 'tuyau' });
      ajoute(formes, { t: 'chemin', d: 'M' + arrondi(cx + 32) + ' ' + arrondi(cy - 16) + ' C' + arrondi(cx + 78) + ' ' + arrondi(cy - 62) + ' ' + arrondi(ax - 12) + ' ' + arrondi(ay + 72) + ' ' + arrondi(ax + 14) + ' ' + arrondi(ay), c: 'tuyau' });
      ajoute(coupe, { t: 'rect', x: xb - 56, y: cy - 36, w: 56, h: 72, c: 'piece pompe' });
      froidTexte = 'Radiateur ' + taille + ' mm, ' + ({ haut: 'en haut', avant: 'en façade', lateral: 'sur le côté', bas: 'en bas', arriere: 'à l\'arrière' }[ou] || '');
      repere(2, cx, cy);
    } else {
      var hauteur = froid ? froid.hauteur : (cpu && cpu.ventirad ? 70 : 155);
      var tours = froid ? froid.tours : 1;
      var fantome = !froid && !(cpu && cpu.ventirad);
      var conflitHaut = froid && hauteurMax !== null && hauteur > hauteurMax;
      if (conflitHaut) { alertes.push('Le ventirad dépasse de ' + (hauteur - hauteurMax) + ' mm la hauteur admise par le boîtier.'); }
      var lf = borne(hauteur * 0.78, 88, 118);            /* largeur des ailettes */
      var bandes = tours === 2 ? [['ventilo', 25], ['tour', 45], ['ventilo', 25], ['tour', 45]] : (hauteur < 80 ? [['tour', 92]] : [['ventilo', 25], ['tour', 52]]);
      var total = bandes.reduce(function (somme, b) { return somme + b[1]; }, 0);
      var x = cx - total / 2 - (tours === 2 ? 6 : 0);
      var cl = fantome ? ' fantome' : (conflitHaut ? ' conflit' : '');
      bandes.forEach(function (b) {
        ajoute(formes, { t: 'rect', x: x, y: cy - lf / 2 + (b[0] === 'ventilo' ? 3 : 0), w: b[1], h: lf - (b[0] === 'ventilo' ? 6 : 0), c: 'piece ' + (b[0] === 'tour' ? 'tour hachure' : 'ventilo') + cl });
        x += b[1];
      });
      ajoute(coupe, { t: 'rect', x: xb - hauteur, y: cy - lf / 2, w: hauteur, h: lf, c: 'piece tour hachure' + cl });
      if (!fantome) {
        cotes.push({ vue: 'coupe', sens: 'h', x1: xb - hauteur, x2: xb, y: cy - lf / 2 - 16, texte: hauteur + '', c: conflitHaut ? 'conflit' : '' });
      }
      froidTexte = froid ? 'Hauteur ' + hauteur + ' mm' + (hauteurMax ? ' pour ' + hauteurMax + ' mm admis' : '') : (cpu && cpu.ventirad ? cpu.ventirad + ' fourni avec le processeur' : '');
      repere(2, cx - total / 2 + 14 - (tours === 2 ? 6 : 0), cy - lf / 2 + 16);
    }
    legende.push({ n: 2, cat: 'Refroidissement', nom: froid ? froid.libelle : (cpu && cpu.ventirad ? cpu.ventirad : null), cote: froidTexte, sousNom: cpu ? cpu.libelle : null });

    /* limite de hauteur du ventirad dans la coupe */
    if (hauteurMax !== null && !(froid && froid.type === 'aio')) {
      ajoute(coupe, { t: 'ligne', x1: xb - hauteurMax, y1: cy - 104, x2: xb - hauteurMax, y2: cy + 74, c: 'limite' });
      ajoute(coupe, { t: 'texte', x: xb - hauteurMax + 5, y: cy - 96, texte: 'maxi ' + hauteurMax, c: 'texte-limite' });
    }

    /* --- carte graphique --- */
    var gy = by + (itx ? 152 : 158);
    var longueur = gpu ? gpu.longueur : 300;
    var epaisseur = (gpu ? gpu.emplacements : 2.5) * 20.3;
    var gpuMax = boitier ? boitier.gpuMax : null;
    var conflitGpu = gpu && gpuMax !== null && longueur > gpuMax;
    if (conflitGpu) { alertes.push('La carte graphique dépasse de ' + (longueur - gpuMax) + ' mm la longueur admise par le boîtier.'); }
    var clGpu = gpu ? (conflitGpu ? ' conflit' : '') : ' fantome';
    var montrerGpu = gpu || !(cpu && cpu.igpu && !gpu && config && config.sansGpu);
    if (montrerGpu) {
      ajoute(formes, { t: 'rect', x: 4, y: gy, w: longueur, h: epaisseur, c: 'piece gpu' + clGpu });
      ajoute(formes, { t: 'ligne', x1: 4, y1: gy + 7, x2: 4 + longueur, y2: gy + 7, c: 'trait-fin' + clGpu });
      var nbVg = gpu ? gpu.ventilateurs : 3;
      for (var g = 0; g < nbVg; g++) {
        ajoute(formes, { t: 'rect', x: 4 + 16 + g * ((longueur - 32) / nbVg) + 4, y: gy + epaisseur - 9, w: (longueur - 32) / nbVg - 8, h: 9, c: 'trait-fin' + clGpu });
      }
      var largeurCarte = borne(104 + (longueur - 200) * 0.24, 100, 150);
      ajoute(coupe, { t: 'rect', x: xb - largeurCarte, y: gy, w: largeurCarte, h: epaisseur, c: 'piece gpu' + clGpu });
      if (gpu) {
        cotes.push({ vue: 'cote', sens: 'h', x1: 4, x2: 4 + longueur, y: gy + epaisseur + 18, texte: longueur + '', c: conflitGpu ? 'conflit' : 'signal' });
        repere(4, 4 + longueur - 20, gy + epaisseur / 2);
      }
      if (gpuMax !== null && gpuMax < D - 8) {
        ajoute(formes, { t: 'ligne', x1: 4 + gpuMax, y1: gy - 14, x2: 4 + gpuMax, y2: gy + epaisseur + 30, c: 'limite' });
        ajoute(formes, { t: 'texte', x: 4 + gpuMax - 5, y: gy - 6, texte: 'maxi ' + gpuMax, c: 'texte-limite', ancre: 'end' });
      }
    }
    legende.push({ n: 4, cat: 'Carte graphique', nom: gpu ? gpu.libelle : (cpu && cpu.igpu ? cpu.igpu + ' (intégrée au processeur)' : null),
      cote: gpu ? 'Longueur ' + longueur + ' mm' + (gpuMax ? ' pour ' + gpuMax + ' mm admis' : '') : '' });

    /* --- alimentation --- */
    var sfx = alim && alim.format !== 'ATX';
    var lAlim = alim ? alim.longueur : 160, hAlim = sfx ? 64 : 86;
    var clAlim = alim ? '' : ' fantome';
    if (double) {
      ajoute(formes, { t: 'rect', x: bx + 30, y: H - 12 - 150, w: lAlim, h: 150, c: 'piece alim cache' + clAlim });
      ajoute(coupe, { t: 'rect', x: W - 8 - hAlim, y: H - 12 - 150, w: hAlim, h: 150, c: 'piece alim' + clAlim });
      repere(5, bx + 30 + lAlim / 2, H - 12 - 75);
    } else if (mini) {
      ajoute(formes, { t: 'rect', x: D - 12 - lAlim, y: H - 10 - hAlim, w: lAlim, h: hAlim, c: 'piece alim cache' + clAlim });
      repere(5, D - 12 - lAlim / 2, H - 10 - hAlim / 2);
    } else {
      ajoute(formes, { t: 'rect', x: 8, y: H - 8 - hAlim, w: lAlim, h: hAlim, c: 'piece alim' + clAlim });
      ajoute(formes, { t: 'cercle', x: 8 + lAlim / 2, y: H - 8 - hAlim / 2, r: Math.min(34, hAlim / 2 - 6), c: 'trait-fin' + clAlim });
      ajoute(coupe, { t: 'rect', x: W - 8 - 150, y: H - 8 - hAlim, w: 150, h: hAlim, c: 'piece alim' + clAlim });
      repere(5, 8 + lAlim - 18, H - 8 - hAlim + 18);
    }
    legende.push({ n: 5, cat: 'Alimentation', nom: alim ? alim.libelle : null, cote: alim ? alim.puissance + ' W, ' + alim.format : '' });

    /* --- stockage --- */
    var m2 = 0, autres = 0;
    stockage.forEach(function (disque) {
      if (disque.type === 'NVMe') {
        var positions = [[cx - 2, gy - 27], [bx + 96, gy + epaisseur + 36], [bx + 96, gy + epaisseur + 70], [bx + 8, gy + epaisseur + 70]];
        var pos = positions[Math.min(m2, positions.length - 1)];
        if (pos[1] + 22 < by + bh - 2 && pos[1] > by) {
          ajoute(formes, { t: 'rect', x: pos[0], y: pos[1], w: disque.format === 'M.2 2230' ? 30 : 80, h: 22, c: 'piece ssd' });
        }
        if (m2 === 0) { repere(6, pos[0] + 94, pos[1] + 11); }
        m2++;
      } else {
        var large = disque.type === 'HDD' ? 147 : 100, haut = disque.type === 'HDD' ? 26 : 9;
        ajoute(formes, { t: 'rect', x: D - 24 - large, y: H - 16 - haut - autres * 32, w: large, h: haut, c: 'piece ssd cache' });
        autres++;
      }
    });
    legende.push({ n: 6, cat: 'Stockage', nom: stockage.length ? stockage.map(function (d) { return d.libelle; }).join(' + ') : null, cote: '' });

    /* --- ventilateurs du boîtier --- */
    var inclus = boitier ? boitier.ventilateursInclus : 0;
    var ajoutes = ventilos.reduce(function (somme, v) { return somme + (v.lot || 1) * (v.quantite || 1); }, 0);
    var totalV = inclus + ajoutes;
    var radAvant = froid && froid.type === 'aio' && emplacementRadiateur(boitier, froid.radiateur) === 'avant';
    var radArriere = froid && froid.type === 'aio' && emplacementRadiateur(boitier, froid.radiateur) === 'arriere';
    if (totalV > 0 && !mini) {
      var restants = totalV;
      if (!radArriere && restants > 0) { ajoute(formes, { t: 'rect', x: 5, y: by + 8, w: 25, h: 114, c: 'piece ventilo' }); restants--; }
      if (!radAvant) {
        var nAvant = Math.min(3, restants, Math.floor((H - carenage - 30) / 124));
        for (var f = 0; f < nAvant; f++) { ajoute(formes, { t: 'rect', x: D - 8 - 25, y: 22 + f * 124, w: 25, h: 116, c: 'piece ventilo' }); restants--; }
      }
    }

    /* --- coupe : enveloppe, plateau, vitre --- */
    var plateau = W - (double ? Math.round(W * 0.36) : 24);
    coupe.unshift({ t: 'rect', x: 0, y: 0, w: W, h: H, c: 'boitier' + (boitier ? '' : ' fantome') });
    coupe.push({ t: 'ligne', x1: plateau, y1: 8, x2: plateau, y2: H - (carenage ? carenage : 8), c: 'trait' });
    coupe.push({ t: 'rect', x: xb, y: by, w: 3, h: bh, c: 'piece carte plein' + (cm ? '' : ' fantome') });
    if (carenage) { coupe.push({ t: 'ligne', x1: 0, y1: H - carenage, x2: W, y2: H - carenage, c: 'trait-fin' }); }
    if (!boitier || boitier.vitre) {
      coupe.push({ t: 'ligne', x1: 3, y1: 14, x2: 3, y2: H - (carenage ? carenage + 4 : 14), c: 'vitre' });
      coupe.push({ t: 'ligne', x1: 6.5, y1: 14, x2: 6.5, y2: H - (carenage ? carenage + 4 : 14), c: 'vitre' });
    }
    coupe.push({ t: 'rect', x: 16, y: H, w: 34, h: 12, c: 'pied' + (boitier ? '' : ' fantome') });
    coupe.push({ t: 'rect', x: W - 50, y: H, w: 34, h: 12, c: 'pied' + (boitier ? '' : ' fantome') });

    /* --- cotes générales --- */
    if (boitier) {
      cotes.push({ vue: 'cote', sens: 'h', x1: 0, x2: D, y: H + 34, texte: D + '', c: '' });
      cotes.push({ vue: 'cote', sens: 'v', y1: 0, y2: H, x: -22, texte: H + '', c: '' });
      cotes.push({ vue: 'coupe', sens: 'h', x1: 0, x2: W, y: H + 34, texte: W + '', c: '' });
    }

    return { D: D, H: H, W: W, formes: formes, coupe: coupe, cotes: cotes, reperes: reperes, legende: legende, alertes: alertes, complet: !!boitier };
  }

  /* ---------- rendu SVG ---------- */
  function forme(f) {
    var c = 'plan__' + f.c.split(' ').join(' plan__');
    if (f.t === 'rect') { return '<rect class="' + c + '" x="' + arrondi(f.x) + '" y="' + arrondi(f.y) + '" width="' + arrondi(Math.max(0.5, f.w)) + '" height="' + arrondi(Math.max(0.5, f.h)) + '"/>'; }
    if (f.t === 'ligne') { return '<line class="' + c + '" x1="' + arrondi(f.x1) + '" y1="' + arrondi(f.y1) + '" x2="' + arrondi(f.x2) + '" y2="' + arrondi(f.y2) + '"/>'; }
    if (f.t === 'cercle') { return '<circle class="' + c + '" cx="' + arrondi(f.x) + '" cy="' + arrondi(f.y) + '" r="' + arrondi(f.r) + '"/>'; }
    if (f.t === 'chemin') { return '<path class="' + c + '" d="' + f.d + '"/>'; }
    if (f.t === 'texte') { return '<text class="' + c + '" x="' + arrondi(f.x) + '" y="' + arrondi(f.y) + '"' + (f.ancre ? ' text-anchor="' + f.ancre + '"' : '') + '>' + ech(f.texte) + '</text>'; }
    return '';
  }

  /* Cote : trait, deux attaches obliques et la mesure. */
  function cote(k) {
    var cl = 'plan__cote' + (k.c ? ' plan__cote--' + k.c : '');
    if (k.sens === 'h') {
      return '<g class="' + cl + '"><line x1="' + arrondi(k.x1) + '" y1="' + arrondi(k.y) + '" x2="' + arrondi(k.x2) + '" y2="' + arrondi(k.y) + '"/>'
        + '<line x1="' + arrondi(k.x1) + '" y1="' + arrondi(k.y - 7) + '" x2="' + arrondi(k.x1) + '" y2="' + arrondi(k.y + 7) + '"/>'
        + '<line x1="' + arrondi(k.x2) + '" y1="' + arrondi(k.y - 7) + '" x2="' + arrondi(k.x2) + '" y2="' + arrondi(k.y + 7) + '"/>'
        + '<line x1="' + arrondi(k.x1 - 4) + '" y1="' + arrondi(k.y + 4) + '" x2="' + arrondi(k.x1 + 4) + '" y2="' + arrondi(k.y - 4) + '"/>'
        + '<line x1="' + arrondi(k.x2 - 4) + '" y1="' + arrondi(k.y + 4) + '" x2="' + arrondi(k.x2 + 4) + '" y2="' + arrondi(k.y - 4) + '"/>'
        + '<text x="' + arrondi((k.x1 + k.x2) / 2) + '" y="' + arrondi(k.y - 6) + '" text-anchor="middle">' + ech(k.texte) + '</text></g>';
    }
    var milieu = (k.y1 + k.y2) / 2;
    return '<g class="' + cl + '"><line x1="' + arrondi(k.x) + '" y1="' + arrondi(k.y1) + '" x2="' + arrondi(k.x) + '" y2="' + arrondi(k.y2) + '"/>'
      + '<line x1="' + arrondi(k.x - 7) + '" y1="' + arrondi(k.y1) + '" x2="' + arrondi(k.x + 7) + '" y2="' + arrondi(k.y1) + '"/>'
      + '<line x1="' + arrondi(k.x - 7) + '" y1="' + arrondi(k.y2) + '" x2="' + arrondi(k.x + 7) + '" y2="' + arrondi(k.y2) + '"/>'
      + '<line x1="' + arrondi(k.x - 4) + '" y1="' + arrondi(k.y1 + 4) + '" x2="' + arrondi(k.x + 4) + '" y2="' + arrondi(k.y1 - 4) + '"/>'
      + '<line x1="' + arrondi(k.x - 4) + '" y1="' + arrondi(k.y2 + 4) + '" x2="' + arrondi(k.x + 4) + '" y2="' + arrondi(k.y2 - 4) + '"/>'
      + '<text x="' + arrondi(k.x - 7) + '" y="' + arrondi(milieu) + '" text-anchor="middle" transform="rotate(-90 ' + arrondi(k.x - 7) + ' ' + arrondi(milieu) + ')">' + ech(k.texte) + '</text></g>';
  }

  function svg(config, options) {
    options = options || {};
    var g = geometrie(config);
    var id = 'plan' + (++compteur);
    var gauche = 44, haut = 26, entre = 70, droite = 26, bas = 86;
    var avecCoupe = options.coupe !== false;
    var largeur = gauche + g.D + (avecCoupe ? entre + g.W : 0) + droite;
    var hauteurTotale = haut + g.H + bas;
    var xCoupe = gauche + g.D + entre;
    var h = '<svg class="plan__dessin" viewBox="0 0 ' + arrondi(largeur) + ' ' + arrondi(hauteurTotale) + '" role="img" aria-label="' + ech(options.description || 'Plan de montage à l\'échelle de la configuration') + '">'
      + '<defs><pattern id="' + id + '-h" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="plan__hachure-trait" x1="0" y1="0" x2="0" y2="5"/></pattern></defs>'
      + '<g transform="translate(' + gauche + ' ' + haut + ')" class="plan__vue">'
      + g.formes.map(forme).join('')
      + g.cotes.filter(function (k) { return k.vue === 'cote'; }).map(cote).join('')
      + g.reperes.map(function (r) { return '<g class="plan__repere"><circle cx="' + arrondi(r.x) + '" cy="' + arrondi(r.y) + '" r="10"/><text x="' + arrondi(r.x) + '" y="' + arrondi(r.y + 4.2) + '" text-anchor="middle">' + r.n + '</text></g>'; }).join('')
      + '<text class="plan__titre-vue" x="0" y="' + arrondi(g.H + 66) + '">Vue de côté</text>'
      + '</g>';
    if (avecCoupe) {
      h += '<g transform="translate(' + arrondi(xCoupe) + ' ' + haut + ')" class="plan__vue">'
        + g.coupe.map(forme).join('')
        + g.cotes.filter(function (k) { return k.vue === 'coupe'; }).map(cote).join('')
        + '<text class="plan__titre-vue" x="0" y="' + arrondi(g.H + 66) + '">Coupe, vue de face</text>'
        + '</g>';
    }
    h += '</svg>';
    return h.split('plan__hachure"').join('plan__hachure" style="fill:url(#' + id + '-h)"');
  }

  function legendeHtml(g, options) {
    var lignes = g.legende.filter(function (l) { return l.n > 0; }).sort(function (x, y) { return x.n - y.n; }).map(function (l) {
      return '<tr class="' + (l.nom ? '' : 'plan__ligne-vide') + '"><td><span class="plan__numero">' + l.n + '</span></td><th scope="row">' + ech(l.cat) + '</th>'
        + '<td>' + (l.nom ? ech(l.nom) + (l.sousNom ? '<small>' + ech(l.sousNom) + '</small>' : '') : 'À choisir') + '</td><td>' + ech(l.cote || '') + '</td></tr>';
    }).join('');
    var boitier = g.legende[0];
    return '<div class="plan__cartouche"><table class="plan__nomenclature"><caption>' + ech(options.titre ? 'Nomenclature : ' + options.titre : 'Nomenclature') + '</caption><tbody>' + lignes
      + '<tr class="' + (boitier.nom ? '' : 'plan__ligne-vide') + '"><td></td><th scope="row">Boîtier</th><td>' + (boitier.nom ? ech(boitier.nom) : 'À choisir') + '</td><td>' + ech(boitier.cote) + '</td></tr>'
      + '</tbody></table><p class="plan__echelle">Dessin à l\'échelle, cotes en millimètres. Disposition de principe : l\'emplacement exact des pièces varie selon le boîtier.</p></div>';
  }

  A.plan = {
    geometrie: geometrie,
    svg: svg,
    emplacementRadiateur: emplacementRadiateur,
    dessiner: function (element, config, options) {
      options = options || {};
      var g = geometrie(config);
      element.innerHTML = '<div class="plan__defilement">' + svg(config, options) + '</div>' + (options.legende ? legendeHtml(g, options) : '');
      return g;
    }
  };

  if (typeof module !== 'undefined' && module.exports) { module.exports = A.plan; }
})(typeof window !== 'undefined' ? window : globalThis);
