<?php
if (!defined('ATELIER')) {
    http_response_code(404);
    exit;
}
/*
 * Réglages du site : valeurs de départ ci-dessous, remplacées par ce qui est saisi
 * dans l'espace privé (/admin/ > Réglages). Inutile de modifier ce fichier.
 */
function reglages_defaut()
{
    return [
        'entreprise' => [
            'nom' => 'Atelier Octet',
            'lettreLogo' => 'O',
            'activite' => 'Atelier informatique',
            'ville' => 'Donzère',
            'codePostal' => '26290',
            'departement' => 'Drôme',
            'adresse' => '',
            'afficherAdresse' => false,
            'telephone' => '',
            'email' => '',
            'whatsapp' => '',
            'responsable' => '',
            'statut' => '',
            'siret' => '',
            'tvaNonApplicable' => false,
            'instagram' => '',
            'facebook' => '',
            'avisGoogle' => '',
        ],
        'horaires' => [
            'lun' => [['09:00', '12:00'], ['14:00', '18:30']],
            'mar' => [['09:00', '12:00'], ['14:00', '18:30']],
            'mer' => [['09:00', '12:00'], ['14:00', '18:30']],
            'jeu' => [['09:00', '12:00'], ['14:00', '18:30']],
            'ven' => [['09:00', '12:00'], ['14:00', '18:30']],
            'sam' => [['09:00', '12:00']],
            'dim' => [],
        ],
        'reservation' => [
            'dureeCreneau' => 30,
            'placesParCreneau' => 1,
            'delaiMiniHeures' => 12,
            'horizonJours' => 42,
            'fermeJoursFeries' => true,
            'fermetures' => [],
        ],
        'notifications' => [
            'email' => '',
            'expediteur' => '',
        ],
        'zone' => [
            ['nom' => 'Pierrelatte', 'minutes' => 10],
            ['nom' => 'Les Granges-Gontardes', 'minutes' => 8],
            ['nom' => 'La Garde-Adhémar', 'minutes' => 12],
            ['nom' => 'Châteauneuf-du-Rhône', 'minutes' => 10],
            ['nom' => 'Viviers', 'minutes' => 10],
            ['nom' => 'Malataverne', 'minutes' => 12],
            ['nom' => 'Saint-Paul-Trois-Châteaux', 'minutes' => 15],
            ['nom' => 'Bourg-Saint-Andéol', 'minutes' => 18],
            ['nom' => 'Montélimar', 'minutes' => 20],
        ],
        'hebergeur' => [
            'nom' => '',
            'adresse' => '',
        ],
        'site' => [
            'url' => '',
        ],
    ];
}

function reglages()
{
    static $cache = null;
    if ($cache === null) {
        $cache = fusionner(reglages_defaut(), lire_donnees('reglages'));
    }
    return $cache;
}

function reglage($chemin, $defaut = '')
{
    $valeur = reglages();
    foreach (explode('.', $chemin) as $cle) {
        if (!is_array($valeur) || !array_key_exists($cle, $valeur)) {
            return $defaut;
        }
        $valeur = $valeur[$cle];
    }
    return $valeur;
}

/* Ce qui reste à renseigner avant la mise en ligne, affiché dans l'espace privé. */
function reglages_manquants()
{
    $r = reglages();
    $manques = [];
    if ($r['entreprise']['telephone'] === '') {
        $manques[] = ['cle' => 'telephone', 'texte' => 'Votre numéro de téléphone'];
    }
    if ($r['entreprise']['email'] === '') {
        $manques[] = ['cle' => 'email', 'texte' => 'Votre adresse e-mail de contact'];
    }
    if ($r['notifications']['email'] === '' && $r['entreprise']['email'] === '') {
        $manques[] = ['cle' => 'notifications', 'texte' => 'L\'adresse qui reçoit les réservations'];
    }
    if ($r['entreprise']['adresse'] === '') {
        $manques[] = ['cle' => 'adresse', 'texte' => 'L\'adresse de l\'atelier (envoyée au client à la confirmation)'];
    }
    if ($r['entreprise']['siret'] === '' || $r['entreprise']['responsable'] === '') {
        $manques[] = ['cle' => 'legal', 'texte' => 'Nom du responsable, statut et SIRET pour les mentions légales'];
    }
    if ($r['hebergeur']['nom'] === '') {
        $manques[] = ['cle' => 'hebergeur', 'texte' => 'Le nom et l\'adresse de votre hébergeur (mentions légales)'];
    }
    return $manques;
}

/* Contrôle et nettoyage de ce que l'espace privé envoie. */
function nettoyer_reglages(array $recu)
{
    $d = reglages_defaut();
    $propre = [];
    $texte = function ($v, $max = 160) {
        return couper(trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', (string) $v)), $max);
    };

    $propre['entreprise'] = [];
    foreach ($d['entreprise'] as $cle => $defaut) {
        $v = $recu['entreprise'][$cle] ?? $defaut;
        $propre['entreprise'][$cle] = is_bool($defaut) ? (bool) $v : $texte($v);
    }
    $lettre = strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $propre['entreprise']['lettreLogo']), 0, 1));
    $propre['entreprise']['lettreLogo'] = $lettre !== '' ? $lettre : 'O';
    if ($propre['entreprise']['nom'] === '') {
        $propre['entreprise']['nom'] = $d['entreprise']['nom'];
    }
    foreach (['email'] as $cle) {
        if ($propre['entreprise'][$cle] !== '' && !filter_var($propre['entreprise'][$cle], FILTER_VALIDATE_EMAIL)) {
            $propre['entreprise'][$cle] = '';
        }
    }
    foreach (['instagram', 'facebook', 'avisGoogle'] as $cle) {
        if ($propre['entreprise'][$cle] !== '' && !preg_match('#^https://#i', $propre['entreprise'][$cle])) {
            $propre['entreprise'][$cle] = '';
        }
    }

    $propre['horaires'] = [];
    foreach (array_keys($d['horaires']) as $jour) {
        $plages = [];
        foreach ((array) ($recu['horaires'][$jour] ?? []) as $plage) {
            if (is_array($plage) && count($plage) === 2 && heure_valide($plage[0]) && heure_valide($plage[1]) && $plage[0] < $plage[1]) {
                $plages[] = [$plage[0], $plage[1]];
            }
        }
        usort($plages, function ($a, $b) {
            return strcmp($a[0], $b[0]);
        });
        $propre['horaires'][$jour] = array_slice($plages, 0, 3);
    }

    $res = $recu['reservation'] ?? [];
    $fermetures = [];
    foreach ((array) ($res['fermetures'] ?? []) as $f) {
        if (is_array($f) && date_valide($f['du'] ?? '') && date_valide($f['au'] ?? '') && $f['du'] <= $f['au']) {
            $fermetures[] = ['du' => $f['du'], 'au' => $f['au'], 'motif' => $texte($f['motif'] ?? '', 60)];
        }
    }
    $propre['reservation'] = [
        'dureeCreneau' => in_array((int) ($res['dureeCreneau'] ?? 30), [15, 20, 30, 45, 60, 90, 120], true) ? (int) $res['dureeCreneau'] : 30,
        'placesParCreneau' => max(1, min(5, (int) ($res['placesParCreneau'] ?? 1))),
        'delaiMiniHeures' => max(0, min(168, (int) ($res['delaiMiniHeures'] ?? 12))),
        'horizonJours' => max(7, min(120, (int) ($res['horizonJours'] ?? 42))),
        'fermeJoursFeries' => !empty($res['fermeJoursFeries']),
        'fermetures' => array_slice($fermetures, 0, 60),
    ];

    $propre['notifications'] = ['email' => '', 'expediteur' => ''];
    foreach (['email', 'expediteur'] as $cle) {
        $v = $texte($recu['notifications'][$cle] ?? '');
        $propre['notifications'][$cle] = ($v !== '' && filter_var($v, FILTER_VALIDATE_EMAIL)) ? $v : '';
    }

    $zone = [];
    foreach ((array) ($recu['zone'] ?? []) as $commune) {
        $nom = $texte(is_array($commune) ? ($commune['nom'] ?? '') : $commune, 50);
        if ($nom !== '') {
            $zone[] = ['nom' => $nom, 'minutes' => max(0, min(180, (int) (is_array($commune) ? ($commune['minutes'] ?? 0) : 0)))];
        }
    }
    $propre['zone'] = array_slice($zone, 0, 30);

    $propre['hebergeur'] = [
        'nom' => $texte($recu['hebergeur']['nom'] ?? ''),
        'adresse' => $texte($recu['hebergeur']['adresse'] ?? '', 200),
    ];
    $url = rtrim($texte($recu['site']['url'] ?? '', 120), '/');
    $propre['site'] = ['url' => preg_match('#^https?://[a-z0-9.\-]+(/.*)?$#i', $url) ? $url : ''];

    return $propre;
}

function heure_valide($h)
{
    return is_string($h) && preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $h) === 1;
}

function date_valide($d)
{
    if (!is_string($d) || !preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $d, $m)) {
        return false;
    }
    return checkdate((int) $m[2], (int) $m[3], (int) $m[1]);
}
