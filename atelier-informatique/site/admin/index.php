<?php
require dirname(__DIR__) . '/inc/init.php';
page_debut(['id' => 'gestion', 'titre' => 'Espace privé']);
?>
<main id="contenu" data-page="gestion">
  <section class="tete-page">
    <div class="conteneur tete-page__grille">
      <div>
        <p class="libelle">Espace privé</p>
        <h1 class="titre-1">Bientôt ici</h1>
      </div>
      <div class="pile">
        <p class="chapeau">L'espace de gestion (réservations, tarifs, réglages) est en cours de construction. Cette page s'ouvrira dans la prochaine version de l'aperçu.</p>
        <div><a class="bouton" <?= lien('') ?>>Retour à l'accueil</a></div>
      </div>
    </div>
  </section>
</main>
<?php
page_fin();
