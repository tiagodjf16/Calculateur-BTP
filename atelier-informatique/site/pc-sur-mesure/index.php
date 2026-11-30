<?php
require dirname(__DIR__) . '/inc/init.php';

$e = reglages()['entreprise'];
$configs = configs_conseillees();
$montage = groupe_tarifs('montage');
page_debut([
    'id' => 'pc-sur-mesure',
    'titre' => 'PC gaming sur mesure et configurations conseillées',
    'description' => 'Montage de PC gaming sur mesure à ' . $e['ville'] . ' : ' . count($configs) . ' configurations conseillées expliquées pièce par pièce, quel processeur avec quelle carte graphique, chemins d\'upgrade. Devis gratuit.',
    'scripts' => ['plan.js'],
]);

$duos = [
    ['cartes' => 'RTX 5060, RX 9060 XT 8 Go, Arc B580', 'pour' => '1080p réglages élevés', 'cpu' => 'Ryzen 5 5600 (DDR4) ou Ryzen 5 7500F', 'mini' => 'Core i5-12400F', 'alim' => '550 W'],
    ['cartes' => 'RTX 5060 Ti 16 Go, RX 9060 XT 16 Go', 'pour' => '1080p à fond, 1440p léger', 'cpu' => 'Ryzen 5 7500F ou Ryzen 5 9600X', 'mini' => 'Ryzen 5 5600', 'alim' => '600 à 650 W'],
    ['cartes' => 'RTX 5070, RX 9070', 'pour' => '1440p réglages élevés', 'cpu' => 'Ryzen 5 9600X ou Ryzen 7 7700X3D', 'mini' => 'Ryzen 5 7500F', 'alim' => '650 à 750 W'],
    ['cartes' => 'RTX 5070 Ti, RX 9070 XT', 'pour' => '1440p à fond, 4K avec DLSS ou FSR', 'cpu' => 'Ryzen 7 7700X3D, 7800X3D ou 9800X3D', 'mini' => 'Ryzen 5 9600X', 'alim' => '750 à 850 W'],
    ['cartes' => 'RTX 5080', 'pour' => '4K réglages élevés', 'cpu' => 'Ryzen 7 9800X3D ou 9850X3D', 'mini' => 'Ryzen 7 7700X3D', 'alim' => '850 à 1000 W'],
    ['cartes' => 'RTX 5090', 'pour' => '4K à haute fréquence', 'cpu' => 'Ryzen 7 9850X3D ou Ryzen 9 9950X3D', 'mini' => 'Ryzen 7 7800X3D', 'alim' => '1000 à 1200 W'],
];
$regles = [
    ['La carte graphique d\'abord', 'En jeu, c\'est elle qui fabrique l\'image. Comptez entre un tiers et la moitié du budget des pièces pour elle, et choisissez-la d\'après votre écran : 1080p, 1440p ou 4K.'],
    ['Un processeur à sa mesure', 'Trop faible, il bride la carte graphique et une partie de son prix est perdue. Trop fort, il attend. Le tableau ci-dessus donne le bon vis-à-vis.'],
    ['Deux barrettes, jamais une', '32 Go en deux barrettes pour jouer tranquille. Sur un Ryzen récent, de la DDR5 à 6000 MHz en CL30. En DDR4, du 3200 ou du 3600 MHz. Une barrette seule fait perdre le double canal.'],
    ['16 Go de mémoire vidéo dès le 1440p', 'Les jeux récents remplissent 8 Go dès qu\'on monte les textures. En 1080p, 8 Go passent encore. Au-dessus, visez 12 Go au minimum, 16 Go pour être tranquille plusieurs années.'],
    ['Une alimentation qui ne force pas', 'Elle doit travailler entre la moitié et les deux tiers de sa puissance en jeu. Pour une RTX 50, prenez une ATX 3.1 avec son câble 12V-2x6 d\'origine. C\'est la pièce qui protège toutes les autres.'],
    ['De l\'air qui circule', 'Une façade ajourée, trois ventilateurs au moins : deux qui aspirent devant, un qui souffle derrière. Un boîtier fermé derrière une vitre fait monter les températures et le bruit.'],
    ['Un SSD NVMe pour tout', 'Un SSD PCIe 4.0 de 1 ou 2 To suffit largement. Le PCIe 5.0 ne change rien en jeu aujourd\'hui : l\'argent est mieux placé ailleurs.'],
    ['Un refroidissement proportionné', 'Un bon ventirad double tour tient tous les processeurs de jeu, y compris les 3D V-Cache. Le watercooling de 360 mm se justifie pour les processeurs de 200 W et plus, ou pour l\'esthétique.'],
];
$upgrades = [
    ['Ryzen 5 1600, 2600 ou 3600 sur carte mère B450 ou B550', 'Un Ryzen 7 5700X3D ou 5800X3D, après mise à jour du BIOS', 'Le processeur ne bride plus une carte graphique actuelle. Carte mère et mémoire sont conservées.'],
    ['Core i3-12100F ou i5-12400F sur carte mère B660 ou B760', 'Un Core i5-14600KF, après mise à jour du BIOS', 'Nettement plus d\'images par seconde, sans changer la carte mère ni la mémoire.'],
    ['Ryzen 5 7500F ou 7600 sur socket AM5', 'Un Ryzen 7 7800X3D ou 9800X3D', 'Le haut du panier en jeu, sur la même carte mère.'],
    ['GTX 1060, GTX 1660 ou RX 580', 'Une RTX 5060 ou une RX 9060 XT 16 Go', 'Le 1080p réglages élevés dans les jeux d\'aujourd\'hui. On vérifie l\'alimentation au passage.'],
    ['RTX 2060 ou RTX 3060', 'Une RTX 5060 Ti 16 Go ou une RX 9070', 'Le passage au 1440p, avec DLSS 4 ou FSR 4.'],
    ['Un disque dur comme disque système', 'Un SSD, avec copie de Windows à l\'identique', 'Un démarrage en quelques secondes au lieu de plusieurs minutes. L\'upgrade le plus spectaculaire.'],
    ['8 Go de mémoire', 'Un kit de 16 ou 32 Go en deux barrettes', 'Fini les saccades quand le navigateur et le jeu tournent ensemble.'],
];
$lignesPieces = [
    'cpu' => 'Processeur', 'gpu' => 'Carte graphique', 'memoire' => 'Mémoire', 'carte-mere' => 'Carte mère',
    'stockage' => 'Stockage', 'refroidissement' => 'Refroidissement', 'boitier' => 'Boîtier', 'alimentation' => 'Alimentation',
];
$definitions = array_values(array_unique(array_column($configs, 'definition')));
?>
<main id="contenu" data-page="pc-sur-mesure">

  <section class="tete-page<?= tete_classe('3d/tour-blanche', true) ?>">
    <?= tete_fond('3d/tour-blanche', true) ?>
    <div class="conteneur tete-page__grille">
      <div>
        <p class="libelle">PC sur mesure</p>
        <h1 class="titre-1">Monté pour vous, pièce par pièce</h1>
      </div>
      <div class="pile">
        <p class="chapeau">Un PC monté sur mesure coûte rarement plus cher qu'une machine de grande surface, et chaque pièce y est choisie pour vos jeux, votre écran et votre budget. Voici comment on s'y prend, et ce qu'on conseille.</p>
        <div class="rangee">
          <a class="bouton bouton--signal" <?= lien('configurateur/') ?>>Ouvrir le configurateur <?= icone('fleche', 18) ?></a>
          <a class="bouton" href="#configs" data-ancre-locale="configs">Voir les configurations</a>
        </div>
      </div>
    </div>
  </section>

<?php ob_start(); ?>
          <p class="libelle">Vue éclatée</p>
          <h2 class="titre-2" id="titre-eclate">Tout ce qu'il y a dans une tour</h2>
          <p class="chapeau">Boîtier, carte mère, processeur, mémoire, carte graphique, stockage, refroidissement, alimentation, ventilateurs&nbsp;: chaque pièce a son rôle, et toutes doivent s'accorder. Faites défiler pour ouvrir la machine.</p>
          <div class="rangee">
            <a class="bouton bouton--signal" <?= lien('configurateur/') ?>>Composer la mienne <?= icone('fleche', 18) ?></a>
          </div>
<?php echo vue_eclatee(ob_get_clean(), 'titre-eclate'); ?>

  <section class="section">
    <div class="conteneur">
<?php if (isset(lire_json_images()['3d/tour-blanche-large'])): ?>
      <div class="duo-image" style="margin-bottom:clamp(32px,5vw,64px)">
        <div class="duo-image__texte">
          <p class="libelle">Le montage</p>
          <h2 class="titre-2">Ce qui est compris</h2>
          <p class="chapeau">Vous apportez les pièces ou on les commande pour vous. Dans les deux cas, la machine sort de l'atelier réglée, testée et prête à jouer.</p>
        </div>
        <figure class="duo-image__image"><?= image('3d/tour-blanche-large', lire_json_images()['3d/tour-blanche-large']['alt'], ['tailles' => '(max-width: 900px) 100vw, 50vw']) ?></figure>
      </div>
<?php else: ?>
      <header class="section__tete section__tete--large">
        <div class="pile">
          <p class="libelle">Le montage</p>
          <h2 class="titre-2">Ce qui est compris</h2>
        </div>
        <p class="chapeau">Vous apportez les pièces ou on les commande pour vous. Dans les deux cas, la machine sort de l'atelier réglée, testée et prête à jouer.</p>
      </header>
<?php endif; ?>
      <div class="engagements">
        <article class="engagement"><h3>Des pièces qui vont ensemble</h3><p>Avant toute commande, on reprend votre configuration pièce par pièce : socket, mémoire, dimensions, alimentation. Le configurateur fait un premier tri, on fait le second.</p></article>
        <article class="engagement"><h3>Un câblage rangé</h3><p>Les câbles passent derrière la carte mère, attachés, sans rien qui traîne devant les ventilateurs. C'est plus beau, et surtout ça refroidit mieux.</p></article>
        <article class="engagement"><h3>BIOS et mémoire réglés</h3><p>BIOS mis à jour, profil mémoire XMP ou EXPO activé, courbes de ventilation ajustées. Sans ces réglages, une machine neuve tourne en dessous de ce qu'elle vaut.</p></article>
        <article class="engagement"><h3>Testée en charge</h3><p>Processeur et carte graphique tournent à fond pendant qu'on relève les températures. Une machine instable ne quitte pas l'atelier.</p></article>
        <article class="engagement"><h3>Un Windows propre</h3><p>Système installé et à jour, pilotes récents, aucun logiciel publicitaire. Vous branchez, vous jouez.</p></article>
        <article class="engagement"><h3>Tout vous revient</h3><p>Boîtes, câbles en trop, notices et factures des pièces : vous repartez avec, pour faire jouer les garanties des fabricants si besoin.</p></article>
      </div>
<?php if ($montage): ?>
      <div class="tarifs-groupe" style="margin-top:clamp(40px,6vw,72px);padding-bottom:0">
        <div class="tarifs-groupe__tete">
          <p class="libelle">Tarifs du montage</p>
          <h3 class="titre-3">La main-d'œuvre</h3>
        </div>
        <div class="pile">
          <?= tableau_tarifs($montage) ?>
          <p class="mention"><?= e(mention_prix()) ?></p>
        </div>
      </div>
<?php endif; ?>
    </div>
  </section>

  <section class="section nuit plan-fond" id="configs" aria-labelledby="titre-configs">
    <div class="conteneur">
      <header class="section__tete section__tete--large">
        <div class="pile">
          <p class="libelle">Nos conseils</p>
          <h2 class="titre-2" id="titre-configs"><?= count($configs) ?> configurations qui tiennent la route</h2>
        </div>
        <div class="pile">
          <p class="chapeau">Chacune est équilibrée, vérifiée par le configurateur et expliquée. Ouvrez celle qui vous ressemble, puis changez ce que vous voulez.</p>
          <div class="filtres" role="group" aria-label="Filtrer par définition d'écran" data-filtres-configs>
            <button type="button" class="filtres__bouton" data-definition="" aria-pressed="true">Toutes</button>
<?php foreach (['1080p', '1440p', '4K'] as $def): if (in_array($def, $definitions, true)): ?>
            <button type="button" class="filtres__bouton" data-definition="<?= e($def) ?>" aria-pressed="false"><?= e($def) ?></button>
<?php endif; endforeach; ?>
          </div>
        </div>
      </header>
      <div class="configs" data-configs>
<?php foreach ($configs as $config):
    $r = config_resolue($config);
    $p = $r['pieces']; ?>
        <article class="config" data-definition="<?= e($config['definition']) ?>">
          <div class="config__tete">
            <div>
              <h3 class="config__nom"><?= e($config['nom']) ?></h3>
              <p class="config__cible"><?= e($config['cible']) ?></p>
            </div>
            <span class="niveau" aria-label="Gamme <?= (int) $config['niveau'] ?> sur 5"><?php for ($i = 1; $i <= 5; $i++): ?><i<?= $i <= $config['niveau'] ? ' class="plein"' : '' ?>></i><?php endfor; ?></span>
          </div>
          <dl class="config__pieces">
<?php foreach ($lignesPieces as $cat => $nomCat):
    $valeur = $p[$cat] ?? null;
    if ($cat === 'stockage') {
        $texte = $valeur ? implode(' + ', array_column($valeur, 'libelle')) : '';
    } elseif ($cat === 'gpu' && !$valeur) {
        $texte = !empty($p['cpu']['igpu']) ? $p['cpu']['igpu'] . ', intégrée au processeur' : '';
    } elseif ($cat === 'refroidissement' && !$valeur) {
        $texte = !empty($p['cpu']['ventirad']) ? $p['cpu']['ventirad'] . ', fourni avec le processeur' : '';
    } else {
        $texte = $valeur ? $valeur['libelle'] : '';
    }
    if ($texte === '') { continue; } ?>
            <div><dt><?= e($nomCat) ?></dt><dd><?= e($texte) ?></dd></div>
<?php endforeach; ?>
          </dl>
          <p class="config__pourquoi"><?= e($config['pourquoi']) ?></p>
          <div class="config__pied">
            <a class="bouton bouton--petit bouton--signal" <?= lien('configurateur/', '', ['config' => $config['id']]) ?>>Ouvrir et modifier <?= icone('fleche', 16) ?></a>
          </div>
        </article>
<?php endforeach; ?>
      </div>
      <p class="mention" style="margin-top:22px">Sélection mise à jour en <?= e(MOIS_LONGS[(int) date('n', filemtime(dossier_catalogue() . '/configs.json'))] . ' ' . date('Y', filemtime(dossier_catalogue() . '/configs.json'))) ?>. Les prix des pièces sont établis sur devis, au tarif du jour.</p>
    </div>
  </section>

  <section class="section" aria-labelledby="titre-duos">
    <div class="conteneur">
      <header class="section__tete section__tete--large">
        <div class="pile">
          <p class="libelle">Ce qui va ensemble</p>
          <h2 class="titre-2" id="titre-duos">Quel processeur avec quelle carte graphique&nbsp;?</h2>
        </div>
        <p class="chapeau">La question qu'on nous pose le plus. On part de la carte graphique, donc de votre écran, et on lui donne le processeur qui la laisse travailler.</p>
      </header>
      <div class="tableau-defilant">
        <table class="duos">
          <thead><tr><th scope="col">Carte graphique</th><th scope="col">Pour jouer en</th><th scope="col">Processeur conseillé</th><th scope="col">Le minimum</th><th scope="col">Alimentation</th></tr></thead>
          <tbody>
<?php foreach ($duos as $d): ?>
            <tr><th scope="row"><?= e($d['cartes']) ?></th><td><?= e($d['pour']) ?></td><td><strong><?= e($d['cpu']) ?></strong></td><td><?= e($d['mini']) ?></td><td class="mono"><?= e($d['alim']) ?></td></tr>
<?php endforeach; ?>
          </tbody>
        </table>
      </div>
      <p class="mention" style="margin-top:16px">En dessous du minimum indiqué, le processeur bride la carte en 1080p et en 1440p. Les processeurs Intel Core Ultra 5 250K Plus et Core Ultra 7 270K Plus sont de bonnes alternatives si vous faites aussi du montage ou du rendu.</p>
    </div>
  </section>

  <section class="section section--bord section--blanche" aria-labelledby="titre-regles">
    <div class="conteneur">
      <header class="section__tete">
        <p class="libelle">Nos règles de montage</p>
        <h2 class="titre-2" id="titre-regles">Huit choses qu'on vérifie toujours</h2>
      </header>
      <div class="engagements">
<?php foreach ($regles as $regle): ?>
        <article class="engagement"><h3><?= e($regle[0]) ?></h3><p><?= e($regle[1]) ?></p></article>
<?php endforeach; ?>
      </div>
      <p class="note-marge" style="margin-top:28px">Le point sur la mémoire : depuis fin 2025, la DDR5 a fortement augmenté. Si le budget est serré, 16 Go de DDR5 ou une plateforme AM4 en DDR4 restent de très bons choix pour jouer en 1080p. On vous dira ce qui est raisonnable au moment du devis.</p>
    </div>
  </section>

  <section class="section section--bord" aria-labelledby="titre-upgrades">
    <div class="conteneur">
      <header class="section__tete section__tete--large">
        <div class="pile">
          <p class="libelle">Faire évoluer</p>
          <h2 class="titre-2" id="titre-upgrades">Une pièce suffit souvent</h2>
        </div>
        <p class="chapeau">Avant de racheter une machine entière, regardez si la vôtre n'a pas simplement besoin d'une pièce. Voici les remplacements qui rapportent le plus.</p>
      </header>
      <div class="tableau-defilant">
        <table class="duos">
          <thead><tr><th scope="col">Vous avez</th><th scope="col">On pose</th><th scope="col">Ce que ça change</th></tr></thead>
          <tbody>
<?php foreach ($upgrades as $u): ?>
            <tr><th scope="row"><?= e($u[0]) ?></th><td><strong><?= e($u[1]) ?></strong></td><td><?= e($u[2]) ?></td></tr>
<?php endforeach; ?>
          </tbody>
        </table>
      </div>
      <p style="margin-top:28px"><a class="lien-fleche" <?= lien('reservation/', '', ['prestation' => 'upgrade']) ?>>Réserver un dépôt pour un upgrade <?= icone('fleche', 18) ?></a></p>
    </div>
  </section>

  <?= bandeau_final('Envie d\'une machine à vous ?', 'Composez-la dans le configurateur, ou venez en parler à l\'atelier : on part de vos jeux et de votre budget.') ?>

</main>
<?php
page_fin();
