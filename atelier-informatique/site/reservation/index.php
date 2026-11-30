<?php
require dirname(__DIR__) . '/inc/init.php';

$r = reglages();
$e = $r['entreprise'];
page_debut([
    'id' => 'reservation',
    'titre' => 'Réserver un dépôt',
    'description' => 'Réservez en ligne un créneau pour déposer votre PC à l\'atelier de ' . $e['ville'] . ' : dépannage, nettoyage, upgrade ou montage. Gratuit, sans engagement, annulable.',
    'styles' => ['reservation.css'],
    'scripts' => ['reservation.js'],
]);
$prestations = prestations_reservables();
$appareils = appareils_reservables();
?>
<main id="contenu" data-page="reservation">

  <section class="tete-page tete-page--courte">
    <div class="conteneur tete-page__grille">
      <div>
        <p class="libelle">Réservation en ligne</p>
        <h1 class="titre-1">Réserver un dépôt</h1>
      </div>
      <p class="chapeau">Choisissez un créneau pour apporter votre machine. C'est gratuit et sans engagement : rien n'est facturé avant un devis accepté.</p>
    </div>
  </section>

  <section class="section section--serree">
    <div class="conteneur resa" data-reservation>
      <?= donnees_pour_script('donnees-reservation', ['prestations' => $prestations, 'appareils' => $appareils, 'lieu' => lieu_de_depot(), 'duree' => (int) $r['reservation']['dureeCreneau'], 'horizon' => (int) $r['reservation']['horizonJours']]) ?>

      <noscript>
        <p class="message message--info">La réservation en ligne a besoin de JavaScript. Vous pouvez aussi nous joindre<?= $e['telephone'] !== '' ? ' au ' . e(telephone_lisible()) : '' ?><?= $e['email'] !== '' ? ' ou à ' . e($e['email']) : '' ?>.</p>
      </noscript>

      <form class="resa__parcours" novalidate data-parcours>

        <fieldset class="resa__etape" data-etape="demande">
          <legend class="resa__titre"><span class="resa__rang">1</span> Votre demande</legend>
          <div class="resa__resume" data-resume hidden></div>
          <div class="resa__corps" data-corps>
            <div class="champ">
              <span class="champ__titre" id="titre-prestation">De quoi s'agit-il&nbsp;?</span>
              <div class="choix" role="radiogroup" aria-labelledby="titre-prestation">
<?php foreach ($prestations as $id => $p): ?>
                <label class="choix__carte">
                  <input type="radio" name="prestation" value="<?= e($id) ?>">
                  <span class="choix__nom"><?= e($p['nom']) ?></span>
                  <span class="choix__aide"><?= e($p['aide']) ?></span>
                </label>
<?php endforeach; ?>
              </div>
              <p class="champ__erreur" data-erreur="prestation" hidden></p>
            </div>
            <div class="champ">
              <span class="champ__titre" id="titre-appareil">Quel appareil&nbsp;?</span>
              <div class="choix choix--ligne" role="radiogroup" aria-labelledby="titre-appareil">
<?php foreach ($appareils as $id => $nom): ?>
                <label class="choix__carte choix__carte--petite">
                  <input type="radio" name="appareil" value="<?= e($id) ?>">
                  <span class="choix__nom"><?= e($nom) ?></span>
                </label>
<?php endforeach; ?>
              </div>
              <p class="champ__erreur" data-erreur="appareil" hidden></p>
            </div>
            <div class="champ">
              <label for="resa-modele">Marque et modèle <span class="champ__option">facultatif</span></label>
              <input id="resa-modele" name="modele" type="text" maxlength="80" placeholder="Asus TUF A15, tour montée en 2021…">
            </div>
            <div class="champ">
              <label for="resa-description">Que se passe-t-il&nbsp;?</label>
              <textarea id="resa-description" name="description" rows="4" maxlength="1500" placeholder="Depuis quand, dans quelles circonstances, ce que vous avez déjà essayé…"></textarea>
              <p class="champ__aide">Plus vous en dites, plus le diagnostic ira vite. Un message d'erreur exact vaut de l'or.</p>
              <p class="champ__erreur" data-erreur="description" hidden></p>
            </div>
            <div><button class="bouton bouton--plein" type="button" data-suite>Choisir le créneau <?= icone('fleche', 18) ?></button></div>
          </div>
        </fieldset>

        <fieldset class="resa__etape resa__etape--attente" data-etape="creneau">
          <legend class="resa__titre"><span class="resa__rang">2</span> Le créneau de dépôt</legend>
          <div class="resa__resume" data-resume hidden></div>
          <div class="resa__corps" data-corps hidden>
            <div class="agenda" data-agenda>
              <div class="agenda__mois">
                <div class="agenda__barre">
                  <button class="agenda__nav" type="button" data-mois="-1" aria-label="Mois précédent"><?= icone('chevron-gauche', 20) ?></button>
                  <p class="agenda__titre" data-titre-mois aria-live="polite"></p>
                  <button class="agenda__nav" type="button" data-mois="1" aria-label="Mois suivant"><?= icone('chevron-droit', 20) ?></button>
                </div>
                <div class="agenda__semaine" aria-hidden="true"><span>lun</span><span>mar</span><span>mer</span><span>jeu</span><span>ven</span><span>sam</span><span>dim</span></div>
                <div class="agenda__grille" data-jours></div>
                <ul class="agenda__legende">
                  <li><i class="agenda__puce agenda__puce--libre"></i> Créneaux libres</li>
                  <li><i class="agenda__puce agenda__puce--complet"></i> Complet</li>
                  <li><i class="agenda__puce agenda__puce--ferme"></i> Fermé</li>
                </ul>
              </div>
              <div class="agenda__heures">
                <p class="champ__titre" data-titre-jour>Choisissez un jour</p>
                <div class="agenda__creneaux" data-creneaux></div>
                <p class="champ__aide">Comptez dix minutes sur place : on regarde la machine ensemble et on note ce qui ne va pas.</p>
              </div>
            </div>
            <p class="champ__erreur" data-erreur="creneau" hidden></p>
            <div><button class="bouton bouton--plein" type="button" data-suite>Continuer <?= icone('fleche', 18) ?></button></div>
          </div>
        </fieldset>

        <fieldset class="resa__etape resa__etape--attente" data-etape="coordonnees">
          <legend class="resa__titre"><span class="resa__rang">3</span> Vos coordonnées</legend>
          <div class="resa__corps" data-corps hidden>
            <div class="grille-champs">
              <div class="champ">
                <label for="resa-nom">Nom et prénom</label>
                <input id="resa-nom" name="nom" type="text" autocomplete="name" maxlength="80">
                <p class="champ__erreur" data-erreur="nom" hidden></p>
              </div>
              <div class="champ">
                <label for="resa-telephone">Téléphone</label>
                <input id="resa-telephone" name="telephone" type="tel" autocomplete="tel" inputmode="tel" maxlength="25">
                <p class="champ__erreur" data-erreur="telephone" hidden></p>
              </div>
              <div class="champ champ--large">
                <label for="resa-email">Adresse e-mail <span class="champ__option">conseillé</span></label>
                <input id="resa-email" name="email" type="email" autocomplete="email" maxlength="120">
                <p class="champ__aide">Pour recevoir le récapitulatif et le lien qui permet d'annuler.</p>
                <p class="champ__erreur" data-erreur="email" hidden></p>
              </div>
            </div>
            <div class="piege" aria-hidden="true"><label for="resa-site">Ne pas remplir</label><input id="resa-site" name="site_web" type="text" tabindex="-1" autocomplete="off"></div>
            <label class="case"><input type="checkbox" name="accord" value="1"><span>J'accepte que ces informations servent à gérer mon rendez-vous et à me recontacter à son sujet. <a <?= lien('mentions-legales/', 'donnees') ?>>En savoir plus</a></span></label>
            <p class="champ__erreur" data-erreur="accord" hidden></p>
            <p class="message message--erreur" data-erreur="general" hidden></p>
            <div><button class="bouton bouton--signal" type="submit" data-envoyer>Confirmer ma demande de dépôt <?= icone('fleche', 18) ?></button></div>
          </div>
        </fieldset>

      </form>

      <aside class="resa__recap" aria-label="Récapitulatif" data-recap>
        <p class="libelle">Votre dépôt</p>
        <dl class="resa__fiche">
          <div><dt>Demande</dt><dd data-recap-demande>À préciser</dd></div>
          <div><dt>Quand</dt><dd data-recap-quand>À choisir</dd></div>
          <div><dt>Où</dt><dd><?= e($e['ville']) ?> (<?= e($e['codePostal']) ?>)<small><?= ($e['afficherAdresse'] && $e['adresse'] !== '') ? e($e['adresse']) : 'Adresse exacte envoyée à la confirmation' ?></small></dd></div>
        </dl>
        <ul class="liste-bits resa__rappels">
          <li>Réservation gratuite, sans engagement</li>
          <li>Devis avant toute intervention</li>
          <li>Annulable depuis le lien reçu par e-mail</li>
        </ul>
      </aside>

      <div class="resa__issue" data-issue hidden tabindex="-1"></div>
    </div>
  </section>

</main>
<?php
page_fin();
