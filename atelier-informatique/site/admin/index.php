<?php
require dirname(__DIR__) . '/inc/init.php';

$r = reglages();
page_debut([
    'id' => 'gestion',
    'titre' => 'Espace privé',
    'prive' => true,
    'styles' => ['admin.css'],
    'scripts' => ['moteur.js', 'admin.js'],
]);
?>
<main id="contenu" data-page="gestion">
  <div class="adm" data-admin>
    <?= donnees_pour_script('donnees-admin', [
        'reglagesDefaut' => reglages_defaut(),
        'reglages' => APERCU ? $r : null,
        'tarifsDefaut' => tarifs_defaut(),
        'prestations' => prestations_reservables(),
        'appareils' => appareils_reservables(),
        'categories' => categories_catalogue(),
        'manques' => APERCU ? reglages_manquants() : [],
    ]) ?>
    <header class="adm__barre">
      <a class="marque" <?= lien('') ?> aria-label="Retour au site">
        <?= logo_svg(20) ?>
        <span class="marque__nom"><?= nom_marque_html() ?></span>
      </a>
      <p class="adm__titre">Espace privé</p>
      <div class="adm__barre-actions">
        <a class="adm__lien" <?= lien('') ?>><?= icone('externe', 16) ?> Voir le site</a>
        <button class="adm__lien" type="button" data-action="deconnexion" hidden><?= icone('sortie', 16) ?> Se déconnecter</button>
      </div>
    </header>
    <div class="adm__corps" data-vue>
      <p class="adm__attente">Chargement…</p>
    </div>
    <noscript><p class="adm__attente">L'espace privé a besoin de JavaScript.</p></noscript>
  </div>
</main>
<?php
page_fin(['prive' => true]);
