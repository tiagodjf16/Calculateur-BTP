/*
 * Version de démonstration (aperçu sans serveur) : rejoue dans le navigateur ce que fait l'API
 * du site, en gardant les données dans ce navigateur. Chargé uniquement par l'aperçu.
 * La logique des créneaux reprend celle de inc/agenda.php : toute modification se reporte des deux côtés.
 */
(function () {
  'use strict';

  var A = window.Atelier;
  if (!A || A.mode !== 'apercu') { return; }

  var CLE = 'atelier-demonstration-v1';
  var memoire = null;
  function lire() {
    if (memoire) { return memoire; }
    try { memoire = JSON.parse(window.localStorage.getItem(CLE) || 'null'); } catch (e) { memoire = null; }
    if (!memoire || typeof memoire !== 'object') { memoire = {}; }
    memoire.reservations = memoire.reservations || [];
    memoire.demandes = memoire.demandes || [];
    memoire.prix = memoire.prix || {};
    return memoire;
  }
  function ecrire() {
    try { window.localStorage.setItem(CLE, JSON.stringify(memoire)); } catch (e) { /* stockage indisponible : on garde en mémoire */ }
  }
  A.demoDonnees = { lire: lire, ecrire: ecrire };

  var ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function identifiant(n) {
    var s = '';
    for (var i = 0; i < n; i++) { s += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length)); }
    return s;
  }

  /* ---------- réglages ---------- */
  function reglages() {
    var d = lire();
    var base = A.reglagesComplets || { entreprise: { nom: A.reglages.nom, ville: A.reglages.ville, codePostal: A.reglages.codePostal }, horaires: A.reglages.horaires, reservation: A.reglages.reservation };
    return d.reglages || base;
  }
  A.demoReglages = reglages;

  /* ---------- agenda (copie de inc/agenda.php) ---------- */
  var CLES_JOURS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
  function minutes(h) { return +h.slice(0, 2) * 60 + +h.slice(3); }
  function heure(m) { return A.deux(Math.floor(m / 60)) + ':' + A.deux(m % 60); }
  function paques(annee) {
    var a = annee % 19, b = Math.floor(annee / 100), c = annee % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
      l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return new Date(annee, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1, 12);
  }
  var cacheFeries = {};
  function feries(annee) {
    if (cacheFeries[annee]) { return cacheFeries[annee]; }
    var p = paques(annee), plus = function (n) { return A.iso(new Date(p.getTime() + n * 86400000)); }, f = {};
    f[annee + '-01-01'] = 'Jour de l\'an'; f[plus(1)] = 'Lundi de Pâques'; f[annee + '-05-01'] = 'Fête du Travail'; f[annee + '-05-08'] = 'Victoire 1945';
    f[plus(39)] = 'Ascension'; f[plus(50)] = 'Lundi de Pentecôte'; f[annee + '-07-14'] = 'Fête nationale'; f[annee + '-08-15'] = 'Assomption';
    f[annee + '-11-01'] = 'Toussaint'; f[annee + '-11-11'] = 'Armistice'; f[annee + '-12-25'] = 'Noël';
    cacheFeries[annee] = f;
    return f;
  }
  function motifFermeture(iso, r) {
    if (r.reservation.fermeJoursFeries) {
      var f = feries(+iso.slice(0, 4));
      if (f[iso]) { return f[iso]; }
    }
    var fermetures = r.reservation.fermetures || [];
    for (var i = 0; i < fermetures.length; i++) {
      if (iso >= fermetures[i].du && iso <= fermetures[i].au) { return fermetures[i].motif || 'Atelier fermé'; }
    }
    if (!(r.horaires[CLES_JOURS[A.date(iso).getDay()]] || []).length) { return 'Fermé'; }
    return null;
  }
  function creneauxTheoriques(iso, r) {
    var duree = Math.max(10, +r.reservation.dureeCreneau || 30), sortie = [];
    (r.horaires[CLES_JOURS[A.date(iso).getDay()]] || []).forEach(function (plage) {
      for (var t = minutes(plage[0]); t + duree <= minutes(plage[1]); t += duree) { sortie.push(heure(t)); }
    });
    return sortie;
  }
  function occupation() {
    var prises = {};
    lire().reservations.forEach(function (res) {
      if (['nouvelle', 'confirmee', 'terminee', 'blocage'].indexOf(res.statut) !== -1) {
        var cle = res.date + ' ' + res.heure;
        prises[cle] = (prises[cle] || 0) + (res.statut === 'blocage' ? 99 : 1);
      }
    });
    return prises;
  }
  function disponibilites(du, au) {
    var r = reglages(), prises = occupation(), places = Math.max(1, +r.reservation.placesParCreneau || 1);
    var ici = A.maintenantAtelier();
    var maintenant = A.date(ici.date).getTime() - 12 * 3600000 + minutes(ici.heure) * 60000;
    var premier = maintenant + (+r.reservation.delaiMiniHeures || 0) * 3600000;
    var dernierJour = A.iso(new Date(A.date(ici.date).getTime() + (+r.reservation.horizonJours || 42) * 86400000));
    var jours = {};
    for (var t = A.date(du).getTime(), fin = A.date(au).getTime(); t <= fin; t += 86400000) {
      var iso = A.iso(new Date(t));
      if (iso < ici.date) { jours[iso] = { ferme: 'Passé', creneaux: [] }; continue; }
      if (iso > dernierJour) { jours[iso] = { ferme: 'Agenda pas encore ouvert', creneaux: [] }; continue; }
      var motif = motifFermeture(iso, r);
      if (motif !== null) { jours[iso] = { ferme: motif, creneaux: [] }; continue; }
      jours[iso] = { ferme: null, creneaux: creneauxTheoriques(iso, r).map(function (h) {
        var instant = A.date(iso).getTime() - 12 * 3600000 + minutes(h) * 60000;
        return { h: h, libre: instant >= premier && (prises[iso + ' ' + h] || 0) < places };
      }) };
    }
    return jours;
  }
  function prochain() {
    var ici = A.maintenantAtelier().date, r = reglages();
    var jours = disponibilites(ici, A.iso(new Date(A.date(ici).getTime() + (+r.reservation.horizonJours || 42) * 86400000)));
    var isos = Object.keys(jours).sort();
    for (var i = 0; i < isos.length; i++) {
      for (var j = 0; j < jours[isos[i]].creneaux.length; j++) {
        if (jours[isos[i]].creneaux[j].libre) { return { date: isos[i], heure: jours[isos[i]].creneaux[j].h }; }
      }
    }
    return null;
  }
  A.demoAgenda = { disponibilites: disponibilites, prochain: prochain };

  var PRESTATIONS = { depannage: 'Panne ou dépannage', lenteur: 'PC lent', nettoyage: 'Nettoyage et pâte thermique', upgrade: 'Upgrade', montage: 'Montage d\'un PC', installation: 'Installation et réglages', autre: 'Autre demande' };
  var APPAREILS = { fixe: 'PC fixe', portable: 'PC portable', autre: 'Autre appareil' };
  A.demoListes = { prestations: PRESTATIONS, appareils: APPAREILS };

  function publique(res) {
    var e = reglages().entreprise || {};
    return { ref: res.ref, cle: res.cle, date: res.date, heure: res.heure, prestation: res.prestation, prestationNom: PRESTATIONS[res.prestation] || res.prestation,
      appareil: APPAREILS[res.appareil] || res.appareil, modele: res.modele, nom: res.nom, email: res.email, statut: res.statut,
      lieu: (e.ville || A.reglages.ville) + ' (' + (e.codePostal || A.reglages.codePostal) + ')', lieuDetail: e.adresse ? e.adresse : 'Adresse exacte donnée à la confirmation' };
  }

  /* ---------- actions publiques ---------- */
  var actions = {
    creneaux: function (p) { return { ok: true, jours: disponibilites(p.du, p.au), aujourdhui: A.maintenantAtelier().date }; },
    prochain: function () { return { ok: true, creneau: prochain() }; },
    reserver: function (p, c) {
      var erreurs = {};
      if (!PRESTATIONS[c.prestation]) { erreurs.prestation = 'Choisissez le type de demande.'; }
      if (!APPAREILS[c.appareil]) { erreurs.appareil = 'Indiquez le type d\'appareil.'; }
      if ((c.description || '').length < 10) { erreurs.description = 'Décrivez le problème en quelques mots (10 caractères au moins).'; }
      if ((c.nom || '').length < 2) { erreurs.nom = 'Indiquez votre nom.'; }
      if ((c.telephone || '').replace(/\D/g, '').length < 9) { erreurs.telephone = 'Indiquez un numéro de téléphone valide.'; }
      if (c.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) { erreurs.email = 'Cette adresse e-mail semble incomplète.'; }
      if (!c.accord) { erreurs.accord = 'Merci de cocher la case pour que l\'on puisse vous recontacter.'; }
      if (Object.keys(erreurs).length) { return { ok: false, erreur: 'Certains champs sont à corriger.', erreurs: erreurs }; }
      var jour = disponibilites(c.date, c.date)[c.date];
      var libre = jour && jour.creneaux.some(function (x) { return x.h === c.heure && x.libre; });
      if (!libre) { return { ok: false, erreurs: { creneau: 'Ce créneau vient d\'être pris ou n\'est plus disponible. Choisissez-en un autre.' } }; }
      var res = { ref: identifiant(3) + '-' + identifiant(3), cle: identifiant(12), statut: 'nouvelle', creeLe: new Date().toISOString(), note: '',
        prestation: c.prestation, appareil: c.appareil, modele: c.modele || '', description: c.description, date: c.date, heure: c.heure, nom: c.nom, telephone: c.telephone, email: c.email || '' };
      lire().reservations.push(res);
      ecrire();
      return { ok: true, reservation: publique(res), courriel: false };
    },
    reservation: function (p) {
      var res = lire().reservations.filter(function (r) { return r.ref === p.ref && r.cle === p.cle; })[0];
      return res ? { ok: true, reservation: publique(res) } : { ok: false, erreur: 'Réservation introuvable.' };
    },
    annuler: function (p, c) {
      var res = lire().reservations.filter(function (r) { return r.ref === c.ref && r.cle === c.cle; })[0];
      if (!res) { return { ok: false, erreur: 'Réservation introuvable.' }; }
      res.statut = 'annulee';
      ecrire();
      return { ok: true, reservation: publique(res) };
    },
    message: function (p, c) { return demande(c, c.type === 'site' ? 'site' : 'contact'); },
    devis: function (p, c) { return demande(c, 'devis'); },
    prix: function () { return { ok: true, composants: lire().prix }; }
  };

  function demande(c, type) {
    var erreurs = {};
    if ((c.nom || '').length < 2) { erreurs.nom = 'Indiquez votre nom.'; }
    if (c.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) { erreurs.email = 'Cette adresse e-mail semble incomplète.'; }
    if (!c.email && (c.telephone || '').replace(/\D/g, '').length < 9) { erreurs.email = 'Laissez une adresse e-mail ou un numéro de téléphone pour qu\'on puisse vous répondre.'; }
    if (!c.accord) { erreurs.accord = 'Merci de cocher la case pour que l\'on puisse vous recontacter.'; }
    if (type !== 'devis' && (c.message || '').length < 10) { erreurs.message = 'Écrivez-nous quelques mots (10 caractères au moins).'; }
    if (type === 'devis' && !(c.lignes || []).length) { erreurs.pieces = 'Votre configuration est vide.'; }
    if (Object.keys(erreurs).length) { return { ok: false, erreur: 'Certains champs sont à corriger.', erreurs: erreurs }; }
    var d = { ref: 'D-' + identifiant(5), type: type, statut: 'nouvelle', creeLe: new Date().toISOString(), nom: c.nom, telephone: c.telephone || '', email: c.email || '', message: c.message || '',
      lignes: c.lignes || [], bilan: c.bilan || '', activite: c.activite || '', siteActuel: c.siteActuel || '' };
    lire().demandes.unshift(d);
    ecrire();
    return { ok: true, ref: d.ref, courriel: false };
  }

  /* ---------- espace privé de démonstration (sans mot de passe) ---------- */
  function manques(r) {
    var en = r.entreprise || {}, liste = [];
    if (!en.telephone) { liste.push({ cle: 'telephone', texte: 'Votre numéro de téléphone' }); }
    if (!en.email) { liste.push({ cle: 'email', texte: 'Votre adresse e-mail de contact' }); }
    if (!en.adresse) { liste.push({ cle: 'adresse', texte: 'L\'adresse de l\'atelier (envoyée au client à la confirmation)' }); }
    if (!en.siret || !en.responsable) { liste.push({ cle: 'legal', texte: 'Nom du responsable, statut et SIRET pour les mentions légales' }); }
    if (!(r.hebergeur || {}).nom) { liste.push({ cle: 'hebergeur', texte: 'Le nom et l\'adresse de votre hébergeur (mentions légales)' }); }
    return liste;
  }
  function tarifsDemo() { return lire().tarifs || (A.demoInit ? A.demoInit.tarifsDefaut : []); }
  A.demoTarifs = function () { return lire().tarifs || null; };
  function trouver(ref) { return lire().reservations.filter(function (r) { return r.ref === ref; })[0]; }
  actions['admin-etat'] = function () { return { ok: true, installe: true, connecte: true, jeton: 'demonstration', ecriture: true }; };
  actions['admin-donnees'] = function () {
    var d = lire(), r = reglages();
    var liste = d.reservations.slice().sort(function (a, b) { return (a.date + a.heure).localeCompare(b.date + b.heure); });
    return { ok: true, reservations: liste, demandes: d.demandes, reglages: r, tarifs: tarifsDemo(), prix: d.prix, manques: manques(r), prestations: Object.keys(PRESTATIONS).reduce(function (o, k) { o[k] = { nom: PRESTATIONS[k] }; return o; }, {}),
      appareils: APPAREILS, aujourdhui: A.maintenantAtelier().date, expediteur: 'ne-pas-repondre@votre-domaine.fr', courrielPossible: false };
  };
  actions['admin-reservation'] = function (p, c) {
    var d = lire(), res = trouver(c.ref);
    if (!res) { return { ok: false, erreur: 'Réservation introuvable.' }; }
    if (c.geste === 'supprimer') { d.reservations = d.reservations.filter(function (r) { return r.ref !== c.ref; }); ecrire(); return { ok: true }; }
    var statuts = { confirmer: 'confirmee', terminer: 'terminee', annuler: 'annulee', rouvrir: 'nouvelle' };
    if (statuts[c.geste]) { res.statut = statuts[c.geste]; }
    if (c.geste === 'noter') { res.note = c.note || ''; }
    if (c.geste === 'deplacer') { if (!c.date || !c.heure) { return { ok: false, erreur: 'Date ou heure invalide.' }; } res.date = c.date; res.heure = c.heure; }
    ecrire();
    return { ok: true, reservation: res, prevenu: false };
  };
  actions['admin-bloquer'] = function (p, c) {
    if (!c.date || !c.heure) { return { ok: false, erreur: 'Date ou heure invalide.' }; }
    lire().reservations.push({ ref: 'B-' + identifiant(6), statut: 'blocage', date: c.date, heure: c.heure });
    ecrire();
    return { ok: true };
  };
  actions['admin-demande'] = function (p, c) {
    var d = lire();
    if (c.geste === 'supprimer') { d.demandes = d.demandes.filter(function (x) { return x.ref !== c.ref; }); }
    else { d.demandes.forEach(function (x) { if (x.ref === c.ref) { x.statut = c.statut === 'nouvelle' ? 'nouvelle' : 'traitee'; } }); }
    ecrire();
    return { ok: true };
  };
  actions['admin-tarifs'] = function (p, c) {
    var d = lire();
    if (c.defaut) { delete d.tarifs; ecrire(); return { ok: true, tarifs: tarifsDemo() }; }
    d.tarifs = (c.tarifs || []).map(function (g) {
      return { id: g.id, titre: g.titre, lignes: (g.lignes || []).filter(function (l) { return l.nom; }).map(function (l) {
        return { id: l.id || 'l' + identifiant(6).toLowerCase(), nom: l.nom, detail: l.detail || '', mode: l.mode || 'fixe', prix: l.prix === null || l.prix === '' || isNaN(l.prix) ? null : +l.prix };
      }) };
    });
    ecrire();
    return { ok: true, tarifs: d.tarifs };
  };
  actions['admin-prix'] = function (p, c) {
    var d = lire(), propre = {};
    Object.keys(c.prix || {}).forEach(function (k) { var v = c.prix[k]; if ((v.prix && v.prix > 0) || v.masque) { propre[k] = { prix: v.prix > 0 ? +v.prix : null, masque: !!v.masque }; } });
    d.prix = propre;
    ecrire();
    return { ok: true, prix: propre };
  };
  actions['admin-reglages'] = function (p, c) { lire().reglages = c.reglages; ecrire(); return { ok: true, reglages: c.reglages }; };
  actions['admin-essai-courriel'] = function () { return { ok: false, erreur: 'La démonstration n\'envoie aucun e-mail. Sur le site en ligne, ce bouton vérifie que les messages partent bien.' }; };
  actions['admin-deconnexion'] = function () { return { ok: true }; };

  /* Dans l'aperçu, les pages sont figées : on y reporte les prix saisis dans l'espace privé de démonstration. */
  function prixLisible(l) {
    if (!l || l.mode === 'devis' || l.prix === null || l.prix === undefined) { return 'Sur devis'; }
    var m = A.euros(l.prix);
    return l.mode === 'des' ? 'dès ' + m : (l.mode === 'heure' ? m + ' / h' : m);
  }
  A.demoAppliquerTarifs = function (racine) {
    var t = lire().tarifs;
    if (!t) { return; }
    var parId = {}, planchers = {};
    t.forEach(function (g) {
      g.lignes.forEach(function (l) {
        parId[l.id] = l;
        if (l.prix !== null && l.mode !== 'devis' && (planchers[g.id] === undefined || l.prix < planchers[g.id])) { planchers[g.id] = l.prix; }
      });
    });
    Array.prototype.forEach.call(racine.querySelectorAll('[data-tarif]'), function (cellule) {
      var l = parId[cellule.getAttribute('data-tarif')];
      if (!l) { return; }
      var texte = prixLisible(l);
      cellule.textContent = texte;
      cellule.classList.toggle('sur-devis', texte === 'Sur devis');
    });
    Array.prototype.forEach.call(racine.querySelectorAll('[data-plancher]'), function (zone) {
      var p = planchers[zone.getAttribute('data-plancher')];
      zone.textContent = p !== undefined ? 'dès ' + A.euros(p) : 'Sur devis';
    });
  };

  A.demoActions = actions;
  A.demo = function (action, params, corps) {
    return new Promise(function (resoudre) {
      var fonction = actions[action];
      var reponse = fonction ? fonction(params || {}, corps || {}) : { ok: false, erreur: 'Action indisponible dans la démonstration.' };
      reponse.demo = true;
      window.setTimeout(function () { resoudre(reponse); }, 180);
    });
  };
})();
