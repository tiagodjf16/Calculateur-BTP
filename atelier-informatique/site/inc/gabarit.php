<?php
if (!defined('ATELIER')) {
    http_response_code(404);
    exit;
}
/*
 * Gabarit commun : en-tête, pied de page, liens. Chaque page appelle page_debut() puis page_fin().
 */

$GLOBALS['PAGE'] = ['id' => 'accueil', 'profondeur' => 0, 'scripts' => [], 'styles' => []];

function e($texte)
{
    return htmlspecialchars((string) $texte, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/* Chemin relatif vers la racine du site depuis la page en cours : '' ou '../'. */
function base()
{
    if (!empty($GLOBALS['PAGE']['absolu'])) {
        return '/';   /* page d'erreur : elle peut s'afficher à n'importe quelle profondeur d'adresse */
    }
    return str_repeat('../', $GLOBALS['PAGE']['profondeur']);
}

/* Adresse relative d'une page du site, avec ancre et paramètres éventuels. */
function adresse($chemin = '', $ancre = '', array $params = [])
{
    $url = base() . $chemin;
    if ($url === '') {
        $url = './';
    }
    if ($params) {
        $url .= '?' . http_build_query($params);
    }
    return $url . ($ancre !== '' ? '#' . $ancre : '');
}

/*
 * Attribut href complet d'un lien interne. S'utilise ainsi : <a <?= lien('services/', 'nettoyage') ?>>
 * Dans la version de démonstration, les pages sont réunies en une seule : le lien devient une ancre.
 */
function lien($chemin = '', $ancre = '', array $params = [])
{
    if (APERCU) {
        $route = $chemin === '' ? 'accueil' : trim($chemin, '/');
        if ($route === 'admin') {
            $route = 'gestion';
        }
        return 'href="#' . e($route) . '"'
            . ($ancre !== '' ? ' data-ancre="' . e($ancre) . '"' : '')
            . ($params ? ' data-params="' . e(json_encode($params)) . '"' : '');
    }
    return 'href="' . e(adresse($chemin, $ancre, $params)) . '"';
}

function ressource($chemin)
{
    $fichier = RACINE . '/ressources/' . $chemin;
    $version = (!APERCU && is_file($fichier)) ? '?v=' . filemtime($fichier) : '';
    return (APERCU ? '' : base()) . 'ressources/' . $chemin . $version;
}

function navigation()
{
    return [
        ['id' => 'services', 'chemin' => 'services/', 'titre' => 'Services'],
        ['id' => 'tarifs', 'chemin' => 'tarifs/', 'titre' => 'Tarifs'],
        ['id' => 'pc-sur-mesure', 'chemin' => 'pc-sur-mesure/', 'titre' => 'PC sur mesure'],
        ['id' => 'configurateur', 'chemin' => 'configurateur/', 'titre' => 'Configurateur'],
        ['id' => 'sites-web', 'chemin' => 'sites-web/', 'titre' => 'Sites web'],
        ['id' => 'contact', 'chemin' => 'contact/', 'titre' => 'Contact'],
    ];
}

/* « 04 75 00 00 00 » à partir de ce qui a été saisi */
function telephone_lisible($numero = null)
{
    $numero = $numero !== null ? $numero : reglage('entreprise.telephone');
    $chiffres = preg_replace('/\D+/', '', $numero);
    if (strlen($chiffres) === 10 && $chiffres[0] === '0') {
        return trim(chunk_split($chiffres, 2, ' '));
    }
    return $numero;
}

function telephone_lien($numero = null)
{
    $numero = $numero !== null ? $numero : reglage('entreprise.telephone');
    $chiffres = preg_replace('/[^\d+]/', '', $numero);
    if (strlen($chiffres) === 10 && $chiffres[0] === '0') {
        $chiffres = '+33' . substr($chiffres, 1);
    }
    return 'tel:' . $chiffres;
}

function nom_marque_html()
{
    $nom = reglage('entreprise.nom');
    $coupe = strrpos($nom, ' ');
    if ($coupe === false) {
        return '<span class="marque__fort">' . e($nom) . '</span>';
    }
    return '<span class="marque__leger">' . e(substr($nom, 0, $coupe)) . '</span> <span class="marque__fort">' . e(substr($nom, $coupe + 1)) . '</span>';
}

/* Données structurées lues par Google pour la fiche locale. */
function donnees_structurees()
{
    $r = reglages();
    $e = $r['entreprise'];
    $jours = ['lun' => 'Monday', 'mar' => 'Tuesday', 'mer' => 'Wednesday', 'jeu' => 'Thursday', 'ven' => 'Friday', 'sam' => 'Saturday', 'dim' => 'Sunday'];
    $horaires = [];
    foreach ($r['horaires'] as $cle => $plages) {
        foreach ($plages as $p) {
            $horaires[] = ['@type' => 'OpeningHoursSpecification', 'dayOfWeek' => $jours[$cle], 'opens' => $p[0], 'closes' => $p[1]];
        }
    }
    $adresse = ['@type' => 'PostalAddress', 'addressLocality' => $e['ville'], 'postalCode' => $e['codePostal'], 'addressCountry' => 'FR'];
    if ($e['afficherAdresse'] && $e['adresse'] !== '') {
        $adresse['streetAddress'] = $e['adresse'];
    }
    $fiche = [
        '@context' => 'https://schema.org',
        '@type' => 'LocalBusiness',
        'name' => $e['nom'],
        'description' => 'Dépannage, nettoyage, upgrade et montage de PC sur mesure, création de sites web. Sur rendez-vous à ' . $e['ville'] . '.',
        'address' => $adresse,
        'areaServed' => array_merge([$e['ville']], array_column($r['zone'], 'nom')),
        'openingHoursSpecification' => $horaires,
    ];
    if ($e['telephone'] !== '') {
        $fiche['telephone'] = substr(telephone_lien(), 4);
    }
    if ($e['email'] !== '') {
        $fiche['email'] = $e['email'];
    }
    if ($r['site']['url'] !== '') {
        $fiche['url'] = $r['site']['url'] . '/';
    }
    return '<script type="application/ld+json">' . json_encode($fiche, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . '</script>';
}

/* Bloc de données JSON destiné aux scripts de la page. */
function donnees_pour_script($id, $donnees)
{
    return '<script type="application/json" id="' . e($id) . '">'
        . json_encode($donnees, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) . '</script>';
}

function page_debut(array $o)
{
    $id = $o['id'] ?? 'accueil';
    $GLOBALS['PAGE'] = [
        'id' => $id,
        'profondeur' => $id === 'accueil' ? 0 : 1,
        'absolu' => !empty($o['absolu']),
        'scripts' => $o['scripts'] ?? [],
        'styles' => $o['styles'] ?? [],
    ];
    $r = reglages();
    $e = $r['entreprise'];
    $nom = $e['nom'];
    $titre = $id === 'accueil' ? ($o['titre'] ?? $nom) : ($o['titre'] ?? '') . ' – ' . $nom . ', ' . $e['ville'];
    $description = $o['description'] ?? '';
    $siteUrl = $r['site']['url'];
    $chemin = $id === 'accueil' ? '' : ($id === 'gestion' ? 'admin/' : $id . '/');
    $sombre = !empty($o['sombre']);

    if (!headers_sent()) {
        header('Content-Type: text/html; charset=UTF-8');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('X-Frame-Options: SAMEORIGIN');
    }
    ?>
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($titre) ?></title>
<?php if ($description !== ''): ?>
<meta name="description" content="<?= e($description) ?>">
<?php endif; ?>
<?php if (!empty($o['prive'])): ?>
<meta name="robots" content="noindex, nofollow">
<?php endif; ?>
<meta name="theme-color" content="#05060A">
<meta name="format-detection" content="telephone=no">
<?php if ($siteUrl !== '' && empty($o['prive'])): ?>
<link rel="canonical" href="<?= e($siteUrl . '/' . $chemin) ?>">
<meta property="og:url" content="<?= e($siteUrl . '/' . $chemin) ?>">
<meta property="og:image" content="<?= e($siteUrl . '/ressources/images/partage.jpg') ?>">
<?php endif; ?>
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="<?= e($nom) ?>">
<meta property="og:title" content="<?= e($titre) ?>">
<?php if ($description !== ''): ?>
<meta property="og:description" content="<?= e($description) ?>">
<?php endif; ?>
<link rel="icon" href="<?= e(ressource('images/favicon.svg')) ?>" type="image/svg+xml">
<link rel="preload" href="<?= e(ressource('polices/sofia-sans-extra-condensed.woff2')) ?>" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="<?= e(ressource('polices/sofia-sans.woff2')) ?>" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="<?= e(ressource('css/site.css')) ?>">
<?php foreach ($GLOBALS['PAGE']['styles'] as $style): ?>
<link rel="stylesheet" href="<?= e(ressource('css/' . $style)) ?>" data-style-page>
<?php endforeach; ?>
<?php if (in_array($id, ['accueil', 'contact'], true)) {
        echo donnees_structurees() . "\n";
    } ?>
</head>
<body data-page="<?= e($id) ?>" data-mode="<?= APERCU ? 'apercu' : 'site' ?>" data-base="<?= e(APERCU ? '' : base()) ?>"<?= $sombre ? ' class="page-nuit"' : '' ?>>
<a class="evitement" href="#contenu">Aller au contenu</a>
<?php if (APERCU): ?>
<p class="bandeau-apercu" role="note"><strong>Aperçu de démonstration.</strong> Les réservations, demandes et prix saisis ici restent dans votre navigateur et rien n'est envoyé. Tout devient réel une fois le site en ligne.</p>
<?php endif; ?>
<?php if (empty($o['prive'])): ?>
<header class="entete" data-entete>
  <div class="entete__barre conteneur">
    <a class="marque" <?= lien('') ?> aria-label="<?= e($nom) ?>, retour à l'accueil">
      <?= logo_svg(22) ?>
      <span class="marque__nom"><?= nom_marque_html() ?></span>
    </a>
    <nav class="nav" aria-label="Navigation principale">
      <ul class="nav__liste">
<?php foreach (navigation() as $entree): ?>
        <li><a class="nav__lien" <?= lien($entree['chemin']) ?> data-nav="<?= e($entree['id']) ?>"<?= $entree['id'] === $id ? ' aria-current="page"' : '' ?>><?= e($entree['titre']) ?></a></li>
<?php endforeach; ?>
      </ul>
    </nav>
    <a class="bouton bouton--signal entete__cta" <?= lien('reservation/') ?>>Réserver un dépôt</a>
    <button class="entete__menu" type="button" aria-expanded="false" aria-controls="menu-mobile" data-menu-bouton>
      <span class="entete__menu-texte">Menu</span>
      <span class="entete__menu-traits" aria-hidden="true"><i></i><i></i></span>
    </button>
  </div>
  <div class="menu-mobile" id="menu-mobile" hidden data-menu>
    <nav class="conteneur" aria-label="Navigation mobile">
      <ul class="menu-mobile__liste">
        <li><a <?= lien('') ?> data-nav="accueil"<?= $id === 'accueil' ? ' aria-current="page"' : '' ?>>Accueil</a></li>
<?php foreach (navigation() as $entree): ?>
        <li><a <?= lien($entree['chemin']) ?> data-nav="<?= e($entree['id']) ?>"<?= $entree['id'] === $id ? ' aria-current="page"' : '' ?>><?= e($entree['titre']) ?></a></li>
<?php endforeach; ?>
      </ul>
      <a class="bouton bouton--signal bouton--large" <?= lien('reservation/') ?>>Réserver un dépôt <?= icone('fleche', 18) ?></a>
<?php if ($e['telephone'] !== ''): ?>
      <p class="menu-mobile__tel"><a href="<?= e(telephone_lien()) ?>"><?= icone('telephone', 18) ?> <?= e(telephone_lisible()) ?></a></p>
<?php endif; ?>
    </nav>
  </div>
</header>
<?php endif; ?>
<?php
}

function page_fin(array $o = [])
{
    $r = reglages();
    $e = $r['entreprise'];
    $prive = !empty($o['prive']);
    if (!$prive):
        ?>
<footer class="pied">
  <div class="conteneur pied__grille">
    <div class="pied__marque">
      <a class="marque marque--pied" <?= lien('') ?> aria-label="<?= e($e['nom']) ?>, retour à l'accueil">
        <?= logo_svg(26) ?>
        <span class="marque__nom"><?= nom_marque_html() ?></span>
      </a>
      <p class="pied__texte">Dépannage, nettoyage, upgrade et montage de PC sur mesure. Création de sites web. Sur rendez-vous à <?= e($e['ville']) ?>, <?= e($e['departement']) ?>.</p>
      <a class="bouton bouton--signal" <?= lien('reservation/') ?>>Réserver un dépôt <?= icone('fleche', 18) ?></a>
    </div>
    <nav class="pied__colonne" aria-label="L'atelier">
      <h2 class="pied__titre">L'atelier</h2>
      <ul>
        <li><a <?= lien('services/') ?>>Services</a></li>
        <li><a <?= lien('tarifs/') ?>>Tarifs</a></li>
        <li><a <?= lien('reservation/') ?>>Réserver un dépôt</a></li>
        <li><a <?= lien('contact/') ?>>Contact et accès</a></li>
      </ul>
    </nav>
    <nav class="pied__colonne" aria-label="PC et sites web">
      <h2 class="pied__titre">Sur mesure</h2>
      <ul>
        <li><a <?= lien('pc-sur-mesure/') ?>>Montage de PC</a></li>
        <li><a <?= lien('configurateur/') ?>>Configurateur</a></li>
        <li><a <?= lien('pc-sur-mesure/', 'configs') ?>>Configurations conseillées</a></li>
        <li><a <?= lien('sites-web/') ?>>Création de sites web</a></li>
      </ul>
    </nav>
    <div class="pied__colonne">
      <h2 class="pied__titre">Dépôt sur rendez-vous</h2>
      <dl class="pied__horaires">
<?php foreach (horaires_resumes($r) as $ligne): ?>
        <div><dt><?= e($ligne['jours']) ?></dt><dd><?= e($ligne['heures']) ?></dd></div>
<?php endforeach; ?>
      </dl>
      <p class="pied__coordonnees">
        <?= e(trim($e['codePostal'] . ' ' . $e['ville'])) ?>
<?php if ($e['telephone'] !== ''): ?>
        <br><a href="<?= e(telephone_lien()) ?>"><?= e(telephone_lisible()) ?></a>
<?php endif; ?>
<?php if ($e['email'] !== ''): ?>
        <br><a href="mailto:<?= e($e['email']) ?>"><?= e($e['email']) ?></a>
<?php endif; ?>
      </p>
    </div>
  </div>
  <div class="conteneur pied__bas">
    <p>© <?= date('Y') ?> <?= e($e['nom']) ?><?= $e['siret'] !== '' ? ' · SIRET ' . e($e['siret']) : '' ?></p>
    <ul class="pied__liens">
      <li><a <?= lien('mentions-legales/') ?>>Mentions légales</a></li>
      <li><a <?= lien('mentions-legales/', 'donnees') ?>>Données personnelles</a></li>
      <li><a <?= lien('admin/') ?> rel="nofollow">Espace privé</a></li>
    </ul>
  </div>
</footer>
<?php
    endif;
    echo donnees_pour_script('reglages-site', [
        'nom' => $e['nom'],
        'ville' => $e['ville'],
        'codePostal' => $e['codePostal'],
        'telephone' => $e['telephone'],
        'telephoneLisible' => telephone_lisible(),
        'email' => $e['email'],
        'horaires' => $r['horaires'],
        'reservation' => $r['reservation'],
    ]) . "\n" . donnees_pour_script('icones', icones_traces()) . "\n";
    ?>
<script src="<?= e(ressource('js/site.js')) ?>" defer></script>
<script src="<?= e(ressource('js/scene.js')) ?>" defer></script>
<?php foreach ($GLOBALS['PAGE']['scripts'] as $script): ?>
<script src="<?= e(ressource('js/' . $script)) ?>" defer data-script-page></script>
<?php endforeach; ?>
</body>
</html>
<?php
}

/* ---------- petits éléments réutilisés d'une page à l'autre ---------- */

/* En-tête de section : petit libellé technique au-dessus d'un titre. */
function titre_section($libelle, $titre, $niveau = 2, $classe = '')
{
    return '<header class="section__tete' . ($classe !== '' ? ' ' . e($classe) : '') . '">'
        . ($libelle !== '' ? '<p class="libelle">' . e($libelle) . '</p>' : '')
        . '<h' . (int) $niveau . ' class="titre-2">' . $titre . '</h' . (int) $niveau . '></header>';
}

/* Image responsive : ressources/images/<nom>-<largeur>.<format>, produite par outils/images.mjs */
function image($nom, $alt, array $o = [])
{
    $largeurs = $o['largeurs'] ?? [640, 1024, 1600];
    $tailles = $o['tailles'] ?? '100vw';
    $manifeste = lire_json_images();
    $infos = $manifeste[$nom] ?? null;
    if ($infos === null) {
        return '';
    }
    $largeurs = array_values(array_filter($largeurs, function ($l) use ($infos) {
        return in_array($l, $infos['largeurs'], true);
    }));
    if (!$largeurs) {
        $largeurs = $infos['largeurs'];
    }
    $jeu = function ($format) use ($nom, $largeurs) {
        return implode(', ', array_map(function ($l) use ($nom, $format) {
            return ressource("images/$nom-$l.$format") . " {$l}w";
        }, $largeurs));
    };
    $defaut = $largeurs[min(1, count($largeurs) - 1)];
    $attributs = ' width="' . (int) $infos['largeur'] . '" height="' . (int) $infos['hauteur'] . '" alt="' . e($alt) . '"'
        . (empty($o['prioritaire']) ? ' loading="lazy" decoding="async"' : ' fetchpriority="high" decoding="async"')
        . (!empty($o['classe']) ? ' class="' . e($o['classe']) . '"' : '');
    return '<picture><source type="image/webp" srcset="' . e($jeu('webp')) . '" sizes="' . e($tailles) . '">'
        . '<img src="' . e(ressource("images/$nom-$defaut.jpg")) . '" srcset="' . e($jeu('jpg')) . '" sizes="' . e($tailles) . '"' . $attributs . '></picture>';
}

function lire_json_images()
{
    static $cache = null;
    if ($cache === null) {
        $cache = [];
        foreach (['images.json', '3d/rendus.json'] as $nom) {
            $fichier = RACINE . '/ressources/images/' . $nom;
            if (is_file($fichier)) {
                $cache += json_decode((string) file_get_contents($fichier), true) ?: [];
            }
        }
    }
    return $cache;
}

/* ---------- images 3D ---------- */

function sequences_3d()
{
    static $cache = null;
    if ($cache === null) {
        $fichier = RACINE . '/ressources/images/3d/sequences.json';
        $cache = is_file($fichier) ? (json_decode((string) file_get_contents($fichier), true) ?: []) : [];
    }
    return $cache;
}

/* Le PC que l'on fait tourner : une image par angle, affichée par scene.js. */
function visionneuse_tour()
{
    $s = sequences_3d()['tour'] ?? null;
    if ($s === null) {
        return '';
    }
    $base = (APERCU ? '' : base()) . 'ressources/images/3d/tour/';
    $g = (int) $s['tailles']['g'];
    $p = (int) $s['tailles']['p'];
    return '<figure class="tour3d" data-tour3d data-images="' . (int) $s['images'] . '" data-base="' . e($base) . '" data-grande="' . $g . '" data-petite="' . $p . '"'
        . ' tabindex="0" role="img" aria-label="Tour gaming noire à parois de verre, vue en 3D. Les flèches gauche et droite la font tourner.">'
        . '<img class="tour3d__image" src="' . e($base . 'g-000.webp') . '" srcset="' . e($base . 'p-000.webp') . ' ' . $p . 'w, ' . e($base . 'g-000.webp') . ' ' . $g . 'w"'
        . ' sizes="(max-width: 960px) 100vw, 52vw" width="' . $g . '" height="' . $g . '" alt="" fetchpriority="high" decoding="async" draggable="false">'
        . '<canvas class="tour3d__toile" width="' . $g . '" height="' . $g . '" aria-hidden="true"></canvas>'
        . '<span class="tour3d__jauge" aria-hidden="true"><i></i></span>'
        . '<figcaption class="tour3d__aide">' . icone('rotation', 18) . ' Faites glisser pour le tourner</figcaption>'
        . '</figure>';
}

/* Étiquettes de la vue éclatée : groupe du modèle 3D, texte, côté du texte, décalage du point (fractions de l'image). */
function etiquettes_eclate()
{
    return [
        ['haut', 'Ventilateurs d\'extraction', 'droite', 0.0, 0.0],
        ['arriere', 'Ventilateur arrière', 'gauche', 0.0, 0.0],
        ['pompe', 'Watercooling', 'gauche', -0.01, -0.04],
        ['memoire', 'Mémoire', 'gauche', -0.02, -0.075],
        ['carte_mere', 'Carte mère', 'droite', 0.03, 0.105],
        ['alimentation', 'Alimentation', 'gauche', -0.03, 0.02],
        ['gpu', 'Carte graphique', 'gauche', -0.115, 0.0],
        ['lateral', 'Radiateur 360 mm', 'droite', -0.01, -0.19],
        ['bas', 'Ventilateurs d\'aspiration', 'droite', 0.07, 0.03],
        ['chassis', 'Boîtier', 'droite', 0.105, -0.215],
        ['vitre_cote', 'Vitre latérale', 'droite', 0.0, -0.12],
    ];
}

/* La vue éclatée : le PC s'ouvre à mesure que la page défile (scene.js). $texte est le bloc affiché à côté. */
function vue_eclatee($texte, $id = '')
{
    $s = sequences_3d()['eclate'] ?? null;
    if ($s === null) {
        return '<section class="section plan-fond"' . ($id !== '' ? ' aria-labelledby="' . e($id) . '"' : '') . '><div class="conteneur"><div class="duo-image__texte">' . $texte . '</div></div></section>';
    }
    $base = (APERCU ? '' : base()) . 'ressources/images/3d/eclate/';
    $n = (int) $s['images'];
    $derniere = sprintf('%03d', $n - 1);
    $etiquettes = '';
    $rang = 0;
    $secondaires = ['arriere', 'memoire', 'alimentation', 'chassis', 'vitre_cote'];
    foreach (etiquettes_eclate() as [$groupe, $nom, $cote, $dx, $dy]) {
        $point = $s['reperes'][$groupe] ?? null;
        if ($point === null) {
            continue;
        }
        $etiquettes .= '<li class="eclate__etiquette' . ($cote === 'gauche' ? ' eclate__etiquette--gauche' . ($point[0] + $dx < 0.42 ? ' eclate__etiquette--retour' : '') : ($point[0] + $dx > 0.58 ? ' eclate__etiquette--bord' : ''))
            . (in_array($groupe, $secondaires, true) ? ' eclate__etiquette--secondaire' : '') . '" style="--x:' . round($point[0] + $dx, 4) . ';--y:' . round($point[1] + $dy, 4) . ';--rang:' . $rang++ . '">' . e($nom) . '</li>';
    }
    return '<section class="eclate" data-eclate data-images="' . $n . '" data-base="' . e($base) . '" data-grande="' . (int) $s['tailles']['g'] . '" data-petite="' . (int) $s['tailles']['p'] . '"'
        . ($id !== '' ? ' aria-labelledby="' . e($id) . '"' : '') . ' style="--rapport:' . (int) $s['largeur'] . ' / ' . (int) $s['hauteur'] . ';--rapport-nombre:' . round($s['largeur'] / max(1, $s['hauteur']), 4) . '">'
        . '<div class="eclate__piste"><div class="eclate__scene">'
        . '<div class="eclate__texte">' . $texte . '</div>'
        . '<div class="eclate__vue">'
        . '<img class="eclate__image" src="' . e($base . 'g-' . $derniere . '.webp') . '" srcset="' . e($base . 'p-' . $derniere . '.webp') . ' ' . (int) $s['tailles']['p'] . 'w, ' . e($base . 'g-' . $derniere . '.webp') . ' ' . (int) $s['tailles']['g'] . 'w"'
        . ' sizes="(max-width: 960px) 100vw, 60vw" width="' . (int) $s['largeur'] . '" height="' . (int) $s['hauteur'] . '" loading="lazy" decoding="async"'
        . ' alt="Vue éclatée d\'un PC gaming : boîtier, carte mère, carte graphique, mémoire, watercooling, alimentation et ventilateurs séparés les uns des autres.">'
        . '<canvas class="eclate__toile" width="' . (int) $s['largeur'] . '" height="' . (int) $s['hauteur'] . '" aria-hidden="true"></canvas>'
        . '<ol class="eclate__etiquettes" aria-hidden="true">' . $etiquettes . '</ol>'
        . '</div>'
        . '<span class="eclate__progression" aria-hidden="true"><i></i></span>'
        . '</div></div></section>';
}

/* Image de fond d'une tête de page. $piece : un composant détouré, posé à droite, plutôt qu'une image pleine. */
function tete_fond($nom, $piece = false, $cadrage = '')
{
    if (!isset(lire_json_images()[$nom])) {
        return '';
    }
    return '<div class="tete-page__fond' . ($piece ? ' tete-page__fond--piece' : '') . '"' . ($cadrage !== '' ? ' style="--cadrage:' . e($cadrage) . '"' : '') . ' aria-hidden="true">'
        . image($nom, '', ['tailles' => $piece ? '(max-width: 900px) 100vw, 60vw' : '100vw', 'prioritaire' => true]) . '</div>';
}
function tete_classe($nom, $piece = false)
{
    return isset(lire_json_images()[$nom]) ? ($piece ? ' tete-page--image tete-page--piece' : ' tete-page--image') : '';
}

/* Photo du village avec son crédit, ou rappel des horaires si aucune photo n'est installée. */
function bloc_photo_lieu()
{
    $infos = lire_json_images()['donzere'] ?? null;
    if ($infos !== null) {
        return '<figure class="zone__photo">'
            . image('donzere', $infos['alt'] ?? '', ['tailles' => '(max-width: 900px) 100vw, 55vw'])
            . (!empty($infos['credit']) ? '<figcaption class="zone__credit">' . e($infos['credit']) . '</figcaption>' : '')
            . '</figure>';
    }
    $lignes = '';
    foreach (horaires_resumes() as $ligne) {
        $lignes .= '<tr' . ($ligne['ferme'] ? ' class="ferme"' : '') . '><th scope="row">' . e($ligne['jours']) . '</th><td>' . e($ligne['heures']) . '</td></tr>';
    }
    return '<div class="formulaire-bloc"><p class="libelle">Horaires de dépôt</p><table class="horaires"><tbody>' . $lignes . '</tbody></table></div>';
}

/* Dernier bloc de chaque page : l'invitation à réserver. */
function bandeau_final($titre = 'Un PC à remettre d\'aplomb ?', $texte = 'Réservez un créneau de dépôt : c\'est gratuit, et vous savez combien coûtera la réparation avant qu\'elle commence.')
{
    $tel = reglage('entreprise.telephone');
    $fond = isset(lire_json_images()['3d/gros-plan-haut'])
        ? '<div class="appel-scene__fond" aria-hidden="true">' . image('3d/gros-plan-haut', '', ['tailles' => '100vw']) . '</div>' : '';
    return '<section class="appel-scene" aria-label="Réserver">' . $fond . '<div class="conteneur appel"><div class="pile" style="--ecart:22px">'
        . '<h2 class="titre-2">' . e($titre) . '</h2><p class="chapeau">' . e($texte) . '</p></div>'
        . '<div class="appel__actions"><a class="bouton bouton--signal" ' . lien('reservation/') . '>Réserver un dépôt ' . icone('fleche', 18) . '</a>'
        . ($tel !== '' ? '<a class="bouton" href="' . e(telephone_lien()) . '">' . icone('telephone', 18) . ' ' . e(telephone_lisible()) . '</a>'
            : '<a class="bouton" ' . lien('contact/') . '>Nous écrire</a>')
        . '</div></div></section>';
}

/* Tableau des prix d'une famille de prestations. */
function tableau_tarifs(array $groupe, $legende = '')
{
    $h = '<table class="bareme">' . ($legende !== '' ? '<caption>' . e($legende) . '</caption>' : '') . '<tbody>';
    foreach ($groupe['lignes'] as $ligne) {
        $prix = prix_lisible($ligne);
        $h .= '<tr><th scope="row">' . e($ligne['nom']) . ($ligne['detail'] !== '' ? '<small>' . e($ligne['detail']) . '</small>' : '') . '</th>'
            . '<td' . ($prix === 'Sur devis' ? ' class="sur-devis"' : '') . ' data-tarif="' . e($ligne['id']) . '">' . e($prix) . '</td></tr>';
    }
    return $h . '</tbody></table>';
}

function groupe_tarifs($id)
{
    foreach (tarifs() as $groupe) {
        if ($groupe['id'] === $id) {
            return $groupe;
        }
    }
    return null;
}

/* Mention légale à placer sous les prix. */
function mention_prix()
{
    return reglage('entreprise.tvaNonApplicable', false)
        ? 'Prix nets, main-d\'œuvre seule. TVA non applicable, article 293 B du CGI. Les pièces sont chiffrées à part sur le devis.'
        : 'Prix TTC, main-d\'œuvre seule. Les pièces sont chiffrées à part sur le devis.';
}

/* Formulaire de message commun aux pages Contact et Sites web. */
function formulaire_message($type, $titreBouton, $champsEnPlus = '')
{
    $id = 'f-' . $type;
    return '<form class="formulaire-bloc" data-formulaire="message" data-type="' . e($type) . '" novalidate>'
        . '<div class="grille-champs">'
        . '<div class="champ"><label for="' . $id . '-nom">Votre nom</label><input id="' . $id . '-nom" name="nom" type="text" autocomplete="name" required><p class="champ__erreur" data-erreur="nom" hidden></p></div>'
        . '<div class="champ"><label for="' . $id . '-tel">Téléphone</label><input id="' . $id . '-tel" name="telephone" type="tel" autocomplete="tel" inputmode="tel"></div>'
        . '<div class="champ champ--large"><label for="' . $id . '-email">Adresse e-mail</label><input id="' . $id . '-email" name="email" type="email" autocomplete="email"><p class="champ__erreur" data-erreur="email" hidden></p></div>'
        . $champsEnPlus
        . '<div class="champ champ--large"><label for="' . $id . '-message">Votre message</label><textarea id="' . $id . '-message" name="message" rows="5" required></textarea><p class="champ__erreur" data-erreur="message" hidden></p></div>'
        . '</div>'
        . '<div class="piege" aria-hidden="true"><label for="' . $id . '-site">Ne pas remplir</label><input id="' . $id . '-site" name="site_web" type="text" tabindex="-1" autocomplete="off"></div>'
        . '<label class="case"><input type="checkbox" name="accord" value="1" required><span>J\'accepte que mes coordonnées servent à me répondre. Elles ne sont ni revendues ni utilisées pour de la publicité. <a ' . lien('mentions-legales/', 'donnees') . '>En savoir plus</a></span></label>'
        . '<p class="champ__erreur" data-erreur="accord" hidden></p>'
        . '<p class="message message--erreur" data-erreur="general" hidden></p>'
        . '<div><button class="bouton bouton--signal" type="submit">' . e($titreBouton) . ' ' . icone('fleche', 18) . '</button></div>'
        . '</form>';
}
