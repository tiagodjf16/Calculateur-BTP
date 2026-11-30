/*
 * Réservation d'un dépôt : trois étapes (demande, créneau, coordonnées), puis la fiche de dépôt.
 * Les créneaux viennent du serveur (api/?action=creneaux), qui est seul juge de ce qui est libre.
 */
(function () {
  'use strict';

  var A = window.Atelier;
  var ETATS = { nouvelle: ['En attente de confirmation', 'alerte'], confirmee: ['Rendez-vous confirmé', 'ok'], annulee: ['Rendez-vous annulé', 'erreur'], terminee: ['Terminé', 'neutre'] };

  A.pages.reservation = function (racine) {
    var bloc = racine.querySelector('[data-reservation]');
    if (!bloc) { return; }
    var donnees = A.lire('donnees-reservation', racine) || { prestations: {}, appareils: {}, lieu: '', duree: 30, horizon: 42 };
    var parcours = bloc.querySelector('[data-parcours]');
    var recap = bloc.querySelector('[data-recap]');
    var issue = bloc.querySelector('[data-issue]');
    var params = A.parametres();
    var debut = Date.now();

    /* ---------- fiche de dépôt (après réservation, ou depuis le lien reçu par e-mail) ---------- */
    function montrerFiche(res, demo) {
      var etatRes = ETATS[res.statut] || ETATS.nouvelle;
      var annulable = res.statut === 'nouvelle' || res.statut === 'confirmee';
      parcours.hidden = true;
      recap.hidden = true;
      issue.hidden = false;
      issue.innerHTML = '<article class="fiche-depot">'
        + '<header class="fiche-depot__tete"><div><span class="etat etat--' + etatRes[1] + '">' + etatRes[0] + '</span><h2 style="margin-top:12px">Fiche de dépôt</h2></div>'
        + '<p class="fiche-depot__ref"><span>Référence</span><span>' + A.echapper(res.ref) + '</span></p></header>'
        + '<dl class="cartouche">'
        + '<div><dt>Quand</dt><dd>' + A.echapper(A.dateLongue(res.date, true)) + '<small>à ' + A.echapper(A.heureLisible(res.heure)) + '</small></dd></div>'
        + '<div><dt>Où</dt><dd>' + A.echapper(res.lieu || donnees.lieu) + (res.lieuDetail ? '<small>' + A.echapper(res.lieuDetail) + '</small>' : '') + '</dd></div>'
        + '<div><dt>Demande</dt><dd>' + A.echapper(res.prestationNom || '') + '<small>' + A.echapper(res.appareil || '') + (res.modele ? ', ' + A.echapper(res.modele) : '') + '</small></dd></div>'
        + '</dl>'
        + '<div class="fiche-depot__corps">'
        + (demo ? '<p class="message message--info">' + A.icone('info', 22) + '<span><strong>Démonstration.</strong> Cette réservation est enregistrée dans ce navigateur seulement et aucun e-mail n\'est parti. Sur le site en ligne, vous et le client recevez chacun un message, et le créneau se bloque pour tout le monde.</span></p>' : '')
        + (res.statut === 'annulee'
          ? '<p class="chapeau">Ce rendez-vous est annulé et le créneau a été rendu. Vous pouvez en réserver un autre quand vous voulez.</p>'
          : '<p class="chapeau">' + (res.statut === 'confirmee' ? 'Votre rendez-vous est confirmé, à bientôt.' : 'C\'est noté, ' + A.echapper((res.nom || '').split(' ')[0]) + '. On vous confirme le rendez-vous très vite.')
            + (res.email ? ' Le récapitulatif part à l\'adresse ' + A.echapper(res.email) + '.' : ' Notez bien la référence ci-dessus.') + '</p>'
            + '<div><h3>À apporter</h3><ul class="liste-bits liste-bits--signal">'
            + '<li>La machine, et son chargeur s\'il s\'agit d\'un portable</li>'
            + '<li>Le mot de passe de la session, ou la session ouverte</li>'
            + '<li>Si possible, une copie de vos fichiers importants faite avant de venir</li>'
            + '</ul></div>')
        + '</div>'
        + '<div class="fiche-depot__actions">'
        + (res.statut === 'annulee' ? '<a class="bouton bouton--signal" href="' + A.adresse('reservation/') + '" data-recommencer>Réserver un autre créneau ' + A.icone('fleche', 18) + '</a>' : '')
        + (annulable && A.mode !== 'apercu' ? '<button class="bouton bouton--petit" type="button" data-agenda-fichier>' + A.icone('calendrier', 18) + ' Ajouter à mon agenda</button>' : '')
        + (annulable ? '<button class="fiche-depot__annuler" type="button" data-annuler>Annuler ce rendez-vous</button>' : '')
        + '<p class="champ__erreur" data-erreur-fiche hidden></p>'
        + '</div></article>';
      issue.focus();
      issue.scrollIntoView({ block: 'start', behavior: 'smooth' });

      var boutonAgenda = issue.querySelector('[data-agenda-fichier]');
      if (boutonAgenda) { boutonAgenda.addEventListener('click', function () { telechargerAgenda(res); }); }
      var recommencer = issue.querySelector('[data-recommencer]');
      if (recommencer && A.mode !== 'apercu') { recommencer.addEventListener('click', function (ev) { ev.preventDefault(); window.location.href = A.adresse('reservation/'); }); }
      var annuler = issue.querySelector('[data-annuler]');
      if (annuler) {
        var arme = false;
        annuler.addEventListener('click', function () {
          if (!arme) { arme = true; annuler.textContent = 'Confirmer l\'annulation'; return; }
          annuler.disabled = true;
          A.api('annuler', { corps: { ref: res.ref, cle: res.cle } }).then(function (rep) {
            if (rep.ok) { montrerFiche(rep.reservation, rep.demo); return; }
            annuler.disabled = false;
            var zone = issue.querySelector('[data-erreur-fiche]');
            zone.hidden = false;
            zone.textContent = rep.erreur || 'Annulation impossible pour le moment.';
          });
        });
      }
    }

    function telechargerAgenda(res) {
      var d = res.date.replace(/-/g, ''), h = res.heure.replace(':', '') + '00';
      var maintenant = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
      var propre = function (t) { return String(t).replace(/[\\;,]/g, ' ').replace(/\s+/g, ' '); };
      var texte = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Atelier//Depot//FR', 'BEGIN:VEVENT',
        'UID:' + res.ref + '@depot', 'DTSTAMP:' + maintenant, 'DTSTART;TZID=Europe/Paris:' + d + 'T' + h, 'DURATION:PT' + (donnees.duree || 30) + 'M',
        'SUMMARY:' + propre('Dépôt PC – ' + (A.reglages.nom || 'Atelier')), 'LOCATION:' + propre(res.lieu || donnees.lieu),
        'DESCRIPTION:' + propre('Référence ' + res.ref + '. ' + (res.prestationNom || '')), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      try {
        var lien = document.createElement('a');
        lien.href = URL.createObjectURL(new Blob([texte], { type: 'text/calendar;charset=utf-8' }));
        lien.download = 'depot-' + res.ref + '.ics';
        document.body.appendChild(lien);
        lien.click();
        setTimeout(function () { URL.revokeObjectURL(lien.href); lien.remove(); }, 500);
      } catch (e) { /* téléchargement impossible : sans gravité */ }
    }

    if (params.ref && params.cle) {
      parcours.hidden = true;
      recap.hidden = true;
      issue.hidden = false;
      issue.innerHTML = '<p class="agenda__attente">Recherche de votre réservation…</p>';
      A.api('reservation', { params: { ref: params.ref, cle: params.cle } }).then(function (rep) {
        if (rep.ok) { montrerFiche(rep.reservation, rep.demo); return; }
        issue.innerHTML = '<p class="message message--erreur">' + A.icone('attention', 22) + '<span>' + A.echapper(rep.erreur || 'Réservation introuvable.') + '</span></p>'
          + '<p style="margin-top:20px"><a class="bouton" href="' + A.adresse('reservation/') + '">Réserver un créneau</a></p>';
      });
      return;
    }

    /* ---------- parcours ---------- */
    var etapes = {};
    Array.prototype.forEach.call(parcours.querySelectorAll('[data-etape]'), function (f) { etapes[f.getAttribute('data-etape')] = f; });
    var ORDRE = ['demande', 'creneau', 'coordonnees'];
    var etat = { date: null, heure: null };
    var cache = {};
    var aujourdhui = A.maintenantAtelier().date;
    var dernierJour = A.iso(new Date(A.date(aujourdhui).getTime() + (donnees.horizon || 42) * 86400000));
    var mois = aujourdhui.slice(0, 7);
    var sautAuto = true;

    function valeur(nom) {
      var champ = parcours.elements[nom];
      if (!champ) { return ''; }
      if (champ.length && !champ.tagName) {
        for (var i = 0; i < champ.length; i++) { if (champ[i].checked) { return champ[i].value; } }
        return '';
      }
      return champ.type === 'checkbox' ? champ.checked : champ.value.trim();
    }

    function erreurs(liste) {
      A.afficherErreurs(parcours, liste);
    }

    function resume(nom) {
      if (nom === 'demande') {
        var p = donnees.prestations[valeur('prestation')];
        return '<span><strong>' + A.echapper(p ? p.nom : '') + '</strong> · ' + A.echapper(donnees.appareils[valeur('appareil')] || '') + (valeur('modele') ? ' · ' + A.echapper(valeur('modele')) : '') + '</span>';
      }
      return '<span><strong>' + A.echapper(A.dateLongue(etat.date, true)) + ' à ' + A.echapper(A.heureLisible(etat.heure)) + '</strong></span>';
    }

    function ouvrir(nom) {
      var rang = ORDRE.indexOf(nom);
      ORDRE.forEach(function (n, i) {
        var f = etapes[n], corps = f.querySelector('[data-corps]'), res = f.querySelector('[data-resume]');
        f.classList.toggle('resa__etape--faite', i < rang);
        f.classList.toggle('resa__etape--attente', i > rang);
        corps.hidden = i !== rang;
        if (res) {
          res.hidden = !(i < rang);
          if (i < rang) { res.innerHTML = resume(n) + '<button class="resa__modifier" type="button" data-modifier="' + n + '">Modifier</button>'; }
        }
      });
      if (nom === 'creneau') { montrerMois(); }
      var titre = etapes[nom].querySelector('.resa__titre');
      if (titre && rang > 0) { etapes[nom].scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    }

    function majRecap() {
      var p = donnees.prestations[valeur('prestation')];
      var zoneDemande = recap.querySelector('[data-recap-demande]');
      var zoneQuand = recap.querySelector('[data-recap-quand]');
      zoneDemande.innerHTML = p ? A.echapper(p.nom) + (valeur('appareil') ? '<small>' + A.echapper(donnees.appareils[valeur('appareil')]) + '</small>' : '') : 'À préciser';
      zoneDemande.classList.toggle('vide', !p);
      zoneQuand.innerHTML = etat.date && etat.heure ? A.echapper(A.dateLongue(etat.date, true)) + '<small>à ' + A.echapper(A.heureLisible(etat.heure)) + '</small>' : 'À choisir';
      zoneQuand.classList.toggle('vide', !(etat.date && etat.heure));
    }

    function validerDemande() {
      var e = {};
      if (!valeur('prestation')) { e.prestation = 'Choisissez ce qui correspond le mieux à votre demande.'; }
      if (!valeur('appareil')) { e.appareil = 'Indiquez le type d\'appareil.'; }
      if (valeur('description').length < 10) { e.description = 'Décrivez le problème en quelques mots (10 caractères au moins).'; }
      erreurs(e);
      return !Object.keys(e).length;
    }

    /* ---------- agenda ---------- */
    var zoneJours = bloc.querySelector('[data-jours]');
    var zoneCreneaux = bloc.querySelector('[data-creneaux]');
    var titreMois = bloc.querySelector('[data-titre-mois]');
    var titreJour = bloc.querySelector('[data-titre-jour]');

    function bornesMois(m) {
      var p = m.split('-'), fin = new Date(+p[0], +p[1], 0).getDate();
      return { du: m + '-01', au: m + '-' + A.deux(fin) };
    }
    function decalerMois(m, n) {
      var p = m.split('-'), d = new Date(+p[0], +p[1] - 1 + n, 1, 12);
      return d.getFullYear() + '-' + A.deux(d.getMonth() + 1);
    }
    function charger(m, forcer) {
      if (cache[m] && !forcer) { return Promise.resolve(cache[m]); }
      var b = bornesMois(m);
      return A.api('creneaux', { params: { du: b.du, au: b.au } }).then(function (rep) {
        if (rep.ok) { cache[m] = rep.jours; if (rep.aujourdhui) { aujourdhui = rep.aujourdhui; } }
        return rep.ok ? rep.jours : null;
      });
    }
    function libres(jour) {
      return jour && !jour.ferme ? jour.creneaux.filter(function (c) { return c.libre; }).length : 0;
    }

    function montrerMois(forcer) {
      var p = mois.split('-');
      titreMois.textContent = A.MOIS[+p[1] - 1] + ' ' + p[0];
      bloc.querySelector('[data-mois="-1"]').disabled = mois <= aujourdhui.slice(0, 7);
      bloc.querySelector('[data-mois="1"]').disabled = mois >= dernierJour.slice(0, 7);
      if (!cache[mois] || forcer) { zoneJours.innerHTML = '<p class="agenda__attente" style="grid-column:1/-1">Chargement de l\'agenda…</p>'; }
      var demande = mois;
      charger(mois, forcer).then(function (jours) {
        if (demande !== mois) { return; }
        if (!jours) {
          zoneJours.innerHTML = '<p class="message message--erreur" style="grid-column:1/-1">L\'agenda ne répond pas. Réessayez dans un instant.</p>';
          return;
        }
        var premier = new Date(+p[0], +p[1] - 1, 1, 12);
        var h = '';
        for (var v = 0; v < (premier.getDay() + 6) % 7; v++) { h += '<span class="agenda__jour agenda__jour--vide"></span>'; }
        var premierLibre = null;
        Object.keys(jours).sort().forEach(function (iso) {
          var jour = jours[iso], n = libres(jour), numero = +iso.slice(8);
          var classe = jour.ferme ? 'ferme' : (n ? 'libre' : 'complet');
          if (n && !premierLibre) { premierLibre = iso; }
          var texte = A.dateLongue(iso) + (jour.ferme ? ', ' + jour.ferme.toLowerCase() : (n ? ', ' + n + (n > 1 ? ' créneaux libres' : ' créneau libre') : ', complet'));
          h += '<button type="button" class="agenda__jour agenda__jour--' + classe + (iso === aujourdhui ? ' agenda__jour--aujourdhui' : '') + '" data-jour="' + iso + '"'
            + (n ? '' : ' disabled') + ' aria-pressed="' + (iso === etat.date ? 'true' : 'false') + '" aria-label="' + A.echapper(texte) + '" title="' + A.echapper(texte) + '">' + numero + '</button>';
        });
        zoneJours.innerHTML = h;
        if (etat.date && etat.date.slice(0, 7) === mois && libres(jours[etat.date])) {
          montrerCreneaux();
        } else if (!etat.date || etat.date.slice(0, 7) !== mois || !libres(jours[etat.date])) {
          if (etat.date && etat.date.slice(0, 7) === mois) { etat.date = null; etat.heure = null; }
          if (premierLibre && (!etat.date || etat.date.slice(0, 7) !== mois) && !etat.heure) {
            choisirJour(premierLibre);
          } else if (!premierLibre && sautAuto && mois < dernierJour.slice(0, 7)) {
            sautAuto = false;
            mois = decalerMois(mois, 1);
            montrerMois();
            return;
          } else if (!etat.date) {
            titreJour.textContent = 'Aucun créneau libre ce mois-ci';
            zoneCreneaux.innerHTML = '<p class="agenda__vide">Regardez le mois suivant, ou contactez-nous : on trouve souvent une solution.</p>';
          }
        }
        sautAuto = false;
      });
    }

    function choisirJour(iso) {
      etat.date = iso;
      etat.heure = null;
      Array.prototype.forEach.call(zoneJours.querySelectorAll('[data-jour]'), function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-jour') === iso ? 'true' : 'false');
      });
      montrerCreneaux();
      majRecap();
    }

    function montrerCreneaux() {
      var jour = (cache[etat.date.slice(0, 7)] || {})[etat.date];
      if (!jour) { return; }
      titreJour.textContent = A.dateLongue(etat.date).replace(/^./, function (c) { return c.toUpperCase(); });
      var groupes = [['Matin', []], ['Après-midi', []]];
      jour.creneaux.forEach(function (c) { groupes[c.h < '12:30' ? 0 : 1][1].push(c); });
      zoneCreneaux.innerHTML = groupes.filter(function (g) { return g[1].length; }).map(function (g) {
        return '<div class="agenda__periode"><p class="agenda__periode-titre">' + g[0] + '</p><div class="agenda__liste">' + g[1].map(function (c) {
          return '<button type="button" class="agenda__heure" data-heure="' + c.h + '"' + (c.libre ? '' : ' disabled aria-label="' + A.heureLisible(c.h) + ', déjà pris"')
            + ' aria-pressed="' + (c.h === etat.heure ? 'true' : 'false') + '">' + A.heureLisible(c.h) + '</button>';
        }).join('') + '</div></div>';
      }).join('');
    }

    bloc.addEventListener('click', function (ev) {
      var cible = ev.target.closest('button');
      if (!cible) { return; }
      if (cible.hasAttribute('data-jour')) { erreurs({}); choisirJour(cible.getAttribute('data-jour')); }
      if (cible.hasAttribute('data-heure')) {
        etat.heure = cible.getAttribute('data-heure');
        Array.prototype.forEach.call(zoneCreneaux.querySelectorAll('[data-heure]'), function (b) { b.setAttribute('aria-pressed', b === cible ? 'true' : 'false'); });
        erreurs({});
        majRecap();
      }
      if (cible.hasAttribute('data-mois')) {
        mois = decalerMois(mois, +cible.getAttribute('data-mois'));
        montrerMois();
      }
      if (cible.hasAttribute('data-modifier')) { ouvrir(cible.getAttribute('data-modifier')); }
      if (cible.hasAttribute('data-suite')) {
        var etape = cible.closest('[data-etape]').getAttribute('data-etape');
        if (etape === 'demande' && validerDemande()) { ouvrir('creneau'); }
        if (etape === 'creneau') {
          if (!etat.date || !etat.heure) { erreurs({ creneau: 'Choisissez un jour, puis une heure de dépôt.' }); return; }
          erreurs({});
          ouvrir('coordonnees');
          var nom = parcours.elements.nom;
          if (nom && !nom.value) { nom.focus({ preventScroll: true }); }
        }
      }
    });
    parcours.addEventListener('change', majRecap);

    parcours.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var e = {};
      if (valeur('nom').length < 2) { e.nom = 'Indiquez votre nom.'; }
      if (valeur('telephone').replace(/\D/g, '').length < 9) { e.telephone = 'Indiquez un numéro de téléphone où vous joindre.'; }
      if (!valeur('accord')) { e.accord = 'Merci de cocher la case pour que l\'on puisse vous recontacter.'; }
      erreurs(e);
      if (Object.keys(e).length) { return; }
      var bouton = parcours.querySelector('[data-envoyer]');
      bouton.disabled = true;
      A.api('reserver', { corps: {
        prestation: valeur('prestation'), appareil: valeur('appareil'), modele: valeur('modele'), description: valeur('description'),
        date: etat.date, heure: etat.heure, nom: valeur('nom'), telephone: valeur('telephone'), email: valeur('email'),
        accord: true, site_web: valeur('site_web'), duree: Date.now() - debut
      } }).then(function (rep) {
        bouton.disabled = false;
        if (rep.ok && rep.reservation) { montrerFiche(rep.reservation, rep.demo); return; }
        if (rep.ok) { erreurs({ general: 'Votre demande n\'a pas pu être enregistrée. Réessayez ou contactez-nous.' }); return; }
        var liste = rep.erreurs || { general: rep.erreur || 'Envoi impossible pour le moment.' };
        if (liste.creneau) {
          etat.heure = null;
          ouvrir('creneau');
          montrerMois(true);
          majRecap();
        } else if (liste.prestation || liste.appareil || liste.description) {
          ouvrir('demande');
        }
        erreurs(liste);
      });
    });

    /* ---------- départ ---------- */
    if (params.prestation && donnees.prestations[params.prestation]) {
      var radio = parcours.querySelector('input[name="prestation"][value="' + params.prestation + '"]');
      if (radio) { radio.checked = true; }
    }
    if (params.jour && /^\d{4}-\d{2}-\d{2}$/.test(params.jour) && params.jour >= aujourdhui && params.jour <= dernierJour) {
      etat.date = params.jour;
      mois = params.jour.slice(0, 7);
    }
    majRecap();
    charger(mois); /* l'agenda se prépare pendant que le visiteur remplit la première étape */
  };
})();
