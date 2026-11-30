/*
 * Espace privé : réservations, demandes, tarifs, prix des composants, réglages.
 * Tout passe par l'API (api/?action=admin-…), protégée par mot de passe.
 */
(function () {
  'use strict';

  var A = window.Atelier;
  var STATUTS = { nouvelle: ['À confirmer', 'alerte'], confirmee: ['Confirmée', 'ok'], terminee: ['Terminée', 'neutre'], annulee: ['Annulée', 'erreur'] };
  var TYPES_DEMANDE = { devis: 'Devis PC', contact: 'Message', site: 'Projet de site' };
  var JOURS = [['lun', 'Lundi'], ['mar', 'Mardi'], ['mer', 'Mercredi'], ['jeu', 'Jeudi'], ['ven', 'Vendredi'], ['sam', 'Samedi'], ['dim', 'Dimanche']];
  var MODES = { fixe: 'Prix ferme', des: 'À partir de', heure: 'Par heure', devis: 'Sur devis' };

  A.pages.gestion = function (racine) {
    var bloc = racine.querySelector('[data-admin]');
    if (!bloc) { return; }
    var vue = bloc.querySelector('[data-vue]');
    var init = A.lire('donnees-admin', racine) || {};
    var demo = A.mode === 'apercu';
    var e = A.echapper;
    var d = null, onglet = 'agenda', filtre = 'avenir', annonce = null;
    var tarifs = null, prix = null, reglages = null, catComposants = 'cpu', listeComposants = [], rechercheComposants = '';
    if (demo) { A.reglagesComplets = init.reglages; A.demoInit = init; }

    function appel(action, corps) {
      return A.api(action, corps ? { corps: corps } : {}).then(function (rep) {
        if (!rep.ok && /Session expirée/.test(rep.erreur || '')) { vueConnexion('Votre session a expiré.'); }
        return rep;
      });
    }
    function dire(texte, type) {
      annonce = { texte: texte, type: type || 'ok' };
      var zone = vue.querySelector('[data-annonce]');
      if (zone) { zone.innerHTML = '<p class="message message--' + annonce.type + '" role="status">' + A.icone(annonce.type === 'ok' ? 'check' : 'attention', 20) + '<span>' + e(texte) + '</span></p>'; zone.scrollIntoView({ block: 'nearest' }); }
    }
    function clone(x) { return JSON.parse(JSON.stringify(x)); }

    /* ---------- installation et connexion ---------- */
    function vueInstallation() {
      bloc.querySelector('[data-action="deconnexion"]').hidden = true;
      vue.innerHTML = '<form class="adm__porte" data-form="installer"><p class="libelle">Première visite</p><h1 class="titre-3">Choisissez votre mot de passe</h1>'
        + '<p class="texte">Il protège vos réservations, les coordonnées de vos clients et vos tarifs. Dix caractères au moins : une phrase courte fait très bien l\'affaire.</p>'
        + '<div class="champ"><label for="mdp1">Mot de passe</label><input id="mdp1" name="mdp1" type="password" autocomplete="new-password" minlength="10" required></div>'
        + '<div class="champ"><label for="mdp2">Le même, pour vérifier</label><input id="mdp2" name="mdp2" type="password" autocomplete="new-password" required></div>'
        + '<p class="champ__erreur" data-erreur hidden></p><div><button class="bouton bouton--signal" type="submit">Créer mon espace ' + A.icone('fleche', 18) + '</button></div></form>';
    }
    function vueConnexion(message) {
      bloc.querySelector('[data-action="deconnexion"]').hidden = true;
      vue.innerHTML = '<form class="adm__porte" data-form="connexion"><p class="libelle">Espace privé</p><h1 class="titre-3">Connexion</h1>'
        + (message ? '<p class="message message--info">' + e(message) + '</p>' : '')
        + '<div class="champ"><label for="mdp">Mot de passe</label><input id="mdp" name="mdp" type="password" autocomplete="current-password" required></div>'
        + '<p class="champ__erreur" data-erreur hidden></p><div><button class="bouton bouton--signal" type="submit">Entrer ' + A.icone('fleche', 18) + '</button></div></form>';
      var champ = vue.querySelector('#mdp');
      if (champ) { champ.focus(); }
    }
    function demarrer() {
      A.api('admin-etat').then(function (rep) {
        if (!rep.ok) { vue.innerHTML = '<p class="message message--erreur">' + e(rep.erreur || 'Le serveur ne répond pas.') + '</p>'; return; }
        if (rep.ecriture === false) {
          vue.innerHTML = '<p class="message message--erreur">Le dossier « donnees » du site n\'est pas accessible en écriture. Depuis le gestionnaire de fichiers de votre hébergement, donnez-lui les droits 755 (ou 775), puis rechargez cette page.</p>';
          return;
        }
        if (!rep.installe) { vueInstallation(); return; }
        if (!rep.connecte) { vueConnexion(); return; }
        A.jeton = rep.jeton;
        charger();
      });
    }
    function charger(garderAnnonce) {
      if (!garderAnnonce) { annonce = null; }
      appel('admin-donnees').then(function (rep) {
        if (!rep.ok) { return; }
        d = rep;
        tarifs = clone(d.tarifs); prix = clone(Array.isArray(d.prix) ? {} : d.prix); reglages = clone(d.reglages);
        bloc.querySelector('[data-action="deconnexion"]').hidden = demo;
        rendre();
      });
    }

    /* ---------- cadre : onglets ---------- */
    function rendre() {
      var nouvelles = d.reservations.filter(function (r) { return r.statut === 'nouvelle' && r.date >= d.aujourdhui; }).length;
      var demandesNouvelles = d.demandes.filter(function (x) { return x.statut === 'nouvelle'; }).length;
      var onglets = [['agenda', 'Réservations', nouvelles], ['demandes', 'Demandes', demandesNouvelles], ['tarifs', 'Tarifs', 0], ['composants', 'Prix des composants', 0], ['reglages', 'Réglages', d.manques.length]];
      var h = '';
      if (demo) { h += '<p class="message message--info adm__note">' + A.icone('info', 20) + '<span><strong>Démonstration.</strong> Tout ce que vous faites ici reste dans ce navigateur. Les prix et les horaires modifiés s\'appliquent tout de suite à l\'aperçu ; le nom, les coordonnées et les lignes ajoutées s\'afficheront sur le site en ligne. En vrai, cet espace est protégé par votre mot de passe.</span></p>'; }
      h += '<nav class="adm__onglets" aria-label="Rubriques">' + onglets.map(function (o) {
        return '<button type="button" data-onglet="' + o[0] + '" aria-pressed="' + (o[0] === onglet ? 'true' : 'false') + '">' + o[1] + (o[2] ? ' <span class="adm__compte">' + o[2] + '</span>' : '') + '</button>';
      }).join('') + '</nav><div data-annonce>' + (annonce ? '<p class="message message--' + annonce.type + '" role="status">' + A.icone(annonce.type === 'ok' ? 'check' : 'attention', 20) + '<span>' + e(annonce.texte) + '</span></p>' : '') + '</div>';
      h += '<div class="adm__panneau">' + ({ agenda: rendreAgenda, demandes: rendreDemandes, tarifs: rendreTarifs, composants: rendreComposants, reglages: rendreReglages }[onglet])() + '</div>';
      vue.innerHTML = h;
      if (onglet === 'composants') { chargerComposants(); }
    }

    /* ---------- réservations ---------- */
    function rendreAgenda() {
      var auj = d.aujourdhui;
      var listes = {
        avenir: d.reservations.filter(function (r) { return r.date >= auj && r.statut !== 'annulee'; }),
        passees: d.reservations.filter(function (r) { return r.date < auj && r.statut !== 'annulee' && r.statut !== 'blocage'; }).reverse(),
        annulees: d.reservations.filter(function (r) { return r.statut === 'annulee'; }).reverse()
      };
      var h = '<div class="adm__outils"><div class="filtres">'
        + [['avenir', 'À venir'], ['passees', 'Passées'], ['annulees', 'Annulées']].map(function (f) {
          return '<button type="button" class="filtres__bouton" data-filtre="' + f[0] + '" aria-pressed="' + (f[0] === filtre ? 'true' : 'false') + '">' + f[1] + ' (' + listes[f[0]].filter(function (r) { return r.statut !== 'blocage'; }).length + ')</button>';
        }).join('') + '</div>'
        + '<form class="adm__bloquer" data-form="bloquer"><span class="champ__titre">Rendre un créneau indisponible</span><input type="date" name="date" min="' + auj + '" required aria-label="Jour"><input type="time" name="heure" step="900" required aria-label="Heure"><button class="bouton bouton--petit" type="submit">Bloquer</button></form></div>';
      var liste = listes[filtre];
      if (!liste.length) {
        return h + '<p class="adm__vide">' + (filtre === 'avenir' ? 'Aucune réservation à venir. Elles apparaîtront ici dès qu\'un client choisira un créneau sur le site.' : 'Rien à afficher.') + '</p>';
      }
      var jour = null;
      liste.forEach(function (r) {
        if (r.date !== jour) { jour = r.date; h += '<h2 class="adm__jour">' + e(A.dateLongue(r.date, true)) + (r.date === auj ? ' <span class="etat etat--ok">Aujourd\'hui</span>' : '') + '</h2>'; }
        if (r.statut === 'blocage') {
          h += '<article class="adm__carte adm__carte--blocage"><p><span class="adm__heure">' + A.heureLisible(r.heure) + '</span> Créneau rendu indisponible</p><button class="adm__lien" type="button" data-geste="supprimer" data-ref="' + e(r.ref) + '">Rouvrir ce créneau</button></article>';
          return;
        }
        var st = STATUTS[r.statut] || STATUTS.nouvelle;
        h += '<article class="adm__carte" data-ref="' + e(r.ref) + '">'
          + '<header class="adm__carte-tete"><span class="adm__heure">' + A.heureLisible(r.heure) + '</span><strong class="adm__nom">' + e(r.nom) + '</strong><span class="etat etat--' + st[1] + '">' + st[0] + '</span><span class="adm__ref">' + e(r.ref) + '</span></header>'
          + '<p class="adm__ligne">' + e((d.prestations[r.prestation] || {}).nom || r.prestation) + ' · ' + e(d.appareils[r.appareil] || r.appareil) + (r.modele ? ' · ' + e(r.modele) : '') + '</p>'
          + '<p class="adm__contact"><a href="tel:' + e(r.telephone.replace(/[^\d+]/g, '')) + '">' + A.icone('telephone', 16) + ' ' + e(r.telephone) + '</a>' + (r.email ? '<a href="mailto:' + e(r.email) + '">' + A.icone('courriel', 16) + ' ' + e(r.email) + '</a>' : '') + '</p>'
          + '<p class="adm__texte">' + e(r.description) + '</p>'
          + '<details class="adm__plus"><summary>Note interne' + (r.note ? ' (1)' : '') + ' et déplacement</summary><div class="adm__plus-corps">'
          + '<div class="champ"><label>Note visible de vous seul</label><textarea data-note rows="2">' + e(r.note || '') + '</textarea></div><button class="bouton bouton--petit" type="button" data-geste="noter" data-ref="' + e(r.ref) + '">Enregistrer la note</button>'
          + '<div class="adm__deplacer"><div class="champ"><label>Nouveau jour</label><input type="date" data-date value="' + e(r.date) + '"></div><div class="champ"><label>Nouvelle heure</label><input type="time" data-heure step="900" value="' + e(r.heure) + '"></div><button class="bouton bouton--petit" type="button" data-geste="deplacer" data-ref="' + e(r.ref) + '">Déplacer</button></div>'
          + '</div></details>'
          + '<footer class="adm__actions">'
          + (r.statut === 'nouvelle' ? '<button class="bouton bouton--petit bouton--signal" type="button" data-geste="confirmer" data-ref="' + e(r.ref) + '">Confirmer</button>' : '')
          + (r.statut === 'confirmee' || r.statut === 'nouvelle' ? '<button class="bouton bouton--petit" type="button" data-geste="terminer" data-ref="' + e(r.ref) + '">Marquer terminée</button><button class="bouton bouton--petit" type="button" data-geste="annuler" data-ref="' + e(r.ref) + '">Annuler</button>' : '')
          + (r.statut === 'annulee' || r.statut === 'terminee' ? '<button class="bouton bouton--petit" type="button" data-geste="rouvrir" data-ref="' + e(r.ref) + '">Rouvrir</button><button class="adm__lien adm__lien--danger" type="button" data-geste="supprimer" data-ref="' + e(r.ref) + '">Supprimer définitivement</button>' : '')
          + (r.email && (r.statut === 'nouvelle' || r.statut === 'confirmee') ? '<label class="adm__prevenir"><input type="checkbox" data-prevenir checked> Prévenir le client par e-mail</label>' : '')
          + '</footer></article>';
      });
      return h;
    }

    /* ---------- demandes ---------- */
    function rendreDemandes() {
      if (!d.demandes.length) { return '<p class="adm__vide">Aucune demande pour le moment. Les devis du configurateur et les messages du site arriveront ici.</p>'; }
      return d.demandes.map(function (x) {
        var quand = (x.creeLe || '').slice(0, 10);
        return '<article class="adm__carte' + (x.statut === 'traitee' ? ' adm__carte--traitee' : '') + '">'
          + '<header class="adm__carte-tete"><span class="etat etat--' + (x.type === 'devis' ? 'ok' : 'neutre') + '">' + (TYPES_DEMANDE[x.type] || x.type) + '</span><strong class="adm__nom">' + e(x.nom) + '</strong>'
          + (x.statut === 'nouvelle' ? '<span class="etat etat--alerte">Nouvelle</span>' : '') + '<span class="adm__ref">' + e(x.ref) + (quand ? ' · ' + e(A.dateLongue(quand)) : '') + '</span></header>'
          + '<p class="adm__contact">' + (x.telephone ? '<a href="tel:' + e(x.telephone.replace(/[^\d+]/g, '')) + '">' + A.icone('telephone', 16) + ' ' + e(x.telephone) + '</a>' : '') + (x.email ? '<a href="mailto:' + e(x.email) + '">' + A.icone('courriel', 16) + ' ' + e(x.email) + '</a>' : '') + '</p>'
          + (x.activite ? '<p class="adm__ligne">Activité : ' + e(x.activite) + (x.siteActuel ? ' · Site actuel : ' + e(x.siteActuel) : '') + '</p>' : '')
          + (x.lignes && x.lignes.length ? '<ul class="adm__pieces">' + x.lignes.map(function (l) { return '<li><span>' + e(l.categorie) + '</span><strong>' + e(l.nom) + (l.quantite > 1 ? ' × ' + l.quantite : '') + '</strong></li>'; }).join('') + '</ul>' : '')
          + (x.bilan ? '<p class="adm__ligne">' + e(x.bilan) + '</p>' : '')
          + (x.message ? '<p class="adm__texte">' + e(x.message) + '</p>' : '')
          + '<footer class="adm__actions">'
          + (x.statut === 'nouvelle' ? '<button class="bouton bouton--petit bouton--signal" type="button" data-demande="traitee" data-ref="' + e(x.ref) + '">Marquer traitée</button>' : '<button class="bouton bouton--petit" type="button" data-demande="nouvelle" data-ref="' + e(x.ref) + '">Remettre à traiter</button>')
          + '<button class="adm__lien adm__lien--danger" type="button" data-demande="supprimer" data-ref="' + e(x.ref) + '">Supprimer</button></footer></article>';
      }).join('');
    }

    /* ---------- tarifs ---------- */
    function rendreTarifs() {
      var h = '<div class="adm__intro"><p class="texte">Saisissez vos prix : ils s\'affichent aussitôt sur le site. Une case vide donne « Sur devis ». Vous pouvez renommer, ajouter ou retirer des lignes.</p>'
        + '<div class="rangee"><button class="bouton bouton--signal" type="button" data-tarifs="enregistrer">Enregistrer les tarifs</button><button class="adm__lien" type="button" data-tarifs="defaut">Revenir à la grille de départ</button></div></div>';
      tarifs.forEach(function (g, gi) {
        h += '<section class="adm__groupe"><div class="adm__groupe-tete"><div class="champ"><label>Famille</label><input type="text" value="' + e(g.titre) + '" data-g="' + gi + '" data-champ="titre"></div></div><div class="adm__lignes">';
        g.lignes.forEach(function (l, li) {
          h += '<div class="adm__tarif">'
            + '<div class="champ adm__tarif-nom"><label>Prestation</label><input type="text" value="' + e(l.nom) + '" data-g="' + gi + '" data-l="' + li + '" data-champ="nom"></div>'
            + '<div class="champ adm__tarif-mode"><label>Type</label><select data-g="' + gi + '" data-l="' + li + '" data-champ="mode">' + Object.keys(MODES).map(function (m) { return '<option value="' + m + '"' + (m === l.mode ? ' selected' : '') + '>' + MODES[m] + '</option>'; }).join('') + '</select></div>'
            + '<div class="champ adm__tarif-prix"><label>Prix en €</label><input type="number" inputmode="decimal" min="0" step="0.5" value="' + (l.prix === null || l.prix === undefined ? '' : l.prix) + '" placeholder="Sur devis" data-g="' + gi + '" data-l="' + li + '" data-champ="prix"' + (l.mode === 'devis' ? ' disabled' : '') + '></div>'
            + '<div class="champ adm__tarif-detail"><label>Précision affichée dessous</label><textarea rows="2" data-g="' + gi + '" data-l="' + li + '" data-champ="detail">' + e(l.detail || '') + '</textarea></div>'
            + '<button class="adm__retirer" type="button" data-retirer-ligne="' + gi + ':' + li + '" aria-label="Retirer la ligne ' + e(l.nom) + '">' + A.icone('corbeille', 18) + '</button></div>';
        });
        h += '</div><button class="adm__lien" type="button" data-ajouter-ligne="' + gi + '">' + A.icone('plus', 16) + ' Ajouter une ligne</button></section>';
      });
      return h + '<div class="adm__pied"><button class="bouton bouton--signal" type="button" data-tarifs="enregistrer">Enregistrer les tarifs</button></div>';
    }
    function lireTarifs() {
      Array.prototype.forEach.call(vue.querySelectorAll('[data-champ]'), function (champ) {
        if (!champ.hasAttribute('data-g')) { return; }
        var g = tarifs[+champ.getAttribute('data-g')];
        if (!g) { return; }
        var nom = champ.getAttribute('data-champ');
        if (!champ.hasAttribute('data-l')) { g[nom] = champ.value; return; }
        var l = g.lignes[+champ.getAttribute('data-l')];
        if (!l) { return; }
        l[nom] = nom === 'prix' ? (champ.value === '' ? null : +String(champ.value).replace(',', '.')) : champ.value;
      });
    }

    /* ---------- prix des composants ---------- */
    function rendreComposants() {
      var nb = Object.keys(prix).filter(function (k) { return prix[k].prix; }).length;
      return '<div class="adm__intro"><p class="texte">Facultatif. Sans prix, le configurateur affiche « Sur devis » et vous chiffrez chaque demande au tarif du jour, ce qui est le plus simple. Si vous saisissez des prix, le total s\'affiche au client. Vous pouvez aussi masquer une pièce que vous ne voulez pas proposer.</p>'
        + '<div class="rangee"><button class="bouton bouton--signal" type="button" data-prix="enregistrer">Enregistrer les prix</button><span class="adm__ref">' + nb + ' prix saisis</span></div></div>'
        + '<div class="adm__outils"><div class="champ"><label for="adm-cat">Famille</label><select id="adm-cat" data-cat-composants>' + init.categories.map(function (c) { return '<option value="' + c.id + '"' + (c.id === catComposants ? ' selected' : '') + '>' + e(c.pluriel) + '</option>'; }).join('') + '</select></div>'
        + '<div class="champ adm__recherche"><label for="adm-rech">Rechercher</label><input id="adm-rech" type="search" value="' + e(rechercheComposants) + '" data-recherche-composants placeholder="Nom du modèle"></div></div>'
        + '<div data-liste-composants><p class="adm__attente">Chargement…</p></div>';
    }
    function chargerComposants() {
      var voulue = catComposants;
      fetch(A.base + 'ressources/catalogue/' + voulue + '.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }).then(function (liste) {
        var puces = fetch(A.base + 'ressources/catalogue/gpu-puces.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
        return (voulue === 'gpu' ? puces : Promise.resolve([])).then(function () { return liste; });
      }).then(function (liste) {
        if (voulue !== catComposants) { return; }
        listeComposants = liste.map(function (c) { return { id: c.id, nom: A.moteur ? A.moteur.libelle(voulue, c) : ((c.marque || '') + ' ' + c.nom) }; });
        afficherComposants();
      });
    }
    function afficherComposants() {
      var zone = vue.querySelector('[data-liste-composants]');
      if (!zone) { return; }
      var mots = rechercheComposants.toLowerCase().split(/\s+/).filter(Boolean);
      var liste = listeComposants.filter(function (c) { var n = c.nom.toLowerCase(); return mots.every(function (m) { return n.indexOf(m) !== -1; }); });
      zone.innerHTML = '<p class="adm__ref" style="margin-bottom:10px">' + liste.length + ' modèles</p><div class="adm__table"><table><thead><tr><th scope="col">Modèle</th><th scope="col">Prix en €</th><th scope="col">Masquer</th></tr></thead><tbody>'
        + liste.slice(0, 250).map(function (c) {
          var cle = catComposants + ':' + c.id, p = prix[cle] || {};
          return '<tr><th scope="row">' + e(c.nom) + '</th><td><input type="number" inputmode="decimal" min="0" step="0.01" value="' + (p.prix ? p.prix : '') + '" data-prix-cle="' + e(cle) + '" aria-label="Prix de ' + e(c.nom) + '"></td>'
            + '<td><input type="checkbox" data-masque-cle="' + e(cle) + '"' + (p.masque ? ' checked' : '') + ' aria-label="Masquer ' + e(c.nom) + '"></td></tr>';
        }).join('') + '</tbody></table></div>' + (liste.length > 250 ? '<p class="adm__ref">Affinez la recherche pour voir les ' + (liste.length - 250) + ' autres.</p>' : '');
    }

    /* ---------- réglages ---------- */
    function champ(chemin, titre, valeur, type, aide) {
      return '<div class="champ"><label for="r-' + chemin + '">' + titre + '</label><input id="r-' + chemin + '" type="' + (type || 'text') + '" value="' + e(valeur === null || valeur === undefined ? '' : valeur) + '" data-reglage="' + chemin + '">' + (aide ? '<p class="champ__aide">' + aide + '</p>' : '') + '</div>';
    }
    function rendreReglages() {
      var r = reglages, en = r.entreprise, res = r.reservation;
      var h = '';
      if (d.manques.length) {
        h += '<div class="adm__manques"><p class="libelle">À compléter avant la mise en ligne</p><ul class="liste-bits liste-bits--signal">' + d.manques.map(function (m) { return '<li>' + e(m.texte) + '</li>'; }).join('') + '</ul></div>';
      }
      h += '<form data-form="reglages" class="adm__reglages">'
        + '<section class="adm__groupe"><h2 class="adm__sous-titre">Votre entreprise</h2><div class="grille-champs">'
        + champ('entreprise.nom', 'Nom affiché sur le site', en.nom) + champ('entreprise.lettreLogo', 'Initiale du logo', en.lettreLogo, 'text', 'Les huit cases du logo écrivent cette lettre en binaire.')
        + champ('entreprise.telephone', 'Téléphone', en.telephone, 'tel') + champ('entreprise.email', 'E-mail de contact', en.email, 'email')
        + champ('entreprise.adresse', 'Adresse de l\'atelier', en.adresse, 'text', 'Envoyée au client dans l\'e-mail de confirmation.') + champ('entreprise.codePostal', 'Code postal', en.codePostal)
        + champ('entreprise.ville', 'Ville', en.ville) + champ('entreprise.departement', 'Département', en.departement)
        + '</div><label class="case"><input type="checkbox" data-reglage="entreprise.afficherAdresse"' + (en.afficherAdresse ? ' checked' : '') + '><span>Afficher l\'adresse exacte sur le site. Décochez si vous recevez chez vous et préférez ne la donner qu\'aux clients qui ont réservé.</span></label></section>'

        + '<section class="adm__groupe"><h2 class="adm__sous-titre">Mentions légales</h2><div class="grille-champs">'
        + champ('entreprise.responsable', 'Nom du responsable', en.responsable) + champ('entreprise.statut', 'Statut', en.statut, 'text', 'Par exemple : entrepreneur individuel, EURL, SASU.')
        + champ('entreprise.siret', 'SIRET', en.siret) + champ('site.url', 'Adresse du site', r.site.url, 'url', 'Par exemple https://www.votre-domaine.fr')
        + champ('hebergeur.nom', 'Hébergeur du site', r.hebergeur.nom) + champ('hebergeur.adresse', 'Adresse de l\'hébergeur', r.hebergeur.adresse)
        + '</div><label class="case"><input type="checkbox" data-reglage="entreprise.tvaNonApplicable"' + (en.tvaNonApplicable ? ' checked' : '') + '><span>Je suis en franchise de TVA (micro-entreprise). La mention « TVA non applicable, article 293 B du CGI » s\'affiche sous les prix.</span></label></section>'

        + '<section class="adm__groupe"><h2 class="adm__sous-titre">Horaires de dépôt</h2><p class="texte">Deux plages par jour au plus. Laissez vide pour un jour fermé. Les créneaux proposés aux clients en découlent.</p><div class="adm__horaires">'
        + JOURS.map(function (j) {
          var plages = r.horaires[j[0]] || [];
          return '<div class="adm__horaire"><span>' + j[1] + '</span>' + [0, 1].map(function (i) {
            var p = plages[i] || ['', ''];
            return '<span class="adm__plage"><input type="time" value="' + p[0] + '" data-horaire="' + j[0] + ':' + i + ':0" aria-label="' + j[1] + ', début de la plage ' + (i + 1) + '"><i>à</i><input type="time" value="' + p[1] + '" data-horaire="' + j[0] + ':' + i + ':1" aria-label="' + j[1] + ', fin de la plage ' + (i + 1) + '"></span>';
          }).join('') + '</div>';
        }).join('') + '</div></section>'

        + '<section class="adm__groupe"><h2 class="adm__sous-titre">Réservation en ligne</h2><div class="grille-champs">'
        + '<div class="champ"><label for="r-duree">Durée d\'un créneau</label><select id="r-duree" data-reglage="reservation.dureeCreneau">' + [15, 20, 30, 45, 60, 90, 120].map(function (n) { return '<option value="' + n + '"' + (n === +res.dureeCreneau ? ' selected' : '') + '>' + n + ' minutes</option>'; }).join('') + '</select></div>'
        + champ('reservation.placesParCreneau', 'Dépôts possibles en même temps', res.placesParCreneau, 'number')
        + champ('reservation.delaiMiniHeures', 'Délai minimal avant un dépôt (heures)', res.delaiMiniHeures, 'number', 'Évite qu\'on réserve pour dans dix minutes.')
        + champ('reservation.horizonJours', 'Agenda ouvert sur (jours)', res.horizonJours, 'number')
        + '</div><label class="case"><input type="checkbox" data-reglage="reservation.fermeJoursFeries"' + (res.fermeJoursFeries ? ' checked' : '') + '><span>Fermé les jours fériés.</span></label>'
        + '<h3 class="adm__petit-titre">Congés et fermetures</h3><div data-fermetures>' + (res.fermetures || []).map(ligneFermeture).join('') + '</div><button class="adm__lien" type="button" data-ajouter="fermeture">' + A.icone('plus', 16) + ' Ajouter une période de fermeture</button></section>'

        + '<section class="adm__groupe"><h2 class="adm__sous-titre">E-mails</h2><div class="grille-champs">'
        + champ('notifications.email', 'Adresse qui reçoit les réservations', r.notifications.email, 'email', 'Vide : l\'e-mail de contact est utilisé.')
        + champ('notifications.expediteur', 'Adresse d\'expédition', r.notifications.expediteur, 'email', 'Idéalement une adresse de votre nom de domaine. Vide : ' + e(d.expediteur || 'automatique') + '.')
        + '</div><button class="adm__lien" type="button" data-action="essai-courriel">' + A.icone('courriel', 16) + ' M\'envoyer un e-mail d\'essai</button></section>'

        + '<section class="adm__groupe"><h2 class="adm__sous-titre">Communes proches</h2><p class="texte">Affichées sur l\'accueil et la page Contact, avec le temps de route.</p><div data-zone>' + (r.zone || []).map(ligneZone).join('') + '</div><button class="adm__lien" type="button" data-ajouter="commune">' + A.icone('plus', 16) + ' Ajouter une commune</button></section>'

        + '<div class="adm__pied"><button class="bouton bouton--signal" type="submit">Enregistrer les réglages</button></div></form>';

      if (!demo) {
        h += '<form data-form="mot-de-passe" class="adm__groupe adm__reglages"><h2 class="adm__sous-titre">Mot de passe</h2><div class="grille-champs"><div class="champ"><label for="mdp-a">Mot de passe actuel</label><input id="mdp-a" name="ancien" type="password" autocomplete="current-password" required></div>'
          + '<div class="champ"><label for="mdp-n">Nouveau mot de passe</label><input id="mdp-n" name="nouveau" type="password" autocomplete="new-password" minlength="10" required></div></div><div><button class="bouton bouton--petit" type="submit">Changer le mot de passe</button></div></form>';
      }
      return h;
    }
    function ligneFermeture(f) {
      return '<div class="adm__rangee" data-ligne="fermeture"><div class="champ"><label>Du</label><input type="date" data-f="du" value="' + e(f.du || '') + '"></div><div class="champ"><label>Au</label><input type="date" data-f="au" value="' + e(f.au || '') + '"></div>'
        + '<div class="champ adm__rangee-large"><label>Motif affiché</label><input type="text" data-f="motif" value="' + e(f.motif || '') + '" placeholder="Congés"></div><button class="adm__retirer" type="button" data-retirer aria-label="Retirer cette fermeture">' + A.icone('corbeille', 18) + '</button></div>';
    }
    function ligneZone(c) {
      return '<div class="adm__rangee" data-ligne="commune"><div class="champ adm__rangee-large"><label>Commune</label><input type="text" data-f="nom" value="' + e(c.nom || '') + '"></div><div class="champ"><label>Minutes de route</label><input type="number" min="0" max="180" data-f="minutes" value="' + e(c.minutes || '') + '"></div>'
        + '<button class="adm__retirer" type="button" data-retirer aria-label="Retirer cette commune">' + A.icone('corbeille', 18) + '</button></div>';
    }
    function lireReglages() {
      var r = clone(reglages);
      Array.prototype.forEach.call(vue.querySelectorAll('[data-reglage]'), function (c) {
        var chemin = c.getAttribute('data-reglage').split('.'), cible = r;
        for (var i = 0; i < chemin.length - 1; i++) { cible = cible[chemin[i]] = cible[chemin[i]] || {}; }
        cible[chemin[chemin.length - 1]] = c.type === 'checkbox' ? c.checked : (c.type === 'number' || c.tagName === 'SELECT' ? +c.value : c.value.trim());
      });
      var horaires = {};
      JOURS.forEach(function (j) { horaires[j[0]] = [[null, null], [null, null]]; });
      Array.prototype.forEach.call(vue.querySelectorAll('[data-horaire]'), function (c) { var p = c.getAttribute('data-horaire').split(':'); horaires[p[0]][+p[1]][+p[2]] = c.value; });
      JOURS.forEach(function (j) { horaires[j[0]] = horaires[j[0]].filter(function (p) { return p[0] && p[1] && p[0] < p[1]; }); });
      r.horaires = horaires;
      var lignes = function (type) {
        return Array.prototype.map.call(vue.querySelectorAll('[data-ligne="' + type + '"]'), function (ligne) {
          var o = {};
          Array.prototype.forEach.call(ligne.querySelectorAll('[data-f]'), function (c) { o[c.getAttribute('data-f')] = c.type === 'number' ? +c.value : c.value.trim(); });
          return o;
        });
      };
      r.reservation.fermetures = lignes('fermeture').filter(function (f) { return f.du && f.au; });
      r.zone = lignes('commune').filter(function (c) { return c.nom; });
      return r;
    }

    /* ---------- événements ---------- */
    bloc.addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b) { return; }
      if (b.getAttribute('data-action') === 'deconnexion') { appel('admin-deconnexion', {}).then(function () { A.jeton = null; vueConnexion('Vous êtes déconnecté.'); }); return; }
      if (b.hasAttribute('data-onglet')) {
        if (onglet === 'tarifs') { lireTarifs(); }
        if (onglet === 'reglages' && vue.querySelector('[data-form="reglages"]')) { reglages = lireReglages(); }
        onglet = b.getAttribute('data-onglet'); annonce = null; rendre(); return;
      }
      if (b.hasAttribute('data-filtre')) { filtre = b.getAttribute('data-filtre'); rendre(); return; }

      if (b.hasAttribute('data-geste')) {
        var geste = b.getAttribute('data-geste'), carte = b.closest('.adm__carte');
        if ((geste === 'supprimer' || geste === 'annuler') && b.getAttribute('data-arme') !== '1' && !carte.classList.contains('adm__carte--blocage')) {
          b.setAttribute('data-arme', '1'); b.textContent = geste === 'annuler' ? 'Confirmer l\'annulation' : 'Confirmer la suppression'; return;
        }
        var corps = { ref: b.getAttribute('data-ref'), geste: geste };
        var prevenir = carte.querySelector('[data-prevenir]');
        corps.prevenir = !!(prevenir && prevenir.checked);
        if (geste === 'noter') { corps.note = carte.querySelector('[data-note]').value; }
        if (geste === 'deplacer') { corps.date = carte.querySelector('[data-date]').value; corps.heure = carte.querySelector('[data-heure]').value; }
        b.disabled = true;
        appel('admin-reservation', corps).then(function (rep) {
          if (!rep.ok) { b.disabled = false; dire(rep.erreur || 'Action impossible.', 'erreur'); return; }
          annonce = { type: 'ok', texte: { confirmer: 'Réservation confirmée', terminer: 'Réservation marquée terminée', annuler: 'Réservation annulée, le créneau est de nouveau libre', rouvrir: 'Réservation rouverte', noter: 'Note enregistrée', deplacer: 'Réservation déplacée', supprimer: 'Supprimé' }[geste]
            + (rep.prevenu ? '. Le client a été prévenu par e-mail.' : '.') };
          charger(true);
        });
        return;
      }
      if (b.hasAttribute('data-demande')) {
        var quoi = b.getAttribute('data-demande');
        if (quoi === 'supprimer' && b.getAttribute('data-arme') !== '1') { b.setAttribute('data-arme', '1'); b.textContent = 'Confirmer la suppression'; return; }
        appel('admin-demande', quoi === 'supprimer' ? { ref: b.getAttribute('data-ref'), geste: 'supprimer' } : { ref: b.getAttribute('data-ref'), statut: quoi }).then(function (rep) {
          if (rep.ok) { charger(); } else { dire(rep.erreur || 'Action impossible.', 'erreur'); }
        });
        return;
      }

      if (b.hasAttribute('data-ajouter-ligne')) { lireTarifs(); tarifs[+b.getAttribute('data-ajouter-ligne')].lignes.push({ id: '', nom: 'Nouvelle prestation', detail: '', prix: null, mode: 'fixe' }); rendre(); return; }
      if (b.hasAttribute('data-retirer-ligne')) { lireTarifs(); var pos = b.getAttribute('data-retirer-ligne').split(':'); tarifs[+pos[0]].lignes.splice(+pos[1], 1); rendre(); return; }
      if (b.hasAttribute('data-tarifs')) {
        if (b.getAttribute('data-tarifs') === 'defaut') {
          if (b.getAttribute('data-arme') !== '1') { b.setAttribute('data-arme', '1'); b.textContent = 'Confirmer : vos prix seront effacés'; return; }
          appel('admin-tarifs', { defaut: true }).then(function (rep) { if (rep.ok) { annonce = { type: 'ok', texte: 'Grille de départ rétablie.' }; charger(true); } });
          return;
        }
        lireTarifs();
        appel('admin-tarifs', { tarifs: tarifs }).then(function (rep) {
          if (!rep.ok) { dire(rep.erreur || 'Enregistrement impossible.', 'erreur'); return; }
          annonce = { type: 'ok', texte: 'Tarifs enregistrés. Ils sont en ligne.' }; charger(true);
        });
        return;
      }
      if (b.hasAttribute('data-prix')) {
        appel('admin-prix', { prix: prix }).then(function (rep) {
          if (!rep.ok) { dire(rep.erreur || 'Enregistrement impossible.', 'erreur'); return; }
          annonce = { type: 'ok', texte: 'Prix des composants enregistrés.' }; charger(true);
        });
        return;
      }
      if (b.getAttribute('data-ajouter') === 'fermeture') { vue.querySelector('[data-fermetures]').insertAdjacentHTML('beforeend', ligneFermeture({})); return; }
      if (b.getAttribute('data-ajouter') === 'commune') { vue.querySelector('[data-zone]').insertAdjacentHTML('beforeend', ligneZone({})); return; }
      if (b.hasAttribute('data-retirer')) { b.closest('[data-ligne]').remove(); return; }
      if (b.getAttribute('data-action') === 'essai-courriel') {
        appel('admin-essai-courriel', {}).then(function (rep) { dire(rep.ok ? 'E-mail d\'essai envoyé à ' + rep.vers + '. Regardez aussi dans les indésirables.' : (rep.erreur || 'L\'envoi a échoué : vérifiez l\'adresse d\'expédition.'), rep.ok ? 'ok' : 'erreur'); });
      }
    });

    bloc.addEventListener('change', function (ev) {
      var t = ev.target;
      if (t.hasAttribute('data-cat-composants')) { catComposants = t.value; rechercheComposants = ''; rendre(); }
      if (t.hasAttribute('data-prix-cle')) { var k = t.getAttribute('data-prix-cle'); prix[k] = prix[k] || {}; prix[k].prix = t.value === '' ? null : +t.value; }
      if (t.hasAttribute('data-masque-cle')) { var k2 = t.getAttribute('data-masque-cle'); prix[k2] = prix[k2] || {}; prix[k2].masque = t.checked; }
      if (t.getAttribute('data-champ') === 'mode') { lireTarifs(); rendre(); }
    });
    var minuterie = null;
    bloc.addEventListener('input', function (ev) {
      if (!ev.target.hasAttribute('data-recherche-composants')) { return; }
      rechercheComposants = ev.target.value;
      window.clearTimeout(minuterie);
      minuterie = window.setTimeout(afficherComposants, 200);
    });

    bloc.addEventListener('submit', function (ev) {
      var f = ev.target, type = f.getAttribute('data-form');
      if (!type) { return; }
      ev.preventDefault();
      var erreur = f.querySelector('[data-erreur]');
      var montrer = function (texte) { if (erreur) { erreur.hidden = !texte; erreur.textContent = texte || ''; } else if (texte) { dire(texte, 'erreur'); } };
      if (type === 'installer') {
        if (f.mdp1.value.length < 10) { montrer('Dix caractères au moins.'); return; }
        if (f.mdp1.value !== f.mdp2.value) { montrer('Les deux saisies ne sont pas identiques.'); return; }
        A.api('admin-installer', { corps: { motDePasse: f.mdp1.value } }).then(function (rep) { if (rep.ok) { A.jeton = rep.jeton; charger(); } else { montrer(rep.erreur); } });
      }
      if (type === 'connexion') {
        A.api('admin-connexion', { corps: { motDePasse: f.mdp.value } }).then(function (rep) { if (rep.ok) { A.jeton = rep.jeton; charger(); } else { montrer(rep.erreur || 'Connexion impossible.'); } });
      }
      if (type === 'bloquer') {
        appel('admin-bloquer', { date: f.date.value, heure: f.heure.value }).then(function (rep) {
          if (rep.ok) { annonce = { type: 'ok', texte: 'Créneau rendu indisponible.' }; charger(true); } else { dire(rep.erreur || 'Impossible de bloquer ce créneau.', 'erreur'); }
        });
      }
      if (type === 'reglages') {
        appel('admin-reglages', { reglages: lireReglages() }).then(function (rep) {
          if (!rep.ok) { dire(rep.erreur || 'Enregistrement impossible.', 'erreur'); return; }
          annonce = { type: 'ok', texte: 'Réglages enregistrés.' }; charger(true);
        });
      }
      if (type === 'mot-de-passe') {
        appel('admin-mot-de-passe', { ancien: f.ancien.value, nouveau: f.nouveau.value }).then(function (rep) { dire(rep.ok ? 'Mot de passe changé.' : (rep.erreur || 'Changement impossible.'), rep.ok ? 'ok' : 'erreur'); if (rep.ok) { f.reset(); } });
      }
    });

    demarrer();
  };
})();
