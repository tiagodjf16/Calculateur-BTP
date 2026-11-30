<?php
require dirname(__DIR__) . '/inc/init.php';

$r = reglages();
$e = $r['entreprise'];
page_debut([
    'id' => 'contact',
    'titre' => 'Contact, horaires et accès',
    'description' => 'Contacter l\'atelier à ' . $e['ville'] . ' (' . $e['codePostal'] . ') : horaires de dépôt, accès, formulaire de contact. Réservation d\'un créneau en ligne.',
]);
?>
<main id="contenu" data-page="contact">

  <section class="tete-page<?= tete_classe('3d/tour-noire-large', true) ?>">
    <?= tete_fond('3d/tour-noire-large', true) ?>
    <div class="conteneur tete-page__grille">
      <div>
        <p class="libelle">Contact</p>
        <h1 class="titre-1">Passer, appeler, écrire</h1>
      </div>
      <p class="chapeau">Pour déposer une machine, le plus simple est de réserver un créneau en ligne. Pour une question ou un projet, écrivez-nous ici, on répond rapidement.</p>
    </div>
  </section>

  <section class="section">
    <div class="conteneur contact">
      <div class="contact__infos">
        <div class="contact__ligne">
          <?= icone('lieu', 24) ?>
          <div>
            <h3>L'atelier</h3>
            <p><?php if ($e['afficherAdresse'] && $e['adresse'] !== ''): ?><?= e($e['adresse']) ?><br><?php endif; ?><?= e($e['codePostal'] . ' ' . $e['ville']) ?>
<?php if (!($e['afficherAdresse'] && $e['adresse'] !== '')): ?>
              <small>L'atelier reçoit sur rendez-vous : l'adresse exacte vous est envoyée avec la confirmation de votre créneau.</small>
<?php endif; ?>
            </p>
          </div>
        </div>
<?php if ($e['telephone'] !== ''): ?>
        <div class="contact__ligne">
          <?= icone('telephone', 24) ?>
          <div><h3>Téléphone</h3><p><a href="<?= e(telephone_lien()) ?>"><?= e(telephone_lisible()) ?></a></p></div>
        </div>
<?php endif; ?>
<?php if ($e['email'] !== ''): ?>
        <div class="contact__ligne">
          <?= icone('courriel', 24) ?>
          <div><h3>E-mail</h3><p><a href="mailto:<?= e($e['email']) ?>"><?= e($e['email']) ?></a></p></div>
        </div>
<?php endif; ?>
        <div class="contact__ligne">
          <?= icone('horloge', 24) ?>
          <div style="min-width:0">
            <h3>Horaires de dépôt, sur rendez-vous</h3>
            <table class="horaires">
              <tbody>
<?php foreach (horaires_resumes($r) as $ligne): ?>
                <tr<?= $ligne['ferme'] ? ' class="ferme"' : '' ?>><th scope="row"><?= e($ligne['jours']) ?></th><td><?= e($ligne['heures']) ?></td></tr>
<?php endforeach; ?>
              </tbody>
            </table>
          </div>
        </div>
        <div><a class="bouton bouton--signal" <?= lien('reservation/') ?>>Réserver un dépôt <?= icone('fleche', 18) ?></a></div>
      </div>
      <div class="pile">
        <h2 class="titre-3">Nous écrire</h2>
        <?= formulaire_message('contact', 'Envoyer le message') ?>
      </div>
    </div>
  </section>

  <section class="section section--bord section--blanche" aria-labelledby="titre-acces">
    <div class="conteneur zone">
      <div>
        <p class="libelle">Accès</p>
        <h2 class="titre-2" id="titre-acces" style="margin-top:18px">D'où vient-on à l'atelier&nbsp;?</h2>
        <p class="chapeau" style="margin-top:22px"><?= e($e['ville']) ?> est sur la nationale 7, entre Montélimar et Pierrelatte, à la sortie du défilé du Rhône. Temps de route habituels, en voiture&nbsp;:</p>
        <ul class="zone__communes">
<?php foreach ($r['zone'] as $commune): ?>
          <li><span><?= e($commune['nom']) ?></span><span><?= $commune['minutes'] > 0 ? 'env. ' . (int) $commune['minutes'] . ' min' : '' ?></span></li>
<?php endforeach; ?>
        </ul>
      </div>
      <?= bloc_photo_lieu() ?>
    </div>
  </section>

</main>
<?php
page_fin();
