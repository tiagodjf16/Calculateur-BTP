/*
 * Script commun à toutes les pages : menu, onglets des symptômes, appels à l'API,
 * mise en forme des dates et des prix.
 */
(function () {
  'use strict';

  var A = window.Atelier = window.Atelier || {};
  A.pages = A.pages || {};
  var corps = document.body;
  A.mode = corps.getAttribute('data-mode') || 'site';
  A.base = corps.getAttribute('data-base') || '';

  /* ---------- lecture des blocs de données posés dans la page ---------- */
  A.lire = function (id, racine) {
    var noeud = (racine || document).querySelector('#' + id);
    if (!noeud) { return null; }
    try { return JSON.parse(noeud.textContent); } catch (e) { return null; }
  };
  A.reglages = A.lire('reglages-site') || {};
  var TRACES = A.lire('icones') || {};

  A.icone = function (nom, taille) {
    taille = taille || 20;
    return '<svg class="icone" width="' + taille + '" height="' + taille + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true" focusable="false">' + (TRACES[nom] || TRACES.info || '') + '</svg>';
  };

  /* ---------- texte ---------- */
  A.echapper = function (texte) {
    return String(texte == null ? '' : texte).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  A.JOURS = JOURS;
  A.MOIS = MOIS;
  function deux(n) { return (n < 10 ? '0' : '') + n; }
  A.deux = deux;
  /* Les dates circulent sous la forme « 2026-12-02 », sans fuseau : c'est l'heure de l'atelier. */
  A.date = function (iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0); };
  A.iso = function (d) { return d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate()); };
  A.dateLongue = function (iso, avecAnnee) {
    var d = A.date(iso);
    return JOURS[d.getDay()] + ' ' + (d.getDate() === 1 ? '1er' : d.getDate()) + ' ' + MOIS[d.getMonth()] + (avecAnnee ? ' ' + d.getFullYear() : '');
  };
  A.heureLisible = function (h) {
    var p = h.split(':');
    return (+p[0]) + ' h' + (p[1] === '00' ? '' : ' ' + p[1]);
  };
  A.euros = function (montant) {
    var entier = Math.abs(montant - Math.round(montant)) < 0.005;
    return Number(montant).toLocaleString('fr-FR', { minimumFractionDigits: entier ? 0 : 2, maximumFractionDigits: entier ? 0 : 2 }) + ' €';
  };
  /* Heure qu'il est à l'atelier, quel que soit le fuseau du visiteur. */
  A.maintenantAtelier = function () {
    try {
      var parts = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
      var v = {};
      parts.forEach(function (p) { v[p.type] = p.value; });
      return { date: v.year + '-' + v.month + '-' + v.day, heure: v.hour + ':' + v.minute };
    } catch (e) {
      var d = new Date();
      return { date: A.iso(d), heure: deux(d.getHours()) + ':' + deux(d.getMinutes()) };
    }
  };

  /* ---------- appels au serveur ---------- */
  A.jeton = null;
  A.api = function (action, options) {
    options = options || {};
    if (A.mode === 'apercu' && A.demo) {
      return A.demo(action, options.params || {}, options.corps || null);
    }
    var url = A.base + 'api/?action=' + encodeURIComponent(action);
    Object.keys(options.params || {}).forEach(function (cle) {
      url += '&' + encodeURIComponent(cle) + '=' + encodeURIComponent(options.params[cle]);
    });
    var init = { method: options.corps ? 'POST' : 'GET', headers: { Accept: 'application/json' }, credentials: 'same-origin' };
    if (options.corps) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.corps);
    }
    if (A.jeton) { init.headers['X-Jeton'] = A.jeton; }
    return fetch(url, init)
      .then(function (reponse) {
        return reponse.json().catch(function () { return { ok: false, erreur: 'Le serveur a répondu de travers. Réessayez dans un instant.' }; });
      })
      .catch(function () { return { ok: false, erreur: 'Connexion impossible. Vérifiez votre réseau, puis réessayez.' }; });
  };

  /* Paramètres de la page (?prestation=nettoyage), fournis par le routeur dans la version de démonstration. */
  A.parametresForces = null;
  A.parametres = function () {
    if (A.parametresForces) { return A.parametresForces; }
    var sortie = {};
    try {
      new URLSearchParams(window.location.search).forEach(function (valeur, cle) { sortie[cle] = valeur; });
    } catch (e) { /* navigateur très ancien */ }
    return sortie;
  };

  /* Adresse d'une page du site depuis un script. */
  A.adresse = function (chemin, params) {
    if (A.mode === 'apercu') { return '#' + (chemin ? chemin.replace(/\/$/, '') : 'accueil'); }
    var url = A.base + chemin;
    var q = Object.keys(params || {}).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    return (url || './') + (q ? '?' + q : '');
  };

  /* ---------- menu mobile ---------- */
  function menu() {
    var bouton = document.querySelector('[data-menu-bouton]');
    var panneau = document.querySelector('[data-menu]');
    var entete = document.querySelector('[data-entete]');
    if (!bouton || !panneau) { return; }
    function fermer() {
      panneau.hidden = true;
      bouton.setAttribute('aria-expanded', 'false');
      corps.classList.remove('menu-ouvert');
    }
    A.fermerMenu = fermer;
    bouton.addEventListener('click', function () {
      if (!panneau.hidden) { fermer(); return; }
      panneau.style.setProperty('--entete-reelle', Math.round(entete.getBoundingClientRect().bottom) + 'px');
      panneau.hidden = false;
      bouton.setAttribute('aria-expanded', 'true');
      corps.classList.add('menu-ouvert');
    });
    panneau.addEventListener('click', function (ev) { if (ev.target.closest('a')) { fermer(); } });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !panneau.hidden) { fermer(); bouton.focus(); } });
    window.addEventListener('resize', function () { if (window.innerWidth > 1080 && !panneau.hidden) { fermer(); } });
  }

  /* ---------- onglets des symptômes ---------- */
  function symptomes(racine) {
    var bloc = racine.querySelector('[data-symptomes]');
    if (!bloc) { return; }
    var onglets = Array.prototype.slice.call(bloc.querySelectorAll('[role="tab"]'));
    var fiches = Array.prototype.slice.call(bloc.querySelectorAll('[role="tabpanel"]'));
    function choisir(index, focus) {
      onglets.forEach(function (o, i) {
        o.setAttribute('aria-selected', i === index ? 'true' : 'false');
        o.tabIndex = i === index ? 0 : -1;
        fiches[i].hidden = i !== index;
      });
      if (focus) { onglets[index].focus(); }
      if (onglets[index].scrollIntoView && window.innerWidth <= 900) {
        var liste = onglets[index].closest('ul');
        liste.scrollTo({ left: onglets[index].parentNode.offsetLeft - 16, behavior: 'smooth' });
      }
    }
    onglets.forEach(function (onglet, i) {
      onglet.addEventListener('click', function () { choisir(i, false); });
      onglet.addEventListener('keydown', function (ev) {
        var sens = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.key];
        if (sens) { ev.preventDefault(); choisir((i + sens + onglets.length) % onglets.length, true); }
        if (ev.key === 'Home') { ev.preventDefault(); choisir(0, true); }
        if (ev.key === 'End') { ev.preventDefault(); choisir(onglets.length - 1, true); }
      });
    });
    choisir(0, false);
  }

  /* ---------- prochain créneau (rafraîchi dans la version de démonstration) ---------- */
  function prochainCreneau(racine) {
    var bloc = racine.querySelector('[data-prochain-creneau]');
    if (!bloc || A.mode !== 'apercu') { return; }
    A.api('prochain').then(function (rep) {
      var texte = bloc.querySelector('[data-prochain-texte]');
      if (!texte) { return; }
      texte.textContent = rep && rep.ok && rep.creneau ? A.dateLongue(rep.creneau.date) + ', ' + A.heureLisible(rep.creneau.heure) : 'Agenda complet';
    });
  }

  /* ---------- agenda de la page d'accueil : les sept prochains jours, créneau par créneau ---------- */
  function tableauDepots(racine) {
    var bloc = racine.querySelector('[data-tableau-depots]');
    if (!bloc) { return; }
    var zone = bloc.querySelector('[data-jours]');
    var depart = A.maintenantAtelier().date;
    var fin = A.iso(new Date(A.date(depart).getTime() + 6 * 86400000));
    A.api('creneaux', { params: { du: depart, au: fin } }).then(function (rep) {
      if (!rep.ok) { return; }
      var auj = rep.aujourdhui || depart;
      var isos = Object.keys(rep.jours).sort().filter(function (iso) { return iso >= auj; });
      var mini = 1440, maxi = 0, pas = (A.reglages.reservation && A.reglages.reservation.dureeCreneau) || 30;
      isos.forEach(function (iso) {
        rep.jours[iso].creneaux.forEach(function (c) {
          var m = +c.h.slice(0, 2) * 60 + +c.h.slice(3);
          mini = Math.min(mini, m); maxi = Math.max(maxi, m);
        });
      });
      if (maxi < mini) { zone.innerHTML = '<p class="tableau__attente">Aucun créneau ouvert cette semaine.</p>'; return; }
      var rangs = Math.round((maxi - mini) / pas) + 1;
      var heures = '';
      for (var hh = Math.ceil(mini / 60); hh * 60 <= maxi; hh++) {
        if ((hh * 60 - mini) % pas === 0) { heures += '<span style="grid-row:' + ((hh * 60 - mini) / pas + 1) + '">' + hh + ' h</span>'; }
      }
      var h = '<div class="tableau__marge" aria-hidden="true"><div class="tableau__heures" style="grid-template-rows:repeat(' + rangs + ',1fr)">' + heures + '</div><span class="tableau__pied">&nbsp;</span></div>';
      isos.forEach(function (iso) {
        var jour = rep.jours[iso], d = A.date(iso);
        var libres = jour.creneaux.filter(function (c) { return c.libre; }).length;
        var cases = jour.creneaux.map(function (c) {
          var m = +c.h.slice(0, 2) * 60 + +c.h.slice(3);
          return '<i class="tableau__case' + (c.libre ? ' tableau__case--libre' : '') + '" style="grid-row:' + (Math.round((m - mini) / pas) + 1) + '"></i>';
        }).join('');
        var pied = jour.ferme && !jour.creneaux.length ? 'fermé' : (libres ? String(libres) : (iso === auj ? 'trop tard' : 'complet'));
        var dit = jour.ferme && !jour.creneaux.length ? 'fermé' : (libres ? libres + (libres > 1 ? ' créneaux libres' : ' créneau libre') : (iso === auj ? 'trop tard pour aujourd\'hui' : 'complet'));
        var contenu = '<span class="tableau__nom">' + JOURS[d.getDay()].slice(0, 3) + '</span><span class="tableau__numero">' + d.getDate() + '</span>'
          + '<span class="tableau__colonne" style="grid-template-rows:repeat(' + rangs + ',1fr)">' + cases + '</span><span class="tableau__pied' + (libres ? ' tableau__pied--libre' : '') + '">' + pied + '</span>';
        var libelle = A.dateLongue(iso) + ' : ' + dit;
        if (libres) {
          var lienJour = A.mode === 'apercu' ? 'href="#reservation" data-params=\'' + JSON.stringify({ jour: iso }) + '\'' : 'href="' + A.adresse('reservation/', { jour: iso }) + '"';
          h += '<a class="tableau__jour" ' + lienJour + ' aria-label="' + A.echapper(libelle) + '">' + contenu + '</a>';
        } else {
          h += '<div class="tableau__jour tableau__jour--ferme" aria-label="' + A.echapper(libelle) + '">' + contenu + '</div>';
        }
      });
      zone.innerHTML = h;
    });
  }

  /* ---------- plan de montage de démonstration (accueil, PC sur mesure) ---------- */
  function plansDemo(racine) {
    if (!A.plan) { return; }
    Array.prototype.forEach.call(racine.querySelectorAll('[data-plan-demo]'), function (figure) {
      var bloc = figure.querySelector('script[type="application/json"]');
      if (!bloc) { return; }
      var config;
      try { config = JSON.parse(bloc.textContent); } catch (e) { return; }
      var cadre = figure.querySelector('.plan') || document.createElement('div');
      cadre.className = 'plan';
      figure.appendChild(cadre);
      A.plan.dessiner(cadre, config, { titre: config.nom, legende: true });
    });
  }

  /* ---------- filtre des configurations conseillées ---------- */
  function filtresConfigs(racine) {
    var barre = racine.querySelector('[data-filtres-configs]');
    var liste = racine.querySelector('[data-configs]');
    if (!barre || !liste) { return; }
    barre.addEventListener('click', function (ev) {
      var bouton = ev.target.closest('button');
      if (!bouton) { return; }
      var voulue = bouton.getAttribute('data-definition');
      Array.prototype.forEach.call(barre.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b === bouton ? 'true' : 'false'); });
      Array.prototype.forEach.call(liste.children, function (carte) { carte.hidden = voulue !== '' && carte.getAttribute('data-definition') !== voulue; });
    });
  }

  /* ---------- formulaires de message (contact, projet de site) ---------- */
  A.afficherErreurs = function (formulaire, erreurs) {
    Array.prototype.forEach.call(formulaire.querySelectorAll('[data-erreur]'), function (zone) {
      var texte = erreurs && erreurs[zone.getAttribute('data-erreur')];
      zone.hidden = !texte;
      zone.textContent = texte || '';
      var champ = zone.closest('.champ');
      if (champ) { champ.classList.toggle('champ--erreur', !!texte); }
    });
    var premiere = formulaire.querySelector('[data-erreur]:not([hidden])');
    if (premiere) { premiere.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  };
  A.valeurs = function (formulaire) {
    var sortie = {};
    Array.prototype.forEach.call(formulaire.elements, function (el) {
      if (!el.name) { return; }
      if (el.type === 'checkbox') { sortie[el.name] = el.checked; }
      else if (el.type === 'radio') { if (el.checked) { sortie[el.name] = el.value; } }
      else { sortie[el.name] = el.value.trim(); }
    });
    return sortie;
  };
  function formulaires(racine) {
    Array.prototype.forEach.call(racine.querySelectorAll('[data-formulaire="message"]'), function (formulaire) {
      var debut = Date.now();
      formulaire.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var bouton = formulaire.querySelector('[type="submit"]');
        var corpsEnvoi = A.valeurs(formulaire);
        corpsEnvoi.type = formulaire.getAttribute('data-type');
        corpsEnvoi.duree = Date.now() - debut;
        bouton.disabled = true;
        A.api('message', { corps: corpsEnvoi }).then(function (rep) {
          bouton.disabled = false;
          if (!rep.ok) {
            var erreurs = rep.erreurs || {};
            if (!rep.erreurs) { erreurs.general = rep.erreur || 'Envoi impossible.'; }
            A.afficherErreurs(formulaire, erreurs);
            return;
          }
          formulaire.innerHTML = '<div class="message message--ok" role="status" tabindex="-1">' + A.icone('check', 22) + '<div><strong>'
            + (rep.demo ? 'Démonstration : le message est enregistré dans ce navigateur, il n\'a pas été envoyé.' : 'Message bien reçu.') + '</strong><br>'
            + (rep.demo ? 'Sur le site en ligne, il arrive dans votre boîte e-mail et dans l\'espace privé.' : 'On vous répond au plus vite' + (rep.ref ? ' (référence ' + A.echapper(rep.ref) + ')' : '') + '.') + '</div></div>';
          formulaire.querySelector('.message').focus();
        });
      });
    });
  }

  /* ---------- démarrage ---------- */
  A.initialiser = function (racine) {
    if (!racine) { return; }
    if (A.demoAppliquerTarifs) { A.demoAppliquerTarifs(racine); }
    symptomes(racine);
    prochainCreneau(racine);
    tableauDepots(racine);
    plansDemo(racine);
    filtresConfigs(racine);
    formulaires(racine);
    if (A.scene) { A.scene(racine); }
    var id = racine.getAttribute('data-page');
    if (id && typeof A.pages[id] === 'function') { A.pages[id](racine); }
  };

  var demarre = false;
  function demarrer() {
    if (demarre) { return; }
    demarre = true;
    menu();
    if (A.mode !== 'apercu') { A.initialiser(document.querySelector('main')); }
  }
  /* On attend que tous les scripts de la page soient chargés (ils s'inscrivent dans Atelier.pages). */
  if (document.readyState === 'complete') {
    demarrer();
  } else {
    document.addEventListener('DOMContentLoaded', demarrer);
    window.addEventListener('load', demarrer);
  }
})();
