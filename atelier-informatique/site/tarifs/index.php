<?php
require dirname(__DIR__) . '/inc/init.php';

$e = reglages()['entreprise'];
page_debut([
    'id' => 'tarifs',
    'titre' => 'Tarifs',
    'description' => 'Grille de tarifs de l\'atelier : diagnostic, dépannage, nettoyage, pâte thermique, pose de SSD, montage de PC, création de sites web. Devis gratuit avant toute intervention.',
]);

$liens = [
    'depannage' => ['services/', 'depannage', 'Le détail du dépannage'],
    'nettoyage' => ['services/', 'nettoyage', 'Le détail du nettoyage'],
    'upgrade' => ['services/', 'upgrade', 'Le détail des upgrades'],
    'montage' => ['pc-sur-mesure/', '', 'Le montage de PC sur mesure'],
    'sites' => ['sites-web/', '', 'La création de sites web'],
];
$intros = [
    'depannage' => 'Le diagnostic vient toujours en premier : il dit ce qui est en panne et combien coûtera la réparation.',
    'nettoyage' => 'À prévoir tous les deux ou trois ans, plus souvent si le PC est au sol ou si vous avez des animaux.',
    'upgrade' => 'Le prix couvre la pose, les réglages et les tests. La pièce elle-même figure à part sur le devis.',
    'montage' => 'Vous apportez les pièces ou on les commande pour vous : la main-d\'œuvre est la même.',
    'sites' => 'Chaque site est différent : ces prix donnent un ordre de grandeur, le devis précise le reste.',
];
?>
<main id="contenu" data-page="tarifs">

  <section class="tete-page<?= tete_classe('3d/tour-noire-large') ?>">
    <?= tete_fond('3d/tour-noire-large', false, '100% 46%') ?>
    <div class="conteneur tete-page__grille">
      <div>
        <p class="libelle">Tarifs</p>
        <h1 class="titre-1">Le prix avant le travail</h1>
      </div>
      <div class="pile">
        <p class="chapeau"><?= tarifs_renseignes() ? 'Voici ce que coûte la main-d\'œuvre. Pour tout le reste, vous' : 'Chaque intervention est chiffrée avant d\'être faite : vous' ?> recevez un devis que vous acceptez ou non. Aucune intervention ne démarre avant.</p>
        <p class="mention"><?= e(mention_prix()) ?></p>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="conteneur">
<?php foreach (tarifs() as $groupe):
    $lienGroupe = $liens[$groupe['id']] ?? null; ?>
      <div class="tarifs-groupe" id="<?= e($groupe['id']) ?>">
        <div class="tarifs-groupe__tete">
          <h2 class="titre-3"><?= e($groupe['titre']) ?></h2>
<?php if (isset($intros[$groupe['id']])): ?>
          <p class="texte"><?= e($intros[$groupe['id']]) ?></p>
<?php endif; ?>
<?php if ($lienGroupe): ?>
          <a class="lien-fleche" <?= lien($lienGroupe[0], $lienGroupe[1]) ?>><?= e($lienGroupe[2]) ?> <?= icone('fleche', 18) ?></a>
<?php endif; ?>
        </div>
        <?= tableau_tarifs($groupe) ?>
      </div>
<?php endforeach; ?>
    </div>
  </section>

  <section class="section section--bord section--blanche">
    <div class="conteneur">
      <header class="section__tete">
        <p class="libelle">Comment lire ces prix</p>
        <h2 class="titre-2">Trois précisions utiles</h2>
      </header>
      <div class="engagements">
        <article class="engagement"><h3>« Dès » veut dire au minimum</h3><p>Certaines interventions dépendent de la machine : un portable se démonte moins vite qu'une tour. Le prix exact figure sur le devis, avant de commencer.</p></article>
        <article class="engagement"><h3>Les pièces sont à part</h3><p>SSD, mémoire, alimentation : leur prix change chaque semaine. On vous indique le tarif du jour, et vous pouvez aussi apporter les vôtres.</p></article>
        <article class="engagement"><h3>« Sur devis » n'est pas un piège</h3><p>C'est simplement qu'on ne peut pas chiffrer sans voir. Le devis est gratuit et ne vous engage à rien.</p></article>
        <article class="engagement"><h3>Composants de PC</h3><p>Pour un PC complet, composez votre machine dans le configurateur : vous recevez un devis détaillé, pièce par pièce, au prix du moment.</p><p style="margin-top:14px"><a class="lien-fleche" <?= lien('configurateur/') ?>>Ouvrir le configurateur <?= icone('fleche', 18) ?></a></p></article>
      </div>
    </div>
  </section>

  <?= bandeau_final() ?>

</main>
<?php
page_fin();
