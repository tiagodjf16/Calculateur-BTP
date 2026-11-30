<?php
require __DIR__ . '/inc/init.php';

$r = reglages();
$e = $r['entreprise'];
$prochain = prochain_creneau($r);
$horaires = horaires_resumes($r);
$symptomes = symptomes();
$configs = array_slice(array_values(array_filter(configs_conseillees(), function ($c) {
    return !empty($c['vedette']);
})), 0, 1);

page_debut([
    'id' => 'accueil',
    'titre' => $e['nom'] . ' – Dépannage, upgrade et PC sur mesure à ' . $e['ville'],
    'description' => 'Atelier informatique à ' . $e['ville'] . ' (' . $e['departement'] . ') : dépannage, nettoyage, upgrade, montage de PC gaming sur mesure et création de sites web. Dépôt sur rendez-vous, réservation en ligne.',
    'scripts' => ['plan.js'],
]);

$lignesPrestations = [
    ['nom' => 'Dépannage', 'groupe' => 'depannage', 'ancre' => 'depannage', 'chemin' => 'services/',
        'texte' => 'Panne au démarrage, écran bleu, virus, Windows à réinstaller. On cherche la cause avant de toucher à quoi que ce soit.'],
    ['nom' => 'Nettoyage', 'groupe' => 'nettoyage', 'ancre' => 'nettoyage', 'chemin' => 'services/',
        'texte' => 'Dépoussiérage complet et pâte thermique neuve. Un PC qui respire tourne plus vite, fait moins de bruit et vit plus longtemps.'],
    ['nom' => 'Upgrade', 'groupe' => 'upgrade', 'ancre' => 'upgrade', 'chemin' => 'services/',
        'texte' => 'SSD, mémoire, carte graphique, alimentation. La bonne pièce au bon endroit vaut souvent mieux qu\'un PC neuf.'],
    ['nom' => 'Montage', 'groupe' => 'montage', 'ancre' => '', 'chemin' => 'pc-sur-mesure/',
        'texte' => 'Votre PC assemblé pièce par pièce, câblé proprement, réglé puis testé en charge avant de vous être remis.'],
    ['nom' => 'Sites web', 'groupe' => 'sites', 'ancre' => '', 'chemin' => 'sites-web/',
        'texte' => 'Un site clair et rapide pour votre commerce, votre activité ou votre association, mis en ligne et référencé.'],
];
?>
<main id="contenu" data-page="accueil">

  <section class="hero" aria-labelledby="titre-accueil">
    <div class="conteneur">
      <div class="hero__grille">
        <div class="hero__texte">
          <div>
            <p class="libelle">Atelier informatique · <?= e($e['ville']) ?> (<?= e(substr($e['codePostal'], 0, 2)) ?>)</p>
            <h1 class="titre-1 hero__titre" id="titre-accueil">
              <span>On répare ce qui se répare.</span>
              <span class="hero__titre-2">On monte ce qui doit durer.</span>
            </h1>
          </div>
          <div>
            <p class="chapeau">Dépannage, nettoyage, upgrade et PC gaming montés sur mesure. Sur rendez-vous à <?= e($e['ville']) ?>, à dix minutes de Pierrelatte et vingt de Montélimar.</p>
            <div class="hero__actions">
              <a class="bouton bouton--signal" <?= lien('reservation/') ?>>Réserver un dépôt <?= icone('fleche', 18) ?></a>
              <a class="bouton" <?= lien('configurateur/') ?>>Composer mon PC</a>
            </div>
          </div>
        </div>
        <div class="hero__visuel nuit plan-fond">
          <div class="tableau" data-tableau-depots>
            <div class="tableau__tete">
              <p class="libelle">Agenda des dépôts</p>
              <p class="tableau__legende"><span><i class="tableau__case tableau__case--libre"></i> libre</span><span><i class="tableau__case"></i> pris</span></p>
            </div>
            <div class="tableau__jours" data-jours aria-live="polite">
              <p class="tableau__attente">Sept prochains jours</p>
            </div>
          </div>
          <a class="hero__repere" <?= lien('reservation/') ?> data-prochain-creneau>
            <span class="hero__repere-titre">Prochain dépôt possible</span>
            <span class="hero__repere-date" data-prochain-texte><?= $prochain ? e(date_longue($prochain['date']) . ', ' . heure_lisible($prochain['heure'])) : 'Agenda complet' ?></span>
            <span class="hero__repere-lien">Choisir mon créneau <?= icone('fleche', 16) ?></span>
          </a>
        </div>
      </div>
      <dl class="cartouche hero__cartouche">
        <div><dt>Accueil</dt><dd>Sur rendez-vous<small>Dépôt et retrait à l'atelier</small></dd></div>
        <div><dt>Lieu</dt><dd><?= e($e['ville']) ?><small><?= e($e['departement']) ?>, <?= e($e['codePostal']) ?></small></dd></div>
        <div><dt>Devis</dt><dd>Avant toute intervention<small>Rien n'est engagé sans votre accord</small></dd></div>
        <div><dt>Horaires de dépôt</dt><dd><?= e($horaires[0]['jours']) ?><small><?= e($horaires[0]['heures']) ?></small></dd></div>
      </dl>
    </div>
  </section>

  <section class="section" aria-labelledby="titre-symptomes">
    <div class="conteneur">
      <header class="section__tete section__tete--large">
        <div class="pile">
          <p class="libelle">Diagnostic express</p>
          <h2 class="titre-2" id="titre-symptomes">Qu'est-ce qui ne va pas&nbsp;?</h2>
        </div>
        <p class="chapeau">Choisissez ce qui ressemble le plus à votre situation. On vous dit ce qui se cache le plus souvent derrière, et ce qu'on fait à l'atelier.</p>
      </header>
      <div class="symptomes" data-symptomes>
        <ul class="symptomes__liste" role="tablist" aria-label="Symptômes">
<?php foreach ($symptomes as $i => $s): ?>
          <li role="presentation"><button class="symptomes__bouton" type="button" role="tab" id="onglet-<?= e($s['id']) ?>" aria-controls="fiche-<?= e($s['id']) ?>" aria-selected="<?= $i === 0 ? 'true' : 'false' ?>"<?= $i === 0 ? '' : ' tabindex="-1"' ?>><?= e($s['titre']) ?> <?= icone('fleche', 18) ?></button></li>
<?php endforeach; ?>
        </ul>
<?php foreach ($symptomes as $i => $s):
    $ligne = ligne_tarif($s['tarif']); ?>
        <div class="symptomes__fiche" role="tabpanel" id="fiche-<?= e($s['id']) ?>" aria-labelledby="onglet-<?= e($s['id']) ?>" tabindex="0"<?= $i === 0 ? '' : ' data-masquable' ?>>
          <h3><?= e($s['titre']) ?></h3>
          <div class="symptomes__colonnes">
            <div>
              <h4>Le plus souvent</h4>
              <ul class="liste-bits">
<?php foreach ($s['causes'] as $cause): ?>
                <li><?= e($cause) ?></li>
<?php endforeach; ?>
              </ul>
            </div>
            <div>
              <h4>Ce qu'on fait</h4>
              <p><?= e($s['action']) ?></p>
            </div>
          </div>
          <div class="symptomes__pied">
<?php if ($ligne): ?>
            <p class="symptomes__prix"><span><?= e($ligne['nom']) ?></span><span data-tarif="<?= e($ligne['id']) ?>"><?= e(prix_lisible($ligne)) ?></span></p>
<?php endif; ?>
<?php if (!empty($s['lien'])): ?>
            <a class="bouton bouton--signal" <?= lien($s['lien']) ?>>Ouvrir le configurateur <?= icone('fleche', 18) ?></a>
<?php else: ?>
            <a class="bouton bouton--signal" <?= lien('reservation/', '', ['prestation' => $s['prestation']]) ?>>Réserver pour ce problème <?= icone('fleche', 18) ?></a>
<?php endif; ?>
          </div>
        </div>
<?php endforeach; ?>
      </div>
    </div>
  </section>

  <section class="section section--bord section--blanche" aria-labelledby="titre-prestations">
    <div class="conteneur">
      <header class="section__tete section__tete--large">
        <div class="pile">
          <p class="libelle">Prestations</p>
          <h2 class="titre-2" id="titre-prestations">Ce qu'on fait à l'atelier</h2>
        </div>
        <p class="chapeau"><?= tarifs_renseignes() ? 'Les tarifs sont affichés. ' : '' ?>Un doute sur ce qu'il vous faut&nbsp;? Réservez un diagnostic&nbsp;: on vous dira quoi faire et pour combien, avant de commencer.</p>
      </header>
      <div class="prestations">
<?php foreach ($lignesPrestations as $p):
    $plancher = prix_plancher($p['groupe']); ?>
        <a class="prestation" <?= lien($p['chemin'], $p['ancre']) ?>>
          <span class="prestation__nom"><?= e($p['nom']) ?></span>
          <span class="prestation__texte"><?= e($p['texte']) ?></span>
          <span class="prestation__prix"><span>Tarif</span><span data-plancher="<?= e($p['groupe']) ?>"><?= $plancher !== null ? 'dès ' . e(euros($plancher)) : 'Sur devis' ?></span></span>
          <span class="prestation__fleche"><?= icone('fleche', 20) ?></span>
        </a>
<?php endforeach; ?>
      </div>
      <p style="margin-top:28px"><a class="lien-fleche" <?= lien('tarifs/') ?>>Voir la grille de tarifs complète <?= icone('fleche', 18) ?></a></p>
    </div>
  </section>

  <section class="section section--bord" aria-labelledby="titre-deroule">
    <div class="conteneur">
      <header class="section__tete">
        <p class="libelle">Déroulé</p>
        <h2 class="titre-2" id="titre-deroule">De la réservation à la restitution</h2>
      </header>
      <ol class="etapes">
        <li class="etape"><p class="etape__rang">Étape</p><h3>Vous réservez</h3><p>Choisissez un créneau de dépôt en ligne et décrivez ce qui ne va pas. C'est gratuit, et un lien vous permet d'annuler si vous avez un empêchement.</p></li>
        <li class="etape"><p class="etape__rang">Étape</p><h3>Vous déposez</h3><p>On regarde la machine avec vous et on note ce qui compte&nbsp;: les symptômes, vos fichiers, vos logiciels, votre budget.</p></li>
        <li class="etape"><p class="etape__rang">Étape</p><h3>On diagnostique</h3><p>Tests du matériel et du système, puis un devis clair. Tant que vous n'avez pas dit oui, rien n'est engagé.</p></li>
        <li class="etape"><p class="etape__rang">Étape</p><h3>Vous récupérez</h3><p>La machine est testée en charge. On vous explique ce qui a été fait et ce qu'il faut surveiller pour que ça ne recommence pas.</p></li>
      </ol>
    </div>
  </section>

  <section class="section nuit plan-fond" aria-labelledby="titre-pc">
    <div class="conteneur atelier-pc">
      <div class="atelier-pc__texte">
        <p class="libelle">PC sur mesure</p>
        <h2 class="titre-2 titre-lignes" id="titre-pc"><span>Composez-le.</span> <span>On vérifie.</span> <span>On le monte.</span></h2>
        <p class="chapeau">Le configurateur contrôle en direct ce qui va ensemble&nbsp;: socket, mémoire, longueur de la carte graphique, hauteur du ventirad, puissance de l'alimentation. Vous envoyez votre configuration, on la relit à la main et on vous la chiffre au prix du jour.</p>
        <div class="rangee">
          <a class="bouton bouton--signal" <?= lien('configurateur/') ?>>Ouvrir le configurateur <?= icone('fleche', 18) ?></a>
          <a class="bouton" <?= lien('pc-sur-mesure/', 'configs') ?>>Nos configurations conseillées</a>
        </div>
        <dl class="atelier-pc__chiffres">
          <div><dt>Composants au catalogue</dt><dd><?= (int) taille_catalogue() ?></dd></div>
          <div><dt>Familles de pièces</dt><dd><?= count(categories_catalogue()) ?></dd></div>
          <div><dt>Devis</dt><dd>Gratuit</dd></div>
        </dl>
      </div>
      <figure class="atelier-pc__plan" data-plan-demo>
<?php if ($configs): ?>
        <?= donnees_pour_script('plan-demo', config_resolue($configs[0])) ?>
<?php endif; ?>
      </figure>
    </div>
  </section>

  <section class="section" aria-labelledby="titre-engagements">
    <div class="conteneur">
      <header class="section__tete">
        <p class="libelle">Façon de travailler</p>
        <h2 class="titre-2" id="titre-engagements">Ce à quoi on tient</h2>
      </header>
      <div class="engagements">
        <article class="engagement"><h3>Un devis avant chaque intervention</h3><p>Vous connaissez le prix avant qu'on commence. S'il faut une pièce de plus en cours de route, on vous appelle d'abord.</p></article>
        <article class="engagement"><h3>On répare si ça vaut le coup</h3><p>Quand la réparation coûte plus que la machine ne vaut, on vous le dit et on regarde ensemble ce qui peut resservir&nbsp;: disque, mémoire, boîtier, écran.</p></article>
        <article class="engagement"><h3>Vos fichiers restent les vôtres</h3><p>On n'ouvre ni vos documents, ni vos photos, ni votre messagerie. Avant toute opération risquée pour vos données, on vous prévient.</p></article>
        <article class="engagement"><h3>Des explications, pas du jargon</h3><p>Vous repartez en sachant ce qui était en panne, ce qui a été changé et pourquoi. Les pièces remplacées vous sont remises.</p></article>
      </div>
    </div>
  </section>

  <section class="section section--bord section--blanche" aria-labelledby="titre-zone">
    <div class="conteneur zone">
      <div>
        <p class="libelle">Accès</p>
        <h2 class="titre-2" id="titre-zone" style="margin-top:18px">À <?= e($e['ville']) ?>, sur rendez-vous</h2>
        <p class="chapeau" style="margin-top:22px">L'atelier se trouve à <?= e($e['ville']) ?>, en Drôme provençale. On y vient facilement depuis le Tricastin, le sud de Montélimar et la rive ardéchoise du Rhône.</p>
        <ul class="zone__communes">
<?php foreach ($r['zone'] as $commune): ?>
          <li><span><?= e($commune['nom']) ?></span><span><?= $commune['minutes'] > 0 ? 'env. ' . (int) $commune['minutes'] . ' min' : '' ?></span></li>
<?php endforeach; ?>
        </ul>
        <p style="margin-top:28px"><a class="lien-fleche" <?= lien('contact/') ?>>Horaires, accès et contact <?= icone('fleche', 18) ?></a></p>
      </div>
      <?= bloc_photo_lieu() ?>
    </div>
  </section>

  <section class="section section--bord" aria-labelledby="titre-faq">
    <div class="conteneur">
      <header class="section__tete">
        <p class="libelle">Questions fréquentes</p>
        <h2 class="titre-2" id="titre-faq">Avant de venir</h2>
      </header>
      <div class="faq">
<?php foreach (questions_frequentes() as $qr): ?>
        <details><summary><?= e($qr['q']) ?></summary><p><?= e($qr['r']) ?></p></details>
<?php endforeach; ?>
      </div>
    </div>
  </section>

  <?= bandeau_final() ?>

</main>
<?php
page_fin();
