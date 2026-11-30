<?php
require __DIR__ . '/inc/init.php';
http_response_code(404);
page_debut(['id' => 'erreur', 'titre' => 'Page introuvable', 'absolu' => true]);
?>
<main id="contenu" data-page="erreur">
  <section class="tete-page<?= tete_classe('3d/tour-noire-large', true) ?>">
    <?= tete_fond('3d/tour-noire-large', true) ?>
    <div class="conteneur tete-page__grille">
      <div>
        <p class="libelle">Erreur 404</p>
        <h1 class="titre-1">Cette page n'existe pas</h1>
      </div>
      <div class="pile">
        <p class="chapeau">L'adresse a peut-être changé, ou il y a une faute de frappe. Voici de quoi retomber sur vos pieds.</p>
        <div class="rangee">
          <a class="bouton bouton--signal" <?= lien('') ?>>Retour à l'accueil <?= icone('fleche', 18) ?></a>
          <a class="bouton" <?= lien('reservation/') ?>>Réserver un dépôt</a>
          <a class="bouton" <?= lien('configurateur/') ?>>Configurateur</a>
        </div>
      </div>
    </div>
  </section>
</main>
<?php
page_fin();
