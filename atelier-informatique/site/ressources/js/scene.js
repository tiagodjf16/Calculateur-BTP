/*
 * Images 3D et mouvement : le PC que l'on fait tourner (une image par angle), la vue éclatée
 * qui s'ouvre à mesure que la page défile, les apparitions et la lueur qui suit le pointeur.
 * Les images viennent de outils/3d (voir LISEZ-MOI.md) ; sans elles, rien de tout cela ne s'affiche.
 */
(function () {
  'use strict';

  var A = window.Atelier = window.Atelier || {};
  var calme = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var econome = !!(navigator.connection && navigator.connection.saveData);

  function trois(n) { return ('00' + n).slice(-3); }
  function borner(v, mini, maxi) { return Math.max(mini, Math.min(maxi, v)); }
  function chaque(liste, fn) { Array.prototype.forEach.call(liste, fn); }

  /* ---------- une suite d'images numérotées, chargées peu à peu ---------- */
  function Suite(base, prefixe, nombre) {
    this.base = base;
    this.prefixe = prefixe;
    this.nombre = nombre;
    this.images = new Array(nombre);
    this.pretes = 0;
  }
  /* `ordre` : indices dans l'ordre de chargement. Six à la fois, pour ne pas bloquer le reste de la page. */
  Suite.prototype.charger = function (ordre, surImage, surFin) {
    var moi = this, file = ordre.slice(), enCours = 0, finie = false;
    function suivant() {
      if (!file.length) {
        if (!enCours && !finie) { finie = true; if (surFin) { surFin(); } }
        return;
      }
      var i = file.shift();
      if (moi.images[i]) { suivant(); return; }
      var img = new Image();
      enCours++;
      function termine(ok) {
        enCours--;
        if (ok) { moi.images[i] = img; moi.pretes++; if (surImage) { surImage(i); } }
        suivant();
      }
      img.onload = function () {
        if (img.decode) { img.decode().then(function () { termine(true); }, function () { termine(true); }); } else { termine(true); }
      };
      img.onerror = function () { termine(false); };
      img.src = moi.base + moi.prefixe + '-' + trois(i) + '.webp';
    }
    for (var k = 0; k < 6; k++) { suivant(); }
  };
  /* L'image chargée la plus proche de l'indice voulu (en boucle si `boucle`). */
  Suite.prototype.proche = function (i, boucle) {
    var n = this.nombre;
    for (var d = 0; d < n; d++) {
      var a = boucle ? ((i + d) % n + n) % n : i + d;
      var b = boucle ? ((i - d) % n + n) % n : i - d;
      if (a >= 0 && a < n && this.images[a]) { return this.images[a]; }
      if (b >= 0 && b < n && this.images[b]) { return this.images[b]; }
    }
    return null;
  };

  function taille(element, noeud) {
    var grande = +noeud.getAttribute('data-grande'), petite = +noeud.getAttribute('data-petite');
    var besoin = element.getBoundingClientRect().width * Math.min(window.devicePixelRatio || 1, 2.5);
    return (econome || besoin <= petite * 1.3) ? { prefixe: 'p', largeur: petite } : { prefixe: 'g', largeur: grande };
  }

  /* ---------- le PC que l'on fait tourner ---------- */
  function tour(figure) {
    if (figure.getAttribute('data-pret')) { return; }
    figure.setAttribute('data-pret', '1');
    var toile = figure.querySelector('canvas');
    var n = +figure.getAttribute('data-images');
    if (!toile || !n || !toile.getContext) { return; }
    var choix = taille(figure, figure);
    toile.width = toile.height = choix.largeur;
    var ctx = toile.getContext('2d');
    var suite = new Suite(figure.getAttribute('data-base'), choix.prefixe, n);

    var position = 0;          /* angle choisi par la main, en images */
    var elan = 0;              /* images par seconde, après un lancer */
    var entree = 0;            /* tour d'entrée : part d'un tour complet, revient à zéro */
    var regard = 0, cible = 0; /* le PC se tourne un peu vers le pointeur */
    var affichee = null, demande = false, touche = false, dernier = 0;

    function defilement() {
      /* le PC tourne un peu quand la page défile : un demi-tour sur la hauteur de l'écran */
      return calme ? 0 : (window.pageYOffset || 0) / Math.max(1, window.innerHeight) * n * 0.5;
    }
    function dessiner() {
      demande = false;
      var voulue = Math.round(position + entree + regard + defilement());
      var img = suite.proche(voulue, true);
      if (img && img !== affichee) {
        ctx.drawImage(img, 0, 0, toile.width, toile.height);
        affichee = img;
        figure.classList.add('pret');
        figure.setAttribute('data-image', ((voulue % n) + n) % n);
      }
    }
    function redessiner() { if (!demande) { demande = true; window.requestAnimationFrame(dessiner); } }

    function animer(t) {
      var dt = Math.min(0.05, (t - dernier) / 1000 || 0);
      dernier = t;
      if (Math.abs(elan) > 0.4) {
        position += elan * dt;
        elan *= Math.pow(0.06, dt);          /* l'élan s'éteint en une seconde environ */
        redessiner();
        window.requestAnimationFrame(animer);
      } else {
        elan = 0;
      }
    }
    function lancer(vitesse) {
      var enMarche = elan !== 0;
      elan = vitesse;
      if (!enMarche && elan !== 0) { dernier = performance.now(); window.requestAnimationFrame(animer); }
    }

    /* ordre de chargement : une image sur huit, puis sur quatre, sur deux, puis toutes */
    var ordre = [];
    [8, 4, 2, 1].forEach(function (pas) { for (var i = 0; i < n; i += pas) { if (ordre.indexOf(i) < 0) { ordre.push(i); } } });
    suite.charger(ordre, function () {
      figure.style.setProperty('--charge', (suite.pretes / n).toFixed(3));
      redessiner();
    }, function () {
      figure.classList.add('complet');
      if (calme || touche || !document.body.contains(figure)) { return; }
      /* tour d'entrée : un tour complet qui ralentit */
      var depart = performance.now(), duree = 2600;
      (function tourner(t) {
        var k = borner((t - depart) / duree, 0, 1);
        entree = touche ? 0 : -n * Math.pow(1 - k, 3);
        redessiner();
        if (k < 1 && !touche) { window.requestAnimationFrame(tourner); } else { entree = 0; redessiner(); }
      })(depart);
    });

    /* à la main : on attrape le PC et on le fait tourner */
    var prise = null;
    function parImage() { return figure.getBoundingClientRect().width / (n * 0.62); }
    function marquer() { if (!touche) { touche = true; figure.classList.add('touche'); } }
    figure.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType === 'mouse' && ev.button !== 0) { return; }
      prise = { x: ev.clientX, y: ev.clientY, position: position, t: performance.now(), vx: 0, horizontal: ev.pointerType === 'mouse' };
      elan = 0;
      if (prise.horizontal) { figure.setPointerCapture(ev.pointerId); figure.classList.add('en-main'); marquer(); }
    });
    figure.addEventListener('pointermove', function (ev) {
      if (!prise) { return; }
      var dx = ev.clientX - prise.x, dy = ev.clientY - prise.y;
      if (!prise.horizontal) {
        /* au doigt : on ne prend la main que si le geste est franchement horizontal, sinon la page défile */
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) { return; }
        if (Math.abs(dx) <= Math.abs(dy)) { prise = null; return; }
        prise.horizontal = true;
        try { figure.setPointerCapture(ev.pointerId); } catch (e) { /* sans gravité */ }
        figure.classList.add('en-main');
        marquer();
      }
      var maintenant = performance.now();
      var nouvelle = prise.position + dx / parImage();
      prise.vx = (nouvelle - position) / Math.max(0.008, (maintenant - prise.t) / 1000);
      prise.t = maintenant;
      position = nouvelle;
      redessiner();
    });
    function lacher() {
      if (!prise) { return; }
      var v = prise.horizontal && performance.now() - prise.t < 120 ? borner(prise.vx, -90, 90) : 0;
      prise = null;
      figure.classList.remove('en-main');
      if (!calme) { lancer(v); }
    }
    figure.addEventListener('pointerup', lacher);
    figure.addEventListener('pointercancel', lacher);
    figure.addEventListener('dragstart', function (ev) { ev.preventDefault(); });
    figure.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
        ev.preventDefault();
        marquer();
        position += ev.key === 'ArrowRight' ? 1 : -1;
        redessiner();
      }
    });
    /* à la souris, sans cliquer : le PC pivote de quelques degrés vers le pointeur */
    var suivi = false;
    function suivre() {
      regard += (cible - regard) * 0.12;
      if (Math.abs(cible - regard) < 0.02) { regard = cible; suivi = false; } else { window.requestAnimationFrame(suivre); }
      redessiner();
    }
    function surPointeur(ev) {
      if (!document.body.contains(figure)) { window.removeEventListener('pointermove', surPointeur); return; }
      if (ev.pointerType !== 'mouse' || prise || calme) { return; }
      var r = figure.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) { return; }
      cible = borner(ev.clientX / window.innerWidth - 0.5, -0.5, 0.5) * n * 0.085;   /* une quinzaine de degrés d'un bord de la fenêtre à l'autre */
      if (!suivi) { suivi = true; window.requestAnimationFrame(suivre); }
    }
    window.addEventListener('pointermove', surPointeur, { passive: true });

    function surDefilement() {
      if (!document.body.contains(figure)) { window.removeEventListener('scroll', surDefilement); return; }
      if (figure.getBoundingClientRect().bottom > 0) { redessiner(); }
    }
    window.addEventListener('scroll', surDefilement, { passive: true });
  }

  /* ---------- la vue éclatée, pilotée par le défilement ---------- */
  function eclate(section) {
    if (section.getAttribute('data-pret')) { return; }
    section.setAttribute('data-pret', '1');
    var toile = section.querySelector('canvas');
    var piste = section.querySelector('.eclate__piste');
    var vue = section.querySelector('.eclate__vue');
    var n = +section.getAttribute('data-images');
    if (!toile || !piste || !n || !toile.getContext) { return; }
    if (calme) { section.classList.add('etiquete'); return; }      /* sans mouvement : l'image finale, avec ses étiquettes */

    var ctx = toile.getContext('2d');
    var suite = null, affichee = null, demande = false;

    function avance() {
      var r = piste.getBoundingClientRect();
      var haut = parseFloat(window.getComputedStyle(section.querySelector('.eclate__scene')).top) || 0;
      var course = r.height - (window.innerHeight - haut);
      return course > 0 ? borner((haut - r.top) / course, 0, 1) : 1;
    }
    function dessiner() {
      demande = false;
      var p = avance();
      section.style.setProperty('--avance', p.toFixed(3));
      section.classList.toggle('etiquete', p > 0.8);
      if (!suite) { return; }
      var k = borner((p - 0.05) / 0.7, 0, 1);
      var img = suite.proche(Math.round(k * (n - 1)), false);
      if (img && img !== affichee) {
        ctx.drawImage(img, 0, 0, toile.width, toile.height);
        affichee = img;
        section.classList.add('pret');
      }
    }
    function redessiner() { if (!demande) { demande = true; window.requestAnimationFrame(dessiner); } }
    function preparer() {
      if (suite) { return; }
      var choix = taille(vue, section);
      var rapport = toile.getAttribute('height') / toile.getAttribute('width');   /* à lire avant de changer la largeur */
      toile.width = choix.largeur;
      toile.height = Math.round(choix.largeur * rapport);
      suite = new Suite(section.getAttribute('data-base'), choix.prefixe, n);
      /* d'abord les deux bouts et quelques étapes, puis le reste */
      var ordre = [0, n - 1];
      [6, 3, 1].forEach(function (pas) { for (var i = 0; i < n; i += pas) { if (ordre.indexOf(i) < 0) { ordre.push(i); } } });
      suite.charger(ordre, redessiner);
    }
    function surDefilement() {
      if (!document.body.contains(section)) {
        window.removeEventListener('scroll', surDefilement);
        window.removeEventListener('resize', surDefilement);
        return;
      }
      var r = section.getBoundingClientRect();
      if (r.top < window.innerHeight * 2.2 && r.bottom > -window.innerHeight) { preparer(); redessiner(); }
    }
    window.addEventListener('scroll', surDefilement, { passive: true });
    window.addEventListener('resize', surDefilement);
    surDefilement();
  }

  /* ---------- apparitions au défilement ---------- */
  var guetteur = null;
  var BLOCS_ANIMES = '.section__tete, .etape, .engagement, .config, .fiche-service__tete, .fiche-service__bloc, .tarifs-groupe, .zone > *, .faq, .symptomes, .contact > *, .appel > *';
  function apparitions(racine) {
    chaque(racine.querySelectorAll(BLOCS_ANIMES), function (bloc) {
      if (bloc.hasAttribute('data-apparition')) { return; }
      bloc.setAttribute('data-apparition', '');
      var rang = Array.prototype.indexOf.call(bloc.parentNode.children, bloc);
      if (bloc.matches('.etape, .engagement, .config')) { bloc.style.setProperty('--retard', rang % 4); }
    });
    var blocs = racine.querySelectorAll('[data-apparition]');
    if (!blocs.length) { return; }
    if (calme || !('IntersectionObserver' in window)) { chaque(blocs, function (b) { b.classList.add('vu'); }); return; }
    document.documentElement.classList.add('anime');
    if (!guetteur) {
      guetteur = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (entree) {
          if (entree.isIntersecting) { entree.target.classList.add('vu'); guetteur.unobserve(entree.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });   /* seuil nul : un bloc plus haut que l'écran apparaît quand même */
    }
    chaque(blocs, function (b) { guetteur.observe(b); });
  }

  /* ---------- lueur qui suit le pointeur sur les vitrines ---------- */
  function lueurs(racine) {
    chaque(racine.querySelectorAll('[data-lueur]'), function (carte) {
      carte.addEventListener('pointermove', function (ev) {
        var r = carte.getBoundingClientRect();
        carte.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
        carte.style.setProperty('--my', (ev.clientY - r.top) + 'px');
      });
    });
  }

  A.scene = function (racine) {
    chaque(racine.querySelectorAll('[data-tour3d]'), tour);
    chaque(racine.querySelectorAll('[data-eclate]'), eclate);
    apparitions(racine);
    lueurs(racine);
  };
})();
