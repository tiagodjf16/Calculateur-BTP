/*
 * Aperçu sans serveur : toutes les pages sont réunies dans un seul fichier et ce script
 * passe de l'une à l'autre. Il n'est pas utilisé par le site en ligne.
 */
(function () {
  'use strict';

  var A = window.Atelier;
  if (!A || A.mode !== 'apercu') { return; }

  var principal = document.querySelector('main#contenu');
  var attente = null;

  function gabarit(route) {
    return document.querySelector('template[data-route="' + route.replace(/[^a-z0-9\-]/g, '') + '"]');
  }

  function aller(route, options) {
    options = options || {};
    var g = gabarit(route) || gabarit('accueil');
    route = g.getAttribute('data-route');
    if (A.fermerMenu) { A.fermerMenu(); }
    principal.innerHTML = '';
    principal.appendChild(g.content.cloneNode(true));
    principal.setAttribute('data-page', g.getAttribute('data-page'));
    document.body.setAttribute('data-page', g.getAttribute('data-page'));
    document.body.className = g.getAttribute('data-classe') || '';
    document.title = g.getAttribute('data-titre') || document.title;
    var prive = g.getAttribute('data-prive') === '1';
    Array.prototype.forEach.call(document.querySelectorAll('.entete, .pied'), function (bloc) { bloc.hidden = prive; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-nav]'), function (lien) {
      if (lien.getAttribute('data-nav') === route) { lien.setAttribute('aria-current', 'page'); } else { lien.removeAttribute('aria-current'); }
    });
    A.parametresForces = options.params || {};
    A.initialiser(principal);
    var cible = options.ancre ? principal.querySelector('#' + options.ancre.replace(/[^a-zA-Z0-9\-_]/g, '')) : null;
    if (cible) {
      window.setTimeout(function () { cible.scrollIntoView({ block: 'start' }); }, 30);
    } else {
      window.scrollTo(0, 0);
    }
  }
  A.allerA = function (route, options) {
    if ((window.location.hash || '#accueil') === '#' + route) { aller(route, options); return; }
    attente = options || null;
    window.location.hash = route;
  };

  document.addEventListener('click', function (ev) {
    var lien = ev.target.closest ? ev.target.closest('a') : null;
    if (!lien) { return; }
    if (lien.hasAttribute('data-ancre-locale')) {
      ev.preventDefault();
      var locale = principal.querySelector('#' + lien.getAttribute('data-ancre-locale'));
      if (locale) { locale.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      return;
    }
    var href = lien.getAttribute('href') || '';
    if (href.charAt(0) !== '#' || !gabarit(href.slice(1))) { return; }
    ev.preventDefault();
    var options = {};
    if (lien.getAttribute('data-ancre')) { options.ancre = lien.getAttribute('data-ancre'); }
    if (lien.getAttribute('data-params')) {
      try { options.params = JSON.parse(lien.getAttribute('data-params')); } catch (e) { /* paramètres illisibles : ignorés */ }
    }
    A.allerA(href.slice(1), options);
  });

  window.addEventListener('hashchange', function () {
    var options = attente;
    attente = null;
    aller((window.location.hash || '#accueil').slice(1), options || {});
  });

  function depart() { aller((window.location.hash || '#accueil').slice(1), {}); }
  if (document.readyState === 'complete') { depart(); } else { window.addEventListener('load', depart); }
})();
