<?php
require dirname(__DIR__) . '/inc/init.php';

$e = reglages()['entreprise'];
page_debut([
    'id' => 'services',
    'titre' => 'Dépannage, nettoyage et upgrade de PC',
    'description' => 'Dépannage de PC fixes et portables, nettoyage avec pâte thermique, upgrade SSD, mémoire et carte graphique, installation de Windows. Atelier à ' . $e['ville'] . ', sur rendez-vous, devis avant intervention.',
]);

$fiches = [
    [
        'id' => 'depannage', 'groupe' => 'depannage', 'photo' => '3d/piece-carte-mere', 'prestation' => 'depannage',
        'libelle' => 'Dépannage', 'titre' => 'Trouver la panne, puis la réparer',
        'chapeau' => 'Un PC en panne a toujours une cause précise. On la cherche méthodiquement, on vous annonce le prix, et on ne remplace que ce qui doit l\'être.',
        'quand' => [
            'Le PC ne s\'allume plus, ou s\'éteint tout seul',
            'Écran bleu, redémarrages en boucle, messages d\'erreur',
            'Windows ne démarre plus après une mise à jour ou une coupure de courant',
            'Fenêtres de publicité, navigateur détourné, antivirus qui s\'affole',
            'Un disque qui claque, qui rame ou qui n\'est plus reconnu',
        ],
        'etapes' => [
            'On reproduit la panne et on lit les rapports d\'erreur de Windows',
            'On teste la mémoire, le stockage, l\'alimentation et les températures',
            'On isole la pièce ou le logiciel en cause, en la remplaçant par du matériel d\'essai',
            'On vous envoie un devis : ce qu\'il faut faire, le prix, le délai',
            'Après votre accord, on répare, on teste en charge et on vous explique',
        ],
        'note' => 'Si vos fichiers comptent, dites-le dès le dépôt. On commence alors par les mettre à l\'abri, avant toute intervention sur le disque.',
    ],
    [
        'id' => 'nettoyage', 'groupe' => 'nettoyage', 'photo' => '3d/piece-ventilateur', 'prestation' => 'nettoyage',
        'libelle' => 'Nettoyage et entretien', 'titre' => 'Un PC qui respire dure plus longtemps',
        'chapeau' => 'La poussière colmate les radiateurs, la pâte thermique sèche. Résultat : ça chauffe, ça souffle, ça ralentit. Une heure d\'entretien règle souvent le problème pour plusieurs années.',
        'quand' => [
            'Les ventilateurs soufflent fort, même quand vous ne faites rien',
            'Le PC ralentit ou s\'éteint en plein jeu',
            'Il n\'a jamais été ouvert depuis deux ou trois ans',
            'Il est posé au sol, ou vous avez des animaux',
        ],
        'etapes' => [
            'Dépose des panneaux, des filtres et du ventirad',
            'Dépoussiérage complet, ventilateur par ventilateur, radiateur par radiateur',
            'Retrait de l\'ancienne pâte thermique et pose d\'une pâte neuve',
            'Remontage et rangement des câbles qui gênent le passage de l\'air',
            'Relevé des températures au repos et en charge, avant et après',
        ],
        'note' => 'Sur un portable, le nettoyage impose un démontage complet de la coque. C\'est plus long que sur un PC fixe, et c\'est précisément là qu\'il est le plus utile.',
    ],
    [
        'id' => 'upgrade', 'groupe' => 'upgrade', 'photo' => '3d/piece-memoire', 'prestation' => 'upgrade',
        'libelle' => 'Upgrade', 'titre' => 'Changer une pièce plutôt que tout le PC',
        'chapeau' => 'Une machine saine mais poussive n\'a souvent besoin que d\'une pièce. On vous dit laquelle rapportera le plus, et lesquelles ne serviraient à rien.',
        'quand' => [
            'Le PC démarre en plusieurs minutes : il tourne encore sur un disque dur',
            'Vous manquez de place pour vos jeux et vos fichiers',
            'Les jeux récents réclament une carte graphique plus costaude',
            'Trop d\'onglets ou de logiciels ouverts et tout se fige',
        ],
        'etapes' => [
            'On relève votre configuration exacte : carte mère, alimentation, place dans le boîtier',
            'On vous dit ce qui apportera le plus pour votre budget',
            'On vérifie la compatibilité : socket, type de mémoire, connecteurs, longueur de la carte',
            'On pose la pièce, on met à jour le BIOS et les pilotes',
            'On teste en charge et on vous rend l\'ancienne pièce',
        ],
        'note' => 'Vous avez une carte mère AM4 avec un Ryzen de 2017 à 2020 ? Après une mise à jour du BIOS, un Ryzen 7 5700X3D se pose à la place sans changer ni la carte mère ni la mémoire. Difficile de faire plus rentable.',
    ],
    [
        'id' => 'installation', 'groupe' => 'montage', 'photo' => '3d/piece-stockage', 'prestation' => 'installation',
        'libelle' => 'Installation et réglages', 'titre' => 'Un PC prêt à servir, pas une boîte à déballer',
        'chapeau' => 'PC neuf à mettre en route, Windows à repartir de zéro, fichiers à transférer depuis l\'ancienne machine : vous repartez avec un poste réglé et vos affaires à leur place.',
        'quand' => [
            'Vous venez d\'acheter un PC et vous voulez qu\'il soit prêt',
            'Vous changez de machine et tenez à retrouver vos fichiers',
            'Windows a besoin d\'une remise à zéro propre',
            'Imprimante, messagerie, sauvegarde : rien n\'est réglé',
        ],
        'etapes' => [
            'Installation propre de Windows, pilotes à jour',
            'Retrait des logiciels préinstallés qui ralentissent la machine',
            'Transfert de vos documents, photos, favoris et mots de passe enregistrés',
            'Mise en place d\'une sauvegarde automatique si vous le souhaitez',
            'À la restitution, on vous montre les quelques gestes utiles',
        ],
        'note' => 'Le montage d\'un PC complet a sa propre page, avec le configurateur et nos configurations conseillées.',
        'lienNote' => ['pc-sur-mesure/', 'Voir le montage de PC sur mesure'],
    ],
];
?>
<main id="contenu" data-page="services">

  <section class="tete-page<?= tete_classe('3d/gros-plan-bas') ?>">
    <?= tete_fond('3d/gros-plan-bas', false, '80% 60%') ?>
    <div class="conteneur tete-page__grille">
      <div>
        <p class="libelle">Services</p>
        <h1 class="titre-1">Dépannage, entretien, upgrade</h1>
      </div>
      <div>
        <p class="chapeau">Tout se fait à l'atelier de <?= e($e['ville']) ?>, sur rendez-vous. Vous déposez la machine, on diagnostique, vous recevez un devis, et rien ne commence sans votre accord.</p>
        <nav class="sommaire" aria-label="Dans cette page">
<?php foreach ($fiches as $f): ?>
          <a href="#<?= e($f['id']) ?>" data-ancre-locale="<?= e($f['id']) ?>"><?= e($f['libelle']) ?></a>
<?php endforeach; ?>
        </nav>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="conteneur">
<?php foreach ($fiches as $f):
    $groupe = groupe_tarifs($f['groupe']); ?>
      <article class="fiche-service" id="<?= e($f['id']) ?>">
        <div class="fiche-service__tete">
          <p class="libelle"><?= e($f['libelle']) ?></p>
          <h2 class="titre-2"><?= e($f['titre']) ?></h2>
          <p class="chapeau"><?= e($f['chapeau']) ?></p>
          <a class="bouton bouton--signal" <?= lien('reservation/', '', ['prestation' => $f['prestation']]) ?>>Réserver un dépôt <?= icone('fleche', 18) ?></a>
<?php if (isset(lire_json_images()[$f['photo']])): ?>
          <figure class="fiche-service__photo"><?= image($f['photo'], lire_json_images()[$f['photo']]['alt'] ?? '', ['tailles' => '(max-width: 900px) 100vw, 40vw', 'largeurs' => [640, 1024]]) ?></figure>
<?php endif; ?>
        </div>
        <div class="fiche-service__corps">
          <div class="fiche-service__bloc">
            <h3>Quand venir nous voir</h3>
            <ul class="liste-bits liste-bits--signal">
<?php foreach ($f['quand'] as $ligne): ?>
              <li><?= e($ligne) ?></li>
<?php endforeach; ?>
            </ul>
          </div>
          <div class="fiche-service__bloc">
            <h3>Ce qu'on fait</h3>
            <ol class="pas">
<?php foreach ($f['etapes'] as $ligne): ?>
              <li><?= e($ligne) ?></li>
<?php endforeach; ?>
            </ol>
          </div>
<?php if ($groupe): ?>
          <div class="fiche-service__bloc">
            <h3>Tarifs</h3>
            <?= tableau_tarifs($groupe) ?>
            <p class="mention"><?= e(mention_prix()) ?></p>
          </div>
<?php endif; ?>
          <p class="note-marge"><?= e($f['note']) ?><?php if (!empty($f['lienNote'])): ?> <a <?= lien($f['lienNote'][0]) ?>><?= e($f['lienNote'][1]) ?></a>.<?php endif; ?></p>
        </div>
      </article>
<?php endforeach; ?>
    </div>
  </section>

  <?= bandeau_final('Une panne, un doute, un projet ?', 'Réservez un créneau de dépôt. On regarde la machine ensemble et on vous dit franchement ce qui vaut la peine d\'être fait.') ?>

</main>
<?php
page_fin();
