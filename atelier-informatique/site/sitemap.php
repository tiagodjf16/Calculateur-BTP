<?php
/* Plan du site pour les moteurs de recherche : /sitemap.xml (ou /sitemap.php). */
require __DIR__ . '/inc/init.php';

$base = adresse_site();
header('Content-Type: application/xml; charset=UTF-8');
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
foreach (['' => '1.0', 'services/' => '0.9', 'tarifs/' => '0.8', 'pc-sur-mesure/' => '0.9', 'configurateur/' => '0.9', 'reservation/' => '0.8', 'sites-web/' => '0.7', 'contact/' => '0.6', 'mentions-legales/' => '0.2'] as $chemin => $priorite) {
    $fichier = __DIR__ . '/' . $chemin . 'index.php';
    echo '  <url><loc>' . htmlspecialchars($base . '/' . $chemin, ENT_XML1) . '</loc><lastmod>' . date('Y-m-d', is_file($fichier) ? filemtime($fichier) : time()) . '</lastmod><priority>' . $priorite . '</priority></url>' . "\n";
}
echo '</urlset>' . "\n";
