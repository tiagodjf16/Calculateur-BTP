<?php
require dirname(__DIR__) . '/inc/init.php';

$e = reglages()['entreprise'];
page_debut([
    'id' => 'sites-web',
    'titre' => 'Création de sites web',
    'description' => 'Création de sites web pour artisans, commerçants, indépendants et associations autour de ' . $e['ville'] . ' : site vitrine sur mesure, lisible sur téléphone, référencement local, mise en ligne comprise.',
]);

$groupe = groupe_tarifs('sites');
$champs = '<div class="champ"><label for="f-site-activite">Votre activité</label><input id="f-site-activite" name="activite" type="text" placeholder="Boulangerie, plombier, club de sport…"></div>'
    . '<div class="champ"><label for="f-site-actuel">Site actuel, si vous en avez un</label><input id="f-site-actuel" name="siteActuel" type="text" inputmode="url" placeholder="www.exemple.fr"></div>';
?>
<main id="contenu" data-page="sites-web">

  <section class="tete-page<?= tete_classe('3d/ecran', true) ?>">
    <?= tete_fond('3d/ecran', true) ?>
    <div class="conteneur tete-page__grille">
      <div>
        <p class="libelle">Création de sites web</p>
        <h1 class="titre-1">Un site simple, rapide, à vous</h1>
      </div>
      <div class="pile">
        <p class="chapeau">Pour les artisans, commerçants, indépendants et associations du coin. Un site qui dit clairement ce que vous faites, où vous trouver et comment vous joindre.</p>
        <div><a class="bouton bouton--signal" href="#projet" data-ancre-locale="projet">Parler de mon projet <?= icone('fleche', 18) ?></a></div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="conteneur">
      <header class="section__tete section__tete--large">
        <div class="pile">
          <p class="libelle">Ce que vous obtenez</p>
          <h2 class="titre-2">Un site qui fait son travail</h2>
        </div>
        <p class="chapeau">Pas d'usine à gaz. Les pages qu'il faut, bien écrites, qui s'affichent vite et que Google comprend.</p>
      </header>
      <div class="engagements">
        <article class="engagement"><h3>Dessiné pour votre activité</h3><p>On part de ce que vous faites, de vos photos et de vos couleurs. Pas d'un modèle déjà vu chez dix concurrents.</p></article>
        <article class="engagement"><h3>Pensé d'abord pour le téléphone</h3><p>C'est là que vos clients vous cherchent. Le numéro s'appelle d'un toucher, l'adresse ouvre le GPS, les horaires sont en haut.</p></article>
        <article class="engagement"><h3>Trouvable près de chez vous</h3><p>Fiche d'établissement Google à jour, pages rapides, textes qui nomment votre métier et votre commune : les bases du référencement local, faites sérieusement.</p></article>
        <article class="engagement"><h3>Les fonctions utiles, rien de plus</h3><p>Formulaire de contact, prise de rendez-vous en ligne, tarifs et horaires que vous modifiez vous-même depuis un espace privé.</p></article>
        <article class="engagement"><h3>Le site vous appartient</h3><p>Nom de domaine et hébergement sont pris à votre nom. Si un jour vous changez de prestataire, vous partez avec tout.</p></article>
        <article class="engagement"><h3>En règle</h3><p>Mentions légales, information sur les données personnelles, aucun traceur publicitaire : pas de bandeau de cookies à faire accepter.</p></article>
      </div>
    </div>
  </section>

  <section class="section section--bord section--blanche">
    <div class="conteneur">
      <header class="section__tete">
        <p class="libelle">Déroulé</p>
        <h2 class="titre-2">Du premier échange à la mise en ligne</h2>
      </header>
      <ol class="etapes">
        <li class="etape"><p class="etape__rang">Étape</p><h3>On se parle</h3><p>Votre activité, vos clients, ce que le site doit leur permettre de faire. Vous recevez un devis précis.</p></li>
        <li class="etape"><p class="etape__rang">Étape</p><h3>La maquette</h3><p>Vous voyez la page d'accueil avant que le reste soit construit. On ajuste jusqu'à ce que ça vous ressemble.</p></li>
        <li class="etape"><p class="etape__rang">Étape</p><h3>La réalisation</h3><p>Rédaction des textes avec vous, intégration de vos photos, essais sur téléphone, tablette et ordinateur.</p></li>
        <li class="etape"><p class="etape__rang">Étape</p><h3>La mise en ligne</h3><p>Nom de domaine, hébergement, adresse e-mail, fiche Google. On vous montre comment modifier vos contenus.</p></li>
      </ol>
    </div>
  </section>

<?php if ($groupe): ?>
  <section class="section section--bord">
    <div class="conteneur">
      <div class="tarifs-groupe" style="padding-block:0;border-top:0">
        <div class="tarifs-groupe__tete">
          <p class="libelle">Tarifs</p>
          <h2 class="titre-2">Les formules</h2>
          <p class="texte">Le nom de domaine et l'hébergement sont à régler chaque année auprès de l'hébergeur. On vous indique leur coût dès le devis.</p>
        </div>
        <div class="pile">
          <?= tableau_tarifs($groupe) ?>
          <p class="mention"><?= e(mention_prix()) ?></p>
        </div>
      </div>
    </div>
  </section>
<?php endif; ?>

  <section class="section section--bord section--blanche" id="projet">
    <div class="conteneur contact">
      <div class="pile" style="--ecart:22px">
        <p class="libelle">Votre projet</p>
        <h2 class="titre-2">Dites-nous ce qu'il vous faut</h2>
        <p class="chapeau">Quelques lignes suffisent : votre activité, ce que vous attendez du site, et une date si vous en avez une. On vous rappelle pour en parler.</p>
      </div>
      <?= formulaire_message('site', 'Envoyer ma demande', $champs) ?>
    </div>
  </section>

</main>
<?php
page_fin();
