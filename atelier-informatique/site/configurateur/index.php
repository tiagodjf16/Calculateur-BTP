<?php
require dirname(__DIR__) . '/inc/init.php';
page_debut(['id' => 'configurateur', 'titre' => 'Configurateur de PC']);
?>
<main id="contenu" data-page="configurateur">
  <section class="tete-page">
    <div class="conteneur tete-page__grille">
      <div>
        <p class="libelle">Configurateur</p>
        <h1 class="titre-1">Bientôt ici</h1>
      </div>
      <div class="pile">
        <p class="chapeau">Le configurateur et son catalogue de plus de mille composants sont en cours d'assemblage. Cette page s'ouvrira dans la prochaine version de l'aperçu.</p>
        <div><a class="bouton" <?= lien('') ?>>Retour à l'accueil</a></div>
      </div>
    </div>
  </section>
</main>
<?php
page_fin();
