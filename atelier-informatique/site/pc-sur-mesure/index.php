<?php
require dirname(__DIR__) . '/inc/init.php';
page_debut(['id' => 'pc-sur-mesure', 'titre' => 'Montage de PC sur mesure']);
?>
<main id="contenu" data-page="pc-sur-mesure">
  <section class="tete-page">
    <div class="conteneur tete-page__grille">
      <div>
        <p class="libelle">PC sur mesure</p>
        <h1 class="titre-1">Bientôt ici</h1>
      </div>
      <div class="pile">
        <p class="chapeau">Les configurations conseillées et le guide des associations de pièces sont en cours de rédaction. Cette page s'ouvrira dans la prochaine version de l'aperçu.</p>
        <div><a class="bouton" <?= lien('') ?>>Retour à l'accueil</a></div>
      </div>
    </div>
  </section>
</main>
<?php
page_fin();
