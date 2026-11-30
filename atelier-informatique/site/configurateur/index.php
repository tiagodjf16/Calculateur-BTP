<?php
require dirname(__DIR__) . '/inc/init.php';

$e = reglages()['entreprise'];
page_debut([
    'id' => 'configurateur',
    'titre' => 'Configurateur de PC',
    'description' => 'Composez votre PC pièce par pièce : ' . taille_catalogue() . ' composants, contrôle de compatibilité en direct, estimation de la consommation et du niveau en jeu, plan de montage à l\'échelle. Devis gratuit par l\'atelier de ' . $e['ville'] . '.',
    'styles' => ['configurateur.css'],
    'scripts' => ['moteur.js', 'plan.js', 'configurateur.js'],
    'sombre' => true,
]);

/* image 3D de chaque famille de pièces, quand elle existe */
$imagesPieces = [];
foreach (['cpu' => 'processeur', 'gpu' => 'carte-graphique', 'carte-mere' => 'carte-mere', 'memoire' => 'memoire', 'stockage' => 'stockage', 'alimentation' => 'alimentation',
    'boitier' => 'boitier', 'refroidissement' => 'refroidissement', 'ventilateur' => 'ventilateur', 'ecran' => 'ecran'] as $famille => $nomImage) {
    $infos = lire_json_images()['3d/piece-' . $nomImage] ?? (lire_json_images()['3d/' . $nomImage] ?? null);
    if ($infos !== null) {
        $cle = isset(lire_json_images()['3d/piece-' . $nomImage]) ? '3d/piece-' . $nomImage : '3d/' . $nomImage;
        $imagesPieces[$famille] = ressource('images/' . $cle . '-' . $infos['largeurs'][0] . '.webp');
    }
}
?>
<main id="contenu" data-page="configurateur">
  <div class="cfg" data-configurateur>
    <?= donnees_pour_script('donnees-configurateur', ['categories' => categories_catalogue(), 'total' => taille_catalogue(), 'images' => $imagesPieces]) ?>

    <header class="cfg__tete">
      <div class="conteneur cfg__tete-grille">
        <div>
          <p class="libelle">Configurateur</p>
          <h1 class="cfg__titre">Composez votre PC</h1>
        </div>
        <p class="cfg__intro">Choisissez vos pièces : la compatibilité, la consommation et le niveau en jeu se calculent à chaque clic. Envoyez ensuite la configuration, on la relit à la main et on vous la chiffre au prix du jour.</p>
        <div class="cfg__outils">
          <button class="bouton bouton--petit bouton--signal" type="button" data-action="configs"><?= icone('document', 18) ?> Partir d'une configuration conseillée</button>
          <button class="bouton bouton--petit" type="button" data-action="partager"><?= icone('partage', 18) ?> <span data-texte-partager>Copier le lien</span></button>
          <button class="bouton bouton--petit" type="button" data-action="vider"><?= icone('corbeille', 18) ?> Tout effacer</button>
        </div>
      </div>
    </header>

    <nav class="cfg__onglets" aria-label="Parties du configurateur">
      <button type="button" data-vue="pieces" aria-pressed="true">Pièces <span data-compte-pieces></span></button>
      <button type="button" data-vue="bilan" aria-pressed="false">Bilan <span class="cfg__pastille" data-pastille-bilan></span></button>
      <button type="button" data-vue="plan" aria-pressed="false">Plan</button>
    </nav>

    <div class="conteneur cfg__grille" data-grille data-vue-active="pieces">
      <nav class="cfg__emplacements" aria-label="Pièces de la configuration" data-emplacements>
        <p class="cfg__attente">Chargement du catalogue…</p>
      </nav>
      <section class="cfg__catalogue" aria-label="Choix des composants" data-catalogue></section>
      <aside class="cfg__bilan" aria-label="Bilan de la configuration" data-bilan></aside>
    </div>

    <section class="conteneur cfg__plan" aria-label="Plan de montage" data-zone-plan>
      <header class="cfg__plan-tete">
        <p class="libelle">Plan de montage</p>
        <p class="cfg__plan-aide">Dessiné à l'échelle à partir des cotes du catalogue : on voit tout de suite si la carte graphique et le ventirad ont leur place.</p>
      </header>
      <div class="plan cfg__plan-cadre" data-plan></div>
    </section>

    <noscript><p class="conteneur message message--info" style="margin-block:32px">Le configurateur a besoin de JavaScript. Vous pouvez aussi nous décrire votre projet depuis la page Contact.</p></noscript>

    <dialog class="cfg__dialogue" data-dialogue="configs" aria-labelledby="titre-dialogue-configs">
      <div class="cfg__dialogue-tete">
        <h2 id="titre-dialogue-configs">Configurations conseillées</h2>
        <button class="cfg__fermer" type="button" data-fermer aria-label="Fermer"><?= icone('fermer', 22) ?></button>
      </div>
      <div class="cfg__dialogue-corps" data-liste-configs></div>
    </dialog>

    <dialog class="cfg__dialogue cfg__dialogue--etroit" data-dialogue="devis" aria-labelledby="titre-dialogue-devis">
      <div class="cfg__dialogue-tete">
        <h2 id="titre-dialogue-devis">Demander un devis</h2>
        <button class="cfg__fermer" type="button" data-fermer aria-label="Fermer"><?= icone('fermer', 22) ?></button>
      </div>
      <form class="cfg__dialogue-corps" data-formulaire-devis novalidate>
        <p class="cfg__dialogue-texte">On vérifie chaque pièce, on regarde les prix du moment et on vous envoie un devis détaillé. Gratuit, sans engagement.</p>
        <div class="cfg__recap-devis" data-recap-devis></div>
        <div class="grille-champs">
          <div class="champ"><label for="devis-nom">Votre nom</label><input id="devis-nom" name="nom" type="text" autocomplete="name"><p class="champ__erreur" data-erreur="nom" hidden></p></div>
          <div class="champ"><label for="devis-tel">Téléphone</label><input id="devis-tel" name="telephone" type="tel" autocomplete="tel" inputmode="tel"></div>
          <div class="champ champ--large"><label for="devis-email">Adresse e-mail</label><input id="devis-email" name="email" type="email" autocomplete="email"><p class="champ__erreur" data-erreur="email" hidden></p></div>
          <div class="champ champ--large"><label for="devis-message">Un mot sur votre projet <span class="champ__option">facultatif</span></label><textarea id="devis-message" name="message" rows="3" placeholder="Budget visé, jeux, pièces que vous avez déjà…"></textarea></div>
        </div>
        <div class="piege" aria-hidden="true"><label for="devis-site">Ne pas remplir</label><input id="devis-site" name="site_web" type="text" tabindex="-1" autocomplete="off"></div>
        <label class="case"><input type="checkbox" name="montage" value="1" checked><span>Je souhaite que l'atelier monte et règle la machine.</span></label>
        <label class="case"><input type="checkbox" name="accord" value="1"><span>J'accepte que mes coordonnées servent à m'envoyer ce devis. <a <?= lien('mentions-legales/', 'donnees') ?>>En savoir plus</a></span></label>
        <p class="champ__erreur" data-erreur="accord" hidden></p>
        <p class="champ__erreur" data-erreur="pieces" hidden></p>
        <p class="message message--erreur" data-erreur="general" hidden></p>
        <div><button class="bouton bouton--signal" type="submit">Envoyer ma configuration <?= icone('fleche', 18) ?></button></div>
      </form>
    </dialog>
  </div>
</main>
<?php
page_fin();
