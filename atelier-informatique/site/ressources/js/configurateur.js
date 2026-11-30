/*
 * Interface du configurateur : emplacements, catalogue filtrable, bilan, plan de montage, demande de devis.
 * Les règles de compatibilité sont dans moteur.js, le dessin dans plan.js.
 */
(function () {
  'use strict';

  var A = window.Atelier;
  var CLE_STOCKAGE = 'atelier-configuration-v1';
  var PAR_PAGE = 40;
  var COULEURS = { noir: 'Noir', blanc: 'Blanc', gris: 'Gris', argent: 'Argent', autre: 'Autre' };
  var TYPES = { air: 'Ventirad', aio: 'Watercooling', NVMe: 'SSD NVMe', SATA: 'SSD SATA', HDD: 'Disque dur', clavier: 'Clavier', souris: 'Souris', casque: 'Casque', tapis: 'Tapis',
    micro: 'Micro', webcam: 'Webcam', manette: 'Manette', enceintes: 'Enceintes', 'pate-thermique': 'Pâte thermique', reseau: 'Réseau', 'support-gpu': 'Support de carte', cable: 'Câbles',
    controleur: 'Contrôleur', divers: 'Divers' };
  var NIVEAUX = { erreur: 'Incompatible', alerte: 'À vérifier', info: 'Bon à savoir', ok: 'Vérifié' };

  A.pages.configurateur = function (racine) {
    var bloc = racine.querySelector('[data-configurateur]');
    if (!bloc) { return; }
    var donnees = A.lire('donnees-configurateur', racine) || { categories: [] };
    var imagesPieces = donnees.images || {};
    var zones = {
      emplacements: bloc.querySelector('[data-emplacements]'), catalogue: bloc.querySelector('[data-catalogue]'), bilan: bloc.querySelector('[data-bilan]'),
      plan: bloc.querySelector('[data-plan]'), grille: bloc.querySelector('[data-grille]'), configs: bloc.querySelector('[data-liste-configs]')
    };
    var categories = [], moteur = null, configs = [], prix = {};
    var etat = { config: vide(), actif: 'cpu', filtres: {}, tri: {}, recherche: {}, compatibles: true, limite: PAR_PAGE, nom: '' };
    var analyse = null;

    function vide() {
      return { cpu: null, 'carte-mere': null, memoire: null, gpu: null, stockage: [], refroidissement: null, boitier: null, alimentation: null, ventilateur: [], systeme: null, ecran: [], peripherique: [], accessoire: [] };
    }
    function cat(id) { return categories.filter(function (c) { return c.id === id; })[0]; }
    function e(t) { return A.echapper(t); }

    /* ---------- chargement ---------- */
    function charger(nom) {
      return fetch(A.base + 'ressources/catalogue/' + nom + '.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    }
    var noms = donnees.categories.map(function (c) { return c.id; }).concat(['gpu-puces', 'configs']);
    Promise.all(noms.map(charger).concat([A.api('prix')])).then(function (resultats) {
      var catalogue = {};
      noms.forEach(function (nom, i) { catalogue[nom] = resultats[i]; });
      prix = (resultats[noms.length] && resultats[noms.length].composants) || {};
      configs = catalogue.configs || [];
      delete catalogue.configs;
      Object.keys(catalogue).forEach(function (c) {
        catalogue[c] = (catalogue[c] || []).filter(function (x) { return !(prix[c + ':' + x.id] && prix[c + ':' + x.id].masque); });
      });
      categories = donnees.categories.filter(function (c) { return (catalogue[c.id] || []).length; });
      if (!categories.length) {
        zones.emplacements.innerHTML = '<p class="message message--erreur">Le catalogue n\'a pas pu être chargé. Rechargez la page.</p>';
        return;
      }
      moteur = A.moteur.creer(catalogue);
      restaurer();
      brancher();
      rafraichir();
    });

    /* ---------- mémoire de la configuration ---------- */
    function nettoyer(config) {
      var propre = vide();
      if (!config || typeof config !== 'object') { return propre; }
      categories.forEach(function (c) {
        var v = config[c.id];
        if (c.multiple) {
          propre[c.id] = [].concat(v || []).map(function (x) {
            var id = typeof x === 'string' ? x : (x && x.id);
            if (!moteur.piece(c.id, id)) { return null; }
            return c.quantite ? { id: id, quantite: Math.max(1, Math.min(9, (x && x.quantite) || 1)) } : id;
          }).filter(Boolean).slice(0, c.max || 4);
        } else if (typeof v === 'string' && moteur.piece(c.id, v)) {
          propre[c.id] = v;
        }
      });
      return propre;
    }
    function encoder(config) {
      var court = {};
      Object.keys(config).forEach(function (k) { if (config[k] && (!Array.isArray(config[k]) || config[k].length)) { court[k] = config[k]; } });
      try { return btoa(unescape(encodeURIComponent(JSON.stringify(court)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } catch (err) { return ''; }
    }
    function decoder(texte) {
      try { return JSON.parse(decodeURIComponent(escape(atob(texte.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (err) { return null; }
    }
    function restaurer() {
      var params = A.parametres();
      /* « ?famille=gpu » ouvre directement cette famille de pièces (liens depuis la galerie de l'accueil) */
      if (params.famille && categories.some(function (c) { return c.id === params.famille; })) { etat.actif = params.famille; }
      if (params.c) { var recue = decoder(params.c); if (recue) { etat.config = nettoyer(recue); return; } }
      if (params.config) {
        var conseillee = configs.filter(function (c) { return c.id === params.config; })[0];
        if (conseillee) { etat.config = nettoyer(conseillee.pieces); etat.nom = conseillee.nom; return; }
      }
      try {
        var gardee = JSON.parse(window.localStorage.getItem(CLE_STOCKAGE) || 'null');
        if (gardee) { etat.config = nettoyer(gardee.config); etat.nom = gardee.nom || ''; }
      } catch (err) { /* stockage indisponible */ }
    }
    function memoriser() {
      try { window.localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ config: etat.config, nom: etat.nom })); } catch (err) { /* sans gravité */ }
    }

    /* ---------- actions sur la configuration ---------- */
    function estChoisi(idCat, id) {
      var v = etat.config[idCat];
      if (Array.isArray(v)) { return v.some(function (x) { return (typeof x === 'string' ? x : x.id) === id; }); }
      return v === id;
    }
    function choisir(idCat, id) {
      var c = cat(idCat);
      if (c.multiple) {
        if (estChoisi(idCat, id)) { return; }
        if (etat.config[idCat].length >= (c.max || 4)) { return; }
        etat.config[idCat].push(c.quantite ? { id: id, quantite: 1 } : id);
      } else {
        etat.config[idCat] = id;
        var prochaine = categories[categories.indexOf(c) + 1];
        if (prochaine && videOuNon(prochaine)) { etat.actif = prochaine.id; etat.limite = PAR_PAGE; }
      }
      etat.nom = '';
      rafraichir(true);
    }
    function videOuNon(c) { var v = etat.config[c.id]; return Array.isArray(v) ? !v.length : !v; }
    function retirer(idCat, id) {
      var c = cat(idCat);
      if (c.multiple) { etat.config[idCat] = etat.config[idCat].filter(function (x) { return (typeof x === 'string' ? x : x.id) !== id; }); }
      else { etat.config[idCat] = null; }
      etat.nom = '';
      rafraichir();
    }
    function quantite(idCat, id, delta) {
      etat.config[idCat].forEach(function (x) { if (x.id === id) { x.quantite = Math.max(1, Math.min(9, x.quantite + delta)); } });
      rafraichir();
    }

    /* ---------- affichage : emplacements ---------- */
    function prixDe(idCat, id) { var p = prix[idCat + ':' + id]; return p && p.prix ? p.prix : null; }
    function etatCategorie(idCat) {
      var pire = null;
      analyse.controles.forEach(function (c) {
        if (c.categories.indexOf(idCat) === -1 || c.niveau === 'ok' || c.niveau === 'info') { return; }
        if (c.niveau === 'erreur' || !pire) { pire = c.niveau; }
      });
      return pire;
    }
    function rendreEmplacements() {
      zones.emplacements.innerHTML = '<ol class="cfg__liste">' + categories.map(function (c) {
        var v = etat.config[c.id];
        var choisis = (Array.isArray(v) ? v : (v ? [v] : [])).map(function (x) {
          var id = typeof x === 'string' ? x : x.id, piece = moteur.piece(c.id, id);
          return piece ? { id: id, nom: piece.libelle, quantite: typeof x === 'string' ? 1 : x.quantite } : null;
        }).filter(Boolean);
        var souci = etatCategorie(c.id);
        var fourni = c.id === 'refroidissement' && !choisis.length && analyse.pieces.cpu && analyse.pieces.cpu.ventirad;
        var integre = c.id === 'gpu' && !choisis.length && analyse.pieces.cpu && analyse.pieces.cpu.igpu;
        var texte = choisis.length ? choisis.map(function (x) { return e(x.nom) + (x.quantite > 1 ? ' × ' + x.quantite : ''); }).join('<br>')
          : (fourni ? 'Ventirad fourni avec le processeur' : (integre ? 'Puce graphique du processeur' : (c.requis ? 'À choisir' : 'Facultatif')));
        return '<li><button type="button" class="cfg__emplacement' + (c.id === etat.actif ? ' cfg__emplacement--actif' : '') + (choisis.length ? ' cfg__emplacement--rempli' : '')
          + (souci ? ' cfg__emplacement--' + souci : '') + '" data-categorie="' + c.id + '" aria-current="' + (c.id === etat.actif ? 'true' : 'false') + '">'
          + '<span class="cfg__emplacement-icone">' + A.icone(c.icone, 22) + '</span>'
          + '<span class="cfg__emplacement-texte"><span class="cfg__emplacement-nom">' + e(c.nom) + '</span><span class="cfg__emplacement-choix">' + texte + '</span></span>'
          + '<span class="cfg__emplacement-etat" aria-hidden="true"></span>'
          + (souci ? '<span class="visuellement-cache">' + NIVEAUX[souci] + '</span>' : '') + '</button></li>';
      }).join('') + '</ol>';
    }

    /* ---------- affichage : catalogue ---------- */
    var FACETTES = {
      cpu: [['marque', 'Marque'], ['socket', 'Socket'], ['generation', 'Génération']],
      'carte-mere': [['marque', 'Marque'], ['chipset', 'Chipset'], ['format', 'Format']],
      memoire: [['capacite', 'Capacité', function (v) { return v + ' Go'; }], ['ddr', 'Type'], ['marque', 'Marque']],
      gpu: [['puce', 'Puce', function (v) { var p = moteur.piece('gpu-puces', v); return p ? p.nom.replace('GeForce ', '').replace('Radeon ', '') : v; }], ['marque', 'Marque'], ['couleur', 'Couleur', function (v) { return COULEURS[v]; }]],
      stockage: [['type', 'Type', function (v) { return TYPES[v]; }], ['capacite', 'Capacité', function (v) { return v >= 1000 ? String(v / 1000).replace('.', ',') + ' To' : v + ' Go'; }], ['marque', 'Marque']],
      refroidissement: [['type', 'Type', function (v) { return TYPES[v]; }], ['radiateur', 'Radiateur', function (v) { return v + ' mm'; }], ['marque', 'Marque'], ['couleur', 'Couleur', function (v) { return COULEURS[v]; }]],
      boitier: [['type', 'Format'], ['marque', 'Marque'], ['couleur', 'Couleur', function (v) { return COULEURS[v]; }]],
      alimentation: [['puissance', 'Puissance', function (v) { return v + ' W'; }], ['marque', 'Marque'], ['format', 'Format']],
      ventilateur: [['taille', 'Taille', function (v) { return v + ' mm'; }], ['marque', 'Marque'], ['couleur', 'Couleur', function (v) { return COULEURS[v]; }]],
      ecran: [['definition', 'Définition', function (v) { return v.replace('x', ' × '); }], ['dalle', 'Dalle'], ['marque', 'Marque']],
      peripherique: [['type', 'Type', function (v) { return TYPES[v]; }], ['marque', 'Marque']],
      accessoire: [['type', 'Type', function (v) { return TYPES[v]; }]],
      systeme: []
    };
    var TRIS = {
      conseil: 'Conseillés d\'abord', performance: 'Les plus performants', 'gamme-asc': 'Du plus abordable au plus cher', 'gamme-desc': 'Du plus cher au plus abordable', nom: 'Par nom'
    };
    function mesure(idCat, c) {
      switch (idCat) {
        case 'cpu': return c.jeu * 2.5 + c.multi / 8;
        case 'gpu': return c.puceInfos ? c.puceInfos.perf * 10 + c.gamme : c.gamme;
        case 'memoire': return c.capacite * 100 + c.frequence / 100;
        case 'stockage': return c.lecture + c.capacite / 10;
        case 'alimentation': return c.puissance + c.qualite * 10;
        case 'refroidissement': return c.capacite;
        case 'carte-mere': return c.vrm * 10 + c.m2;
        case 'ecran': return c.frequence + (/^(3840|5120)/.test(c.definition) ? 400 : (/^2560x1440|^3440/.test(c.definition) ? 200 : 0));
        default: return c.gamme;
      }
    }
    function listeActive() {
      var idCat = etat.actif, pieces = analyse.pieces;
      var filtres = etat.filtres[idCat] || {}, recherche = (etat.recherche[idCat] || '').toLowerCase().trim(), tri = etat.tri[idCat] || 'conseil';
      var mots = recherche.split(/\s+/).filter(Boolean);
      var lignes = moteur.catalogue[idCat].map(function (c) {
        return { c: c, raison: estChoisi(idCat, c.id) ? null : moteur.incompatibilite(idCat, c, pieces), conseil: moteur.conseil(idCat, c, pieces), choisi: estChoisi(idCat, c.id) };
      }).filter(function (l) {
        for (var cle in filtres) { if (filtres[cle] !== '' && String(l.c[cle]) !== filtres[cle]) { return false; } }
        if (mots.length) {
          var botte = (l.c.libelle + ' ' + (l.c.puceInfos ? l.c.puceInfos.nom : '') + ' ' + (l.c.socket || '') + ' ' + (l.c.chipset || '')).toLowerCase();
          if (!mots.every(function (m) { return botte.indexOf(m) !== -1; })) { return false; }
        }
        return true;
      });
      var masques = lignes.filter(function (l) { return l.raison; }).length;
      if (etat.compatibles) { lignes = lignes.filter(function (l) { return !l.raison; }); }
      lignes.sort(function (a, b) {
        if (a.choisi !== b.choisi) { return a.choisi ? -1 : 1; }
        if (!!a.raison !== !!b.raison) { return a.raison ? 1 : -1; }
        if (tri === 'nom') { return a.c.libelle.localeCompare(b.c.libelle, 'fr'); }
        if (tri === 'gamme-asc') { return a.c.gamme - b.c.gamme || mesure(idCat, a.c) - mesure(idCat, b.c); }
        if (tri === 'gamme-desc') { return b.c.gamme - a.c.gamme || mesure(idCat, b.c) - mesure(idCat, a.c); }
        if (tri === 'performance') { return mesure(idCat, b.c) - mesure(idCat, a.c); }
        /* conseillés d'abord : les bons duos en tête, les mises en garde en queue, puis le cœur de gamme avant les extrêmes */
        var na = note(a.conseil), nb = note(b.conseil);
        if (na !== nb) { return nb - na; }
        if (na > 0 && a.c.gamme !== b.c.gamme) { return a.c.gamme - b.c.gamme; }
        var ea = Math.abs(a.c.gamme - 3), eb = Math.abs(b.c.gamme - 3);
        if (ea !== eb) { return ea - eb; }
        if (a.c.gamme !== b.c.gamme) { return a.c.gamme - b.c.gamme; }
        return mesure(idCat, b.c) - mesure(idCat, a.c) || a.c.libelle.localeCompare(b.c.libelle, 'fr');
      });
      return { lignes: lignes, masques: masques };
    }
    function note(conseil) { return !conseil ? 0 : (conseil.charAt(0) === '!' ? -1 : 1); }
    function gammeHtml(n) {
      var h = '<span class="cfg__gamme" title="Gamme de prix : ' + n + ' sur 5" aria-label="Gamme de prix : ' + n + ' sur 5">';
      for (var i = 1; i <= 5; i++) { h += '<i' + (i <= n ? ' class="plein"' : '') + '></i>'; }
      return h + '</span>';
    }
    function rendreCatalogue() {
      var c = cat(etat.actif), idCat = c.id;
      var resultat = listeActive(), lignes = resultat.lignes;
      var filtres = etat.filtres[idCat] || {};
      var facettes = (FACETTES[idCat] || []).map(function (f) {
        var valeurs = {};
        moteur.catalogue[idCat].forEach(function (x) { if (x[f[0]] !== undefined && x[f[0]] !== null) { valeurs[x[f[0]]] = true; } });
        var cles = Object.keys(valeurs);
        if (cles.length < 2) { return ''; }
        cles.sort(function (a, b) { return isNaN(a) || isNaN(b) ? String(a).localeCompare(String(b), 'fr') : a - b; });
        if (f[0] === 'puce') { cles.sort(function (a, b) { return (moteur.piece('gpu-puces', b) || {}).perf - (moteur.piece('gpu-puces', a) || {}).perf; }); }
        return '<label class="cfg__filtre"><span>' + f[1] + '</span><select data-filtre="' + f[0] + '"><option value="">Tout</option>' + cles.map(function (v) {
          return '<option value="' + e(v) + '"' + (filtres[f[0]] === String(v) ? ' selected' : '') + '>' + e(f[2] ? f[2](isNaN(v) ? v : +v) : v) + '</option>';
        }).join('') + '</select></label>';
      }).join('');
      var tri = etat.tri[idCat] || 'conseil';
      var visibles = lignes.slice(0, etat.limite);
      var h = '<button type="button" class="cfg__retour" data-retour>' + A.icone('retour', 18) + ' Toutes les pièces</button>'
        + '<header class="cfg__cat-tete' + (imagesPieces[idCat] ? ' cfg__cat-tete--image' : '') + '"><div><h2 class="cfg__cat-titre">' + e(c.pluriel) + '</h2><p class="cfg__cat-aide">' + e(c.aide) + '</p>'
        + '<p class="cfg__cat-compte">' + lignes.length + ' sur ' + moteur.catalogue[idCat].length + '</p></div>'
        + (imagesPieces[idCat] ? '<img class="cfg__cat-image" src="' + e(imagesPieces[idCat]) + '" alt="" width="260" height="208" decoding="async">' : '') + '</header>'
        + '<div class="cfg__barre">'
        + '<label class="cfg__recherche"><span class="visuellement-cache">Rechercher</span>' + A.icone('recherche', 18) + '<input type="search" placeholder="Rechercher un modèle" value="' + e(etat.recherche[idCat] || '') + '" data-recherche></label>'
        + facettes
        + '<label class="cfg__filtre"><span>Tri</span><select data-tri>' + Object.keys(TRIS).filter(function (t) { return t !== 'performance' || ['cpu', 'gpu', 'memoire', 'stockage', 'alimentation', 'refroidissement', 'ecran'].indexOf(idCat) !== -1; }).map(function (t) {
          return '<option value="' + t + '"' + (t === tri ? ' selected' : '') + '>' + TRIS[t] + '</option>';
        }).join('') + '</select></label>'
        + '</div>'
        + '<label class="cfg__bascule"><input type="checkbox" data-compatibles' + (etat.compatibles ? ' checked' : '') + '><span>Masquer ce qui ne va pas avec mes pièces' + (resultat.masques ? ' (' + resultat.masques + ')' : '') + '</span></label>';

      if (!visibles.length) {
        h += '<p class="cfg__vide">Rien ne correspond. ' + (resultat.masques && etat.compatibles ? 'Certains modèles sont masqués parce qu\'ils ne vont pas avec vos pièces : décochez la case ci-dessus pour les voir.' : 'Élargissez les filtres.') + '</p>';
      } else {
        h += '<ul class="cfg__produits">' + visibles.map(function (l) {
          var x = l.c, prixPiece = prixDe(idCat, x.id);
          var sp = A.moteur.specs(idCat, x).filter(Boolean);
          var entree = c.quantite && l.choisi ? etat.config[idCat].filter(function (v) { return v.id === x.id; })[0] : null;
          return '<li class="cfg__produit' + (l.choisi ? ' cfg__produit--choisi' : '') + (l.raison ? ' cfg__produit--exclu' : '') + '">'
            + '<div class="cfg__produit-corps">'
            + '<p class="cfg__produit-marque">' + e(idCat === 'systeme' ? '' : (x.marque || '')) + (x.puceInfos ? ' · ' + e(x.puceInfos.nom) : '') + '</p>'
            + '<h3 class="cfg__produit-nom">' + e(idCat === 'memoire' ? x.nom + ' ' + x.capacite + ' Go ' + x.ddr + '-' + x.frequence + ' CL' + x.cl : x.nom) + (x.couleur === 'blanc' && !/white|blanc|ice|snow|arctic|pearl/i.test(x.nom) ? ' <span class="cfg__teinte">blanc</span>' : '') + '</h3>'
            + '<p class="cfg__produit-specs">' + sp.map(e).join(' <i>·</i> ') + '</p>'
            + (x.note ? '<p class="cfg__produit-note">' + e(x.note) + '</p>' : '')
            + (l.raison ? '<p class="cfg__produit-raison">' + A.icone('attention', 16) + ' ' + e(l.raison) + '</p>' : '')
            + (l.conseil && !l.raison ? (l.conseil.charAt(0) === '!'
              ? '<p class="cfg__produit-raison">' + A.icone('attention', 16) + ' ' + e(l.conseil.slice(1)) + '</p>'
              : '<p class="cfg__produit-conseil">' + A.icone('check', 16) + ' ' + e(l.conseil) + '</p>') : '')
            + '</div>'
            + '<div class="cfg__produit-cote">'
            + gammeHtml(x.gamme)
            + (prixPiece ? '<p class="cfg__produit-prix">' + A.euros(prixPiece) + '</p>' : '')
            + (entree ? '<div class="cfg__quantite"><button type="button" data-quantite="-1" data-id="' + x.id + '" aria-label="Un de moins">' + A.icone('moins', 16) + '</button><span>' + entree.quantite + '</span><button type="button" data-quantite="1" data-id="' + x.id + '" aria-label="Un de plus">' + A.icone('plus', 16) + '</button></div>' : '')
            + (l.choisi
              ? '<button type="button" class="cfg__choisir cfg__choisir--retirer" data-retirer="' + x.id + '">Retirer</button>'
              : '<button type="button" class="cfg__choisir" data-choisir="' + x.id + '"' + (l.raison ? ' disabled' : '') + '>' + (c.multiple ? 'Ajouter' : 'Choisir') + '</button>')
            + '</div></li>';
        }).join('') + '</ul>';
        if (lignes.length > visibles.length) {
          h += '<p class="cfg__plus"><button type="button" class="bouton bouton--petit" data-plus>Afficher les ' + Math.min(PAR_PAGE, lignes.length - visibles.length) + ' suivants</button></p>';
        }
      }
      zones.catalogue.innerHTML = h;
    }

    /* ---------- affichage : bilan ---------- */
    function rendreBilan() {
      var a = analyse;
      var etats = {
        vide: ['neutre', 'Configuration vide', 'Commencez par le processeur, ou partez d\'une configuration conseillée.'],
        erreur: ['erreur', a.erreurs > 1 ? a.erreurs + ' incompatibilités' : 'Une incompatibilité', 'Certaines pièces ne peuvent pas être montées ensemble.'],
        incomplet: [a.alertes ? 'alerte' : 'neutre', 'Configuration incomplète', 'Il manque : ' + a.manquants.map(function (m) { return cat(m) ? cat(m).nom.toLowerCase() : m; }).join(', ') + '.'],
        alerte: ['alerte', a.alertes > 1 ? a.alertes + ' points à vérifier' : 'Un point à vérifier', 'Tout se monte, mais regardez les remarques ci-dessous.'],
        ok: ['ok', 'Tout est compatible', 'Les pièces vont ensemble. L\'atelier vérifie une dernière fois avant commande.']
      };
      var et = etats[a.etat];
      var h = '<div class="bilan__etat bilan__etat--' + et[0] + '"><p class="bilan__etat-titre">' + et[1] + '</p><p class="bilan__etat-texte">' + e(et[2]) + '</p></div>';

      /* consommation */
      if (a.consommation) {
        var alim = a.pieces.alimentation, echelle = Math.max(a.alimentationConseillee, alim ? alim.puissance : 0, a.consommation) * 1.08;
        h += '<section class="bilan__bloc"><h3>Consommation</h3>'
          + '<div class="bilan__chiffres"><p><span>En charge</span><strong>' + a.consommation + ' W</strong></p><p><span>Alimentation conseillée</span><strong>' + a.alimentationConseillee + ' W</strong></p></div>'
          + '<div class="bilan__jauge" role="img" aria-label="Consommation de ' + a.consommation + ' watts' + (alim ? ' pour une alimentation de ' + alim.puissance + ' watts' : '') + '">'
          + '<i class="bilan__jauge-conso" style="width:' + (a.consommation / echelle * 100).toFixed(1) + '%"></i>'
          + '<i class="bilan__jauge-repere" style="left:' + (a.alimentationConseillee / echelle * 100).toFixed(1) + '%"></i>'
          + (alim ? '<i class="bilan__jauge-alim" style="left:' + (alim.puissance / echelle * 100).toFixed(1) + '%"></i>' : '')
          + '</div>'
          + '<p class="bilan__legende">' + (alim ? 'Votre alimentation : ' + alim.puissance + ' W, soit ' + Math.round(a.consommation / alim.puissance * 100) + ' % de charge au maximum.' : 'Estimation au maximum, processeur et carte graphique à fond.') + '</p></section>';
      }

      /* niveau en jeu */
      if (a.jeu) {
        h += '<section class="bilan__bloc"><h3>Niveau en jeu</h3><ul class="bilan__jeu">' + a.jeu.map(function (j) {
          var cases = '';
          for (var i = 1; i <= 5; i++) { cases += '<i' + (i <= j.niveau ? ' class="plein"' : '') + '></i>'; }
          return '<li><span class="bilan__def">' + j.definition + '</span><span class="bilan__cases" aria-hidden="true">' + cases + '</span><span class="bilan__mot">' + j.mot + '</span>'
            + '<span class="bilan__detail">' + e(j.texte) + (j.note ? '. ' + e(j.note.charAt(0).toUpperCase() + j.note.slice(1)) : '') + '</span></li>';
        }).join('') + '</ul><p class="bilan__legende">Estimation pour des jeux récents exigeants, réglages élevés, sans DLSS ni FSR. Les jeux compétitifs tournent bien au-delà.</p></section>';
      }

      /* contrôles */
      var visibles = a.controles.filter(function (c) { return c.niveau !== 'ok'; });
      var passes = a.controles.filter(function (c) { return c.niveau === 'ok'; });
      if (a.controles.length) {
        h += '<section class="bilan__bloc"><h3>Contrôles</h3>';
        if (visibles.length) {
          h += '<ul class="bilan__controles">' + visibles.map(function (c) {
            return '<li class="bilan__controle bilan__controle--' + c.niveau + '"><p class="bilan__controle-titre"><span class="etat etat--' + (c.niveau === 'info' ? 'neutre' : c.niveau) + '">' + NIVEAUX[c.niveau] + '</span> ' + e(c.titre) + '</p>'
              + (c.texte ? '<p class="bilan__controle-texte">' + e(c.texte) + '</p>' : '')
              + (c.categories.length ? '<p class="bilan__controle-liens">' + c.categories.filter(cat).map(function (id) { return '<button type="button" data-categorie="' + id + '">' + e(cat(id).nom) + '</button>'; }).join('') + '</p>' : '') + '</li>';
          }).join('') + '</ul>';
        }
        if (passes.length) {
          h += '<details class="bilan__passes"><summary>' + passes.length + (passes.length > 1 ? ' contrôles passés' : ' contrôle passé') + '</summary><ul>' + passes.map(function (c) {
            return '<li>' + A.icone('check', 16) + '<span><strong>' + e(c.titre) + '</strong>' + (c.texte ? ' ' + e(c.texte) : '') + '</span></li>';
          }).join('') + '</ul></details>';
        }
        h += '</section>';
      }

      /* prix et envoi */
      var lignes = lignesDevis(), chiffrees = lignes.filter(function (l) { return l.prix; });
      var total = chiffrees.reduce(function (s, l) { return s + l.prix * l.quantite; }, 0);
      h += '<section class="bilan__bloc bilan__envoi">';
      if (lignes.length && chiffrees.length === lignes.length) {
        h += '<p class="bilan__total"><span>Total indicatif des pièces</span><strong>' + A.euros(total) + '</strong></p><p class="bilan__legende">Hors montage. Prix confirmé sur le devis.</p>';
      } else if (lignes.length) {
        h += '<p class="bilan__total"><span>Prix</span><strong>Sur devis</strong></p><p class="bilan__legende">Les prix des composants changent chaque semaine : on vous chiffre l\'ensemble au tarif du jour.</p>';
      }
      h += '<button class="bouton bouton--signal bouton--large" type="button" data-action="devis"' + (a.nbPieces < 1 || a.erreurs ? ' disabled' : '') + '>Demander un devis ' + A.icone('fleche', 18) + '</button>'
        + (a.erreurs ? '<p class="bilan__legende">Corrigez d\'abord ce qui est signalé en rouge.</p>' : '')
        + (A.mode !== 'apercu' && a.nbPieces ? '<button class="bilan__imprimer" type="button" data-action="imprimer">' + A.icone('imprimer', 16) + ' Imprimer la configuration</button>' : '')
        + '</section>';
      zones.bilan.innerHTML = h;

      var pastille = bloc.querySelector('[data-pastille-bilan]');
      if (pastille) { pastille.className = 'cfg__pastille cfg__pastille--' + et[0]; }
      var compte = bloc.querySelector('[data-compte-pieces]');
      if (compte) { compte.textContent = a.nbPieces ? '(' + a.nbPieces + ')' : ''; }
    }

    function lignesDevis() {
      var lignes = [];
      categories.forEach(function (c) {
        var v = etat.config[c.id];
        (Array.isArray(v) ? v : (v ? [v] : [])).forEach(function (x) {
          var id = typeof x === 'string' ? x : x.id, piece = moteur.piece(c.id, id);
          if (piece) { lignes.push({ cat: c.id, categorie: c.nom, id: id, nom: piece.libelle, quantite: typeof x === 'string' ? 1 : x.quantite, prix: prixDe(c.id, id) }); }
        });
      });
      return lignes;
    }

    function rendrePlan() {
      if (!A.plan) { return; }
      var p = analyse.pieces;
      A.plan.dessiner(zones.plan, { nom: etat.nom, pieces: {
        boitier: p.boitier, 'carte-mere': p['carte-mere'], cpu: p.cpu, refroidissement: p.refroidissement, memoire: p.memoire, gpu: p.gpu, alimentation: p.alimentation, stockage: p.stockage, ventilateur: p.ventilateur
      } }, { legende: true, titre: etat.nom || 'votre configuration' });
    }

    function rafraichir(remonter) {
      analyse = moteur.analyser(etat.config);
      if (!cat(etat.actif)) { etat.actif = categories[0].id; }
      rendreEmplacements();
      rendreCatalogue();
      rendreBilan();
      rendrePlan();
      memoriser();
      if (remonter && window.innerWidth > 1100) {
        var haut = zones.catalogue.getBoundingClientRect().top;
        if (haut < 0) { window.scrollTo({ top: window.scrollY + haut - 90, behavior: 'smooth' }); }
      }
    }

    /* ---------- configurations conseillées ---------- */
    function rendreConfigs() {
      zones.configs.innerHTML = '<ul class="cfg__configs">' + configs.map(function (c) {
        var p = moteur.resoudre(c.pieces);
        var cases = '';
        for (var i = 1; i <= 5; i++) { cases += '<i' + (i <= c.niveau ? ' class="plein"' : '') + '></i>'; }
        return '<li class="cfg__config"><div><p class="cfg__config-nom">' + e(c.nom) + '</p><p class="cfg__config-cible">' + e(c.cible) + '</p>'
          + '<p class="cfg__config-pieces">' + [p.cpu, p.gpu, p.memoire].filter(Boolean).map(function (x) { return e(x === p.memoire ? x.capacite + ' Go ' + x.ddr : (x.puceInfos ? x.puceInfos.nom : x.nom)); }).join(' <i>·</i> ') + '</p></div>'
          + '<div class="cfg__config-cote"><span class="cfg__gamme" aria-label="Gamme ' + c.niveau + ' sur 5">' + cases + '</span><button type="button" class="cfg__choisir" data-config="' + e(c.id) + '">Charger</button></div></li>';
      }).join('') + '</ul><p class="cfg__dialogue-texte">Charger une configuration remplace vos choix actuels. Vous pourrez ensuite changer chaque pièce.</p>';
    }
    function ouvrir(nom) {
      var d = bloc.querySelector('[data-dialogue="' + nom + '"]');
      if (!d) { return; }
      if (typeof d.showModal === 'function') { d.showModal(); } else { d.setAttribute('open', ''); }
    }
    function fermer(d) {
      if (typeof d.close === 'function') { d.close(); } else { d.removeAttribute('open'); }
    }

    /* ---------- événements ---------- */
    function vue(nom) {
      zones.grille.setAttribute('data-vue-active', nom);
      bloc.setAttribute('data-vue', nom);
      Array.prototype.forEach.call(bloc.querySelectorAll('.cfg__onglets [data-vue]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-vue') === nom ? 'true' : 'false'); });
    }
    function brancher() {
      var formulaire = bloc.querySelector('[data-formulaire-devis]');
      var debut = Date.now();
      bloc.addEventListener('click', function (ev) {
        var b = ev.target.closest('button');
        if (!b || !bloc.contains(b)) { return; }
        if (b.hasAttribute('data-categorie')) {
          etat.actif = b.getAttribute('data-categorie'); etat.limite = PAR_PAGE;
          vue('pieces'); bloc.classList.add('cfg--choix');
          rafraichir();
          if (window.innerWidth <= 1100) { zones.catalogue.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
          return;
        }
        if (b.hasAttribute('data-retour')) { bloc.classList.remove('cfg--choix'); zones.emplacements.scrollIntoView({ block: 'start' }); return; }
        if (b.hasAttribute('data-choisir')) { choisir(etat.actif, b.getAttribute('data-choisir')); return; }
        if (b.hasAttribute('data-retirer')) { retirer(etat.actif, b.getAttribute('data-retirer')); return; }
        if (b.hasAttribute('data-quantite')) { quantite(etat.actif, b.getAttribute('data-id'), +b.getAttribute('data-quantite')); return; }
        if (b.hasAttribute('data-plus')) { etat.limite += PAR_PAGE; rendreCatalogue(); return; }
        if (b.hasAttribute('data-vue')) { vue(b.getAttribute('data-vue')); if (b.getAttribute('data-vue') === 'plan') { bloc.querySelector('[data-zone-plan]').scrollIntoView({ block: 'start' }); } return; }
        if (b.hasAttribute('data-fermer')) { fermer(b.closest('dialog')); return; }
        if (b.hasAttribute('data-config')) {
          var c = configs.filter(function (x) { return x.id === b.getAttribute('data-config'); })[0];
          if (c) { etat.config = nettoyer(c.pieces); etat.nom = c.nom; etat.actif = categories[0].id; fermer(b.closest('dialog')); rafraichir(); }
          return;
        }
        var action = b.getAttribute('data-action');
        if (action === 'configs') { rendreConfigs(); ouvrir('configs'); }
        if (action === 'vider') {
          if (b.getAttribute('data-arme') !== '1') { b.setAttribute('data-arme', '1'); b.lastChild.textContent = ' Confirmer l\'effacement'; window.setTimeout(function () { b.removeAttribute('data-arme'); b.lastChild.textContent = ' Tout effacer'; }, 4000); return; }
          b.removeAttribute('data-arme'); b.lastChild.textContent = ' Tout effacer';
          etat.config = vide(); etat.nom = ''; etat.actif = categories[0].id; rafraichir();
        }
        if (action === 'imprimer') { try { window.print(); } catch (err) { /* indisponible */ } }
        if (action === 'partager') { partager(b); }
        if (action === 'devis') {
          var recap = bloc.querySelector('[data-recap-devis]');
          recap.innerHTML = '<ul>' + lignesDevis().map(function (l) { return '<li><span>' + e(l.categorie) + '</span><strong>' + e(l.nom) + (l.quantite > 1 ? ' × ' + l.quantite : '') + '</strong></li>'; }).join('') + '</ul>';
          A.afficherErreurs(formulaire, {});
          ouvrir('devis');
        }
      });
      bloc.addEventListener('change', function (ev) {
        var t = ev.target;
        if (t.hasAttribute('data-filtre')) { etat.filtres[etat.actif] = etat.filtres[etat.actif] || {}; etat.filtres[etat.actif][t.getAttribute('data-filtre')] = t.value; etat.limite = PAR_PAGE; rendreCatalogue(); }
        if (t.hasAttribute('data-tri')) { etat.tri[etat.actif] = t.value; rendreCatalogue(); }
        if (t.hasAttribute('data-compatibles')) { etat.compatibles = t.checked; rendreCatalogue(); }
      });
      var minuterie = null;
      bloc.addEventListener('input', function (ev) {
        if (!ev.target.hasAttribute('data-recherche')) { return; }
        etat.recherche[etat.actif] = ev.target.value;
        window.clearTimeout(minuterie);
        minuterie = window.setTimeout(function () {
          etat.limite = PAR_PAGE;
          rendreCatalogue();
          var champ = zones.catalogue.querySelector('[data-recherche]');
          if (champ) { champ.focus(); champ.setSelectionRange(champ.value.length, champ.value.length); }
        }, 220);
      });
      Array.prototype.forEach.call(bloc.querySelectorAll('dialog'), function (d) {
        d.addEventListener('click', function (ev) { if (ev.target === d) { fermer(d); } });
      });
      formulaire.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var valeurs = A.valeurs(formulaire), lignes = lignesDevis();
        var pieces = {};
        lignes.forEach(function (l) { (pieces[l.cat] = pieces[l.cat] || []).push({ id: l.id, quantite: l.quantite }); });
        var a = analyse;
        var bouton = formulaire.querySelector('[type="submit"]');
        bouton.disabled = true;
        A.api('devis', { corps: {
          nom: valeurs.nom, telephone: valeurs.telephone, email: valeurs.email, message: valeurs.message, accord: valeurs.accord, montage: valeurs.montage,
          site_web: valeurs.site_web, duree: Date.now() - debut, pieces: pieces, lignes: lignes,
          bilan: (etat.nom ? etat.nom + '. ' : '') + a.consommation + ' W en charge, alimentation conseillée ' + a.alimentationConseillee + ' W, ' + a.alertes + ' point(s) à vérifier.' + (valeurs.montage ? ' Montage demandé.' : ' Sans montage.')
        } }).then(function (rep) {
          bouton.disabled = false;
          if (!rep.ok) {
            var erreurs = rep.erreurs || { general: rep.erreur || 'Envoi impossible.' };
            A.afficherErreurs(formulaire, erreurs);
            return;
          }
          formulaire.innerHTML = '<div class="message message--ok" role="status" tabindex="-1">' + A.icone('check', 22) + '<div><strong>'
            + (rep.demo ? 'Démonstration : la demande est enregistrée dans ce navigateur, elle n\'a pas été envoyée.' : 'Configuration bien reçue.') + '</strong><br>'
            + (rep.demo ? 'Sur le site en ligne, elle arrive par e-mail et dans l\'espace privé, pièce par pièce.' : 'On la vérifie et on vous envoie le devis' + (rep.ref ? ' (référence ' + e(rep.ref) + ')' : '') + '.') + '</div></div>';
          formulaire.querySelector('.message').focus();
        });
      });
    }

    function partager(bouton) {
      var texte = bouton.querySelector('[data-texte-partager]');
      var contenu;
      if (A.mode === 'apercu') {
        contenu = lignesDevis().map(function (l) { return l.categorie + ' : ' + l.nom + (l.quantite > 1 ? ' x' + l.quantite : ''); }).join('\n');
      } else {
        contenu = window.location.origin + window.location.pathname + '?c=' + encoder(etat.config);
      }
      var fini = function (ok) {
        texte.textContent = ok ? 'Copié' : 'Copie impossible';
        window.setTimeout(function () { texte.textContent = A.mode === 'apercu' ? 'Copier la liste' : 'Copier le lien'; }, 2200);
      };
      try { navigator.clipboard.writeText(contenu).then(function () { fini(true); }, function () { fini(false); }); } catch (err) { fini(false); }
    }
    var textePartager = bloc.querySelector('[data-texte-partager]');
    if (textePartager && A.mode === 'apercu') { textePartager.textContent = 'Copier la liste'; }
  };
})();
