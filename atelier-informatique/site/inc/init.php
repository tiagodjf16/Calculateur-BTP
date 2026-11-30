<?php
/*
 * Amorçage commun à toutes les pages et à l'API.
 * Rien à modifier ici : les coordonnées, horaires et tarifs se règlent dans l'espace privé (/admin/).
 */
if (isset($_SERVER['SCRIPT_FILENAME']) && realpath($_SERVER['SCRIPT_FILENAME']) === __FILE__) {
    http_response_code(404);
    exit;
}
if (!defined('ATELIER')) {
    define('ATELIER', true);
}
error_reporting(E_ALL);
ini_set('display_errors', '0');
date_default_timezone_set('Europe/Paris');
if (function_exists('mb_internal_encoding')) {
    mb_internal_encoding('UTF-8');
}

define('RACINE', dirname(__DIR__));
define('DOSSIER_DONNEES', getenv('ATELIER_DONNEES') ? getenv('ATELIER_DONNEES') : RACINE . '/donnees');
/* Mode aperçu : sert à fabriquer la version de démonstration (outils/apercu.mjs). */
define('APERCU', getenv('ATELIER_APERCU') === '1');
define('VERSION_SITE', '1.0');

/* Fonctions absentes de PHP 7.4 */
if (!function_exists('str_starts_with')) {
    function str_starts_with($botte, $aiguille)
    {
        return $aiguille === '' || strncmp($botte, $aiguille, strlen($aiguille)) === 0;
    }
}
if (!function_exists('str_contains')) {
    function str_contains($botte, $aiguille)
    {
        return $aiguille === '' || strpos($botte, $aiguille) !== false;
    }
}

/* Heure courante (remplaçable pendant les essais automatiques). */
function maintenant()
{
    $force = getenv('ATELIER_MAINTENANT');
    return $force ? (int) strtotime($force) : time();
}

/* Longueur et découpe de texte, avec ou sans l'extension mbstring. */
function longueur($texte)
{
    return function_exists('mb_strlen') ? mb_strlen($texte) : strlen(utf8_decode_simple($texte));
}
function couper($texte, $max)
{
    if (longueur($texte) <= $max) {
        return $texte;
    }
    return function_exists('mb_substr') ? mb_substr($texte, 0, $max) : substr($texte, 0, $max);
}
function utf8_decode_simple($texte)
{
    return preg_replace('/[\x80-\xBF]/', '', $texte);
}

foreach (['donnees', 'reglages', 'securite', 'agenda', 'courriel', 'contenu', 'catalogue', 'icones', 'gabarit'] as $module) {
    require __DIR__ . '/' . $module . '.php';
}
