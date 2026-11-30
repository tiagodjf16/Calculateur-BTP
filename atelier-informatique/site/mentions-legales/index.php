<?php
require dirname(__DIR__) . '/inc/init.php';

$r = reglages();
$e = $r['entreprise'];
$h = $r['hebergeur'];
page_debut([
    'id' => 'mentions-legales',
    'titre' => 'Mentions légales et données personnelles',
    'description' => 'Mentions légales, hébergeur, conditions d\'intervention et traitement des données personnelles du site ' . $e['nom'] . '.',
]);

/* Valeur renseignée, ou rappel bien visible de ce qui reste à compléter dans l'espace privé. */
$v = function ($valeur, $quoi) {
    return $valeur !== '' ? e($valeur) : '<span class="a-completer">' . e($quoi) . ' à compléter dans l\'espace privé</span>';
};
$credits = array_filter(lire_json_images(), function ($image) {
    return !empty($image['credit']);
});
?>
<main id="contenu" data-page="mentions-legales">

  <section class="tete-page">
    <div class="conteneur">
      <p class="libelle">Informations légales</p>
      <h1 class="titre-1">Mentions légales</h1>
    </div>
  </section>

  <section class="section">
    <div class="conteneur prose">

      <h2>Éditeur du site</h2>
      <p><strong><?= e($e['nom']) ?></strong><?= $e['statut'] !== '' ? ', ' . e($e['statut']) : '' ?><br>
        Responsable de la publication : <?= $v($e['responsable'], 'Nom du responsable') ?><br>
        SIRET : <?= $v($e['siret'], 'Numéro SIRET') ?><br>
        Adresse : <?= $v($e['adresse'], 'Adresse') ?>, <?= e($e['codePostal'] . ' ' . $e['ville']) ?><br>
        Téléphone : <?= $e['telephone'] !== '' ? e(telephone_lisible()) : $v('', 'Téléphone') ?><br>
        E-mail : <?= $v($e['email'], 'Adresse e-mail') ?></p>
<?php if ($e['tvaNonApplicable']): ?>
      <p>TVA non applicable, article 293 B du Code général des impôts.</p>
<?php endif; ?>

      <h2>Hébergement</h2>
      <p><?= $v($h['nom'], 'Nom de l\'hébergeur') ?><br><?= $v($h['adresse'], 'Adresse de l\'hébergeur') ?></p>

      <h2>Conditions d'intervention</h2>
      <ul>
        <li>La réservation d'un créneau de dépôt est gratuite et n'engage à aucun achat.</li>
        <li>Toute intervention fait l'objet d'un devis. Les travaux ne commencent qu'après votre accord.</li>
        <li>Les prix affichés sur le site concernent la main-d'œuvre. Les pièces sont chiffrées séparément sur le devis.</li>
        <li>Les estimations du configurateur (compatibilité, consommation, niveau en jeu) sont indicatives. Chaque configuration est vérifiée par l'atelier avant toute commande.</li>
        <li>Le matériel vendu bénéficie de la garantie légale de conformité et de la garantie contre les vices cachés prévues par le Code de la consommation et le Code civil.</li>
      </ul>
      <p>Médiation de la consommation : en cas de litige non résolu avec l'atelier, vous pouvez saisir gratuitement un médiateur de la consommation. <span class="a-completer">Nom et coordonnées du médiateur à compléter</span></p>

      <h2 id="donnees">Données personnelles</h2>
      <h3>Ce qui est collecté</h3>
      <p>Uniquement ce que vous saisissez vous-même dans les formulaires du site : votre nom, votre numéro de téléphone, votre adresse e-mail si vous la donnez, la description de votre demande et, pour une demande de devis, la liste des composants choisis.</p>
      <h3>À quoi cela sert</h3>
      <p>À traiter votre demande : confirmer un rendez-vous, vous envoyer un devis, vous répondre. Ces informations ne sont ni revendues, ni transmises à des tiers, ni utilisées pour de la publicité.</p>
      <h3>Combien de temps</h3>
      <p>Les réservations et les demandes sont conservées le temps de leur traitement, puis supprimées au plus tard trois ans après le dernier échange. Les documents comptables (factures) sont conservés dix ans, comme la loi l'impose.</p>
      <h3>Vos droits</h3>
      <p>Vous pouvez demander à consulter, corriger ou faire supprimer les informations qui vous concernent en écrivant à <?= $v($e['email'], 'Adresse e-mail') ?>. Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la CNIL (cnil.fr).</p>
      <h3>Cookies et mesure d'audience</h3>
      <p>Ce site ne dépose aucun cookie de suivi et n'utilise aucun outil de mesure d'audience ou de publicité. Les polices de caractères sont hébergées sur le site lui-même : aucune donnée n'est envoyée à un tiers lorsque vous le consultez. Votre navigateur garde seulement en mémoire, chez vous, la configuration de PC en cours pour que vous la retrouviez à votre prochaine visite.</p>

      <h2>Propriété intellectuelle</h2>
      <p>Les textes, la mise en page et les éléments graphiques de ce site sont la propriété de <?= e($e['nom']) ?>, sauf mention contraire. Les marques et noms de produits cités dans le configurateur appartiennent à leurs propriétaires respectifs et ne sont mentionnés qu'à titre d'information.</p>
<?php if ($credits): ?>
      <h3>Crédits photographiques</h3>
      <ul>
<?php foreach ($credits as $image): ?>
        <li><?= e($image['credit']) ?><?= !empty($image['page']) ? ' (' . e($image['page']) . ')' : '' ?></li>
<?php endforeach; ?>
      </ul>
<?php endif; ?>
      <p>Les images en 3D de PC et de composants ont été créées pour ce site. Elles illustrent le type de machines montées à l'atelier&nbsp;: ce ne sont ni des photos de réalisations, ni la reproduction de produits d'une marque.</p>
      <p>Polices de caractères : Sofia Sans et IBM Plex Mono, sous licence SIL Open Font License.</p>

    </div>
  </section>

</main>
<?php
page_fin();
