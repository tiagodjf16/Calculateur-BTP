<?php
if (!defined('ATELIER')) {
    http_response_code(404);
    exit;
}
/*
 * Protection des formulaires publics et de l'espace privé.
 */

/* Empreinte anonyme du visiteur : l'adresse IP n'est jamais enregistrée en clair. */
function empreinte_visiteur()
{
    $sel = lire_donnees('sel');
    if (empty($sel['valeur'])) {
        $sel = ['valeur' => bin2hex(random_bytes(16))];
        ecrire_donnees('sel', $sel);
    }
    return substr(hash('sha256', $sel['valeur'] . '|' . ($_SERVER['REMOTE_ADDR'] ?? 'inconnu')), 0, 20);
}

/*
 * Limite de débit : au plus $max actions de type $famille par visiteur sur $fenetre secondes.
 * Renvoie true si l'action est permise (et la compte), false sinon.
 */
function debit_autorise($famille, $max, $fenetre)
{
    return avec_verrou('debit', function () use ($famille, $max, $fenetre) {
        $journal = lire_donnees('debit');
        $maintenant = time();
        $cle = $famille . ':' . empreinte_visiteur();
        foreach ($journal as $k => $instants) {
            $journal[$k] = array_values(array_filter((array) $instants, function ($t) use ($maintenant) {
                return $t > $maintenant - 86400;
            }));
            if (!$journal[$k]) {
                unset($journal[$k]);
            }
        }
        $recents = array_filter($journal[$cle] ?? [], function ($t) use ($maintenant, $fenetre) {
            return $t > $maintenant - $fenetre;
        });
        if (count($recents) >= $max) {
            ecrire_donnees('debit', $journal);
            return false;
        }
        $journal[$cle][] = $maintenant;
        ecrire_donnees('debit', $journal);
        return true;
    });
}

/* Piège anti-robots : un champ invisible qu'un humain ne remplit jamais. */
function ressemble_a_un_robot(array $corps)
{
    return !empty($corps['site_web']);
}

/* Formulaire validé en moins de trois secondes : presque toujours un robot, parfois un humain très pressé. */
function envoi_trop_rapide(array $corps)
{
    $duree = (int) ($corps['duree'] ?? 0);
    return $duree > 0 && $duree < 3000;
}

/* ---------- espace privé ---------- */

function session_admin()
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    session_name('atelier_espace');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $https,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    @session_start();
}

function admin_installe()
{
    $acces = lire_donnees('acces');
    return !empty($acces['empreinte']);
}

function admin_connecte()
{
    session_admin();
    return !empty($_SESSION['admin']) && !empty($_SESSION['expire']) && $_SESSION['expire'] > time();
}

function admin_ouvrir_session()
{
    session_admin();
    session_regenerate_id(true);
    $_SESSION['admin'] = true;
    $_SESSION['expire'] = time() + 8 * 3600;
    $_SESSION['jeton'] = bin2hex(random_bytes(16));
    return $_SESSION['jeton'];
}

function admin_jeton_valide()
{
    session_admin();
    $recu = $_SERVER['HTTP_X_JETON'] ?? '';
    return !empty($_SESSION['jeton']) && is_string($recu) && hash_equals($_SESSION['jeton'], $recu);
}

function mot_de_passe_acceptable($mdp)
{
    return is_string($mdp) && strlen($mdp) >= 10 && strlen($mdp) <= 200;
}
