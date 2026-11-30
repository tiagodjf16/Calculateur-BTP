<?php
if (!defined('ATELIER')) {
    http_response_code(404);
    exit;
}
/*
 * Stockage : de simples fichiers dans /donnees/, sans base de données à créer.
 *
 * Chaque fichier porte l'extension .php et commence par une ligne qui coupe court
 * à toute lecture depuis un navigateur : même sur un hébergement qui ignorerait le
 * fichier .htaccess, les réservations et coordonnées des clients restent illisibles
 * de l'extérieur.
 */
define('ENTETE_DONNEES', "<?php http_response_code(404); exit; ?>\n");

function chemin_donnees($nom)
{
    return DOSSIER_DONNEES . '/' . preg_replace('/[^a-z0-9\-]/', '', $nom) . '.json.php';
}

function preparer_dossier_donnees()
{
    if (!is_dir(DOSSIER_DONNEES)) {
        @mkdir(DOSSIER_DONNEES, 0755, true);
    }
    $garde = DOSSIER_DONNEES . '/.htaccess';
    if (is_dir(DOSSIER_DONNEES) && !is_file($garde)) {
        @file_put_contents($garde, "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
    }
    return is_dir(DOSSIER_DONNEES) && is_writable(DOSSIER_DONNEES);
}

function lire_donnees($nom, $defaut = [])
{
    $fichier = chemin_donnees($nom);
    if (!is_file($fichier)) {
        return $defaut;
    }
    $brut = @file_get_contents($fichier);
    if ($brut === false) {
        return $defaut;
    }
    $fin = strpos($brut, "\n");
    $donnees = json_decode($fin === false ? '' : substr($brut, $fin + 1), true);
    return is_array($donnees) ? $donnees : $defaut;
}

/* Écriture en deux temps (fichier provisoire puis renommage) pour ne jamais laisser un fichier à moitié écrit. */
function ecrire_donnees($nom, $donnees)
{
    if (!preparer_dossier_donnees()) {
        return false;
    }
    $fichier = chemin_donnees($nom);
    $provisoire = $fichier . '.' . bin2hex(random_bytes(4)) . '.tmp';
    $json = json_encode($donnees, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    if ($json === false || @file_put_contents($provisoire, ENTETE_DONNEES . $json, LOCK_EX) === false) {
        @unlink($provisoire);
        return false;
    }
    if (!@rename($provisoire, $fichier)) {
        @unlink($provisoire);
        return false;
    }
    return true;
}

/* Verrou : deux clients qui réservent à la même seconde passent l'un après l'autre. */
function avec_verrou($nom, callable $travail)
{
    preparer_dossier_donnees();
    $poignee = @fopen(DOSSIER_DONNEES . '/' . preg_replace('/[^a-z0-9\-]/', '', $nom) . '.verrou', 'c');
    if (!$poignee) {
        return $travail();
    }
    flock($poignee, LOCK_EX);
    try {
        return $travail();
    } finally {
        flock($poignee, LOCK_UN);
        fclose($poignee);
    }
}

/* Fusion des valeurs enregistrées par-dessus les valeurs par défaut (les listes sont remplacées en bloc). */
function fusionner(array $defaut, array $valeurs)
{
    foreach ($valeurs as $cle => $valeur) {
        $estTableauAssociatif = is_array($valeur) && is_array($defaut[$cle] ?? null)
            && $valeur !== [] && array_keys($valeur) !== range(0, count($valeur) - 1)
            && array_keys($defaut[$cle]) !== range(0, count($defaut[$cle]) - 1);
        $defaut[$cle] = $estTableauAssociatif ? fusionner($defaut[$cle], $valeur) : $valeur;
    }
    return $defaut;
}

function identifiant_aleatoire($longueur = 6)
{
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; /* sans I, O, 0, 1 : pas de confusion à la lecture */
    $sortie = '';
    for ($i = 0; $i < $longueur; $i++) {
        $sortie .= $alphabet[random_int(0, strlen($alphabet) - 1)];
    }
    return $sortie;
}
