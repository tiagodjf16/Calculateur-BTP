<?php
if (!defined('ATELIER')) {
    http_response_code(404);
    exit;
}
/*
 * Agenda des dépôts : créneaux ouverts, créneaux pris, réservations.
 * La même logique existe côté navigateur pour la version de démonstration
 * (ressources/js/demo.js) : toute modification doit être reportée des deux côtés.
 */

define('JOURS_SEMAINE', ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim']);
define('JOURS_LONGS', ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']);
define('MOIS_LONGS', ['', 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']);

function en_minutes($heure)
{
    return (int) substr($heure, 0, 2) * 60 + (int) substr($heure, 3, 2);
}

function en_heure($minutes)
{
    return sprintf('%02d:%02d', intdiv($minutes, 60), $minutes % 60);
}

function cle_jour($date)
{
    return JOURS_SEMAINE[(int) date('N', strtotime($date . ' 12:00:00')) - 1];
}

/* « mardi 2 décembre » */
function date_longue($date, $avecAnnee = false)
{
    $t = strtotime($date . ' 12:00:00');
    $jour = (int) date('j', $t);
    return JOURS_LONGS[(int) date('N', $t) - 1] . ' ' . ($jour === 1 ? '1er' : $jour) . ' ' . MOIS_LONGS[(int) date('n', $t)]
        . ($avecAnnee ? ' ' . date('Y', $t) : '');
}

/* « 9 h 30 », « 14 h » */
function heure_lisible($heure)
{
    $h = (int) substr($heure, 0, 2);
    $m = substr($heure, 3, 2);
    return $h . ' h' . ($m === '00' ? '' : ' ' . $m);
}

/* Dimanche de Pâques (algorithme de Meeus), sans dépendre de l'extension « calendar ». */
function dimanche_de_paques($annee)
{
    $a = $annee % 19;
    $b = intdiv($annee, 100);
    $c = $annee % 100;
    $d = intdiv($b, 4);
    $e = $b % 4;
    $f = intdiv($b + 8, 25);
    $g = intdiv($b - $f + 1, 3);
    $h = (19 * $a + $b - $d - $g + 15) % 30;
    $i = intdiv($c, 4);
    $k = $c % 4;
    $l = (32 + 2 * $e + 2 * $i - $h - $k) % 7;
    $m = intdiv($a + 11 * $h + 22 * $l, 451);
    $mois = intdiv($h + $l - 7 * $m + 114, 31);
    $jour = (($h + $l - 7 * $m + 114) % 31) + 1;
    return sprintf('%04d-%02d-%02d', $annee, $mois, $jour);
}

/* Jours fériés de France métropolitaine. */
function jours_feries($annee)
{
    static $cache = [];
    if (isset($cache[$annee])) {
        return $cache[$annee];
    }
    $paques = strtotime(dimanche_de_paques($annee) . ' 12:00:00');
    $plus = function ($jours) use ($paques) {
        return date('Y-m-d', $paques + $jours * 86400);
    };
    $cache[$annee] = [
        "$annee-01-01" => 'Jour de l\'an',
        $plus(1) => 'Lundi de Pâques',
        "$annee-05-01" => 'Fête du Travail',
        "$annee-05-08" => 'Victoire 1945',
        $plus(39) => 'Ascension',
        $plus(50) => 'Lundi de Pentecôte',
        "$annee-07-14" => 'Fête nationale',
        "$annee-08-15" => 'Assomption',
        "$annee-11-01" => 'Toussaint',
        "$annee-11-11" => 'Armistice',
        "$annee-12-25" => 'Noël',
    ];
    return $cache[$annee];
}

/* Motif de fermeture d'une journée, ou null si l'atelier est ouvert ce jour-là. */
function motif_fermeture($date, array $r)
{
    if (!empty($r['reservation']['fermeJoursFeries'])) {
        $feries = jours_feries((int) substr($date, 0, 4));
        if (isset($feries[$date])) {
            return $feries[$date];
        }
    }
    foreach ($r['reservation']['fermetures'] as $f) {
        if ($date >= $f['du'] && $date <= $f['au']) {
            return $f['motif'] !== '' ? $f['motif'] : 'Atelier fermé';
        }
    }
    if (empty($r['horaires'][cle_jour($date)])) {
        return 'Fermé';
    }
    return null;
}

/* Heures de début de tous les créneaux d'une journée, d'après les horaires. */
function creneaux_theoriques($date, array $r)
{
    $duree = max(10, (int) $r['reservation']['dureeCreneau']);
    $heures = [];
    foreach ($r['horaires'][cle_jour($date)] ?? [] as $plage) {
        for ($t = en_minutes($plage[0]); $t + $duree <= en_minutes($plage[1]); $t += $duree) {
            $heures[] = en_heure($t);
        }
    }
    return $heures;
}

function reservations()
{
    return lire_donnees('reservations');
}

/* Nombre de dépôts déjà prévus par créneau (« 2026-12-02 09:30 » => 1). */
function occupation(array $reservations)
{
    $prises = [];
    foreach ($reservations as $res) {
        if (in_array($res['statut'] ?? '', ['nouvelle', 'confirmee', 'terminee', 'blocage'], true)) {
            $cle = $res['date'] . ' ' . $res['heure'];
            $prises[$cle] = ($prises[$cle] ?? 0) + (($res['statut'] === 'blocage') ? 99 : 1);
        }
    }
    return $prises;
}

/*
 * Disponibilités jour par jour entre deux dates incluses.
 * Renvoie ['2026-12-02' => ['ferme' => null | 'motif', 'creneaux' => [['h' => '09:00', 'libre' => true], ...]]]
 */
function disponibilites($du, $au, ?array $r = null, ?array $reservations = null)
{
    $r = $r ?? reglages();
    $prises = occupation($reservations ?? reservations());
    $places = max(1, (int) $r['reservation']['placesParCreneau']);
    $maintenant = maintenant();
    $premier = $maintenant + (int) $r['reservation']['delaiMiniHeures'] * 3600;
    $dernierJour = date('Y-m-d', $maintenant + (int) $r['reservation']['horizonJours'] * 86400);
    $aujourdhui = date('Y-m-d', $maintenant);

    $jours = [];
    for ($t = strtotime($du . ' 12:00:00'), $fin = strtotime($au . ' 12:00:00'); $t <= $fin; $t += 86400) {
        $date = date('Y-m-d', $t);
        if ($date < $aujourdhui) {
            $jours[$date] = ['ferme' => 'Passé', 'creneaux' => []];
            continue;
        }
        if ($date > $dernierJour) {
            $jours[$date] = ['ferme' => 'Agenda pas encore ouvert', 'creneaux' => []];
            continue;
        }
        $motif = motif_fermeture($date, $r);
        if ($motif !== null) {
            $jours[$date] = ['ferme' => $motif, 'creneaux' => []];
            continue;
        }
        $creneaux = [];
        foreach (creneaux_theoriques($date, $r) as $heure) {
            $libre = strtotime("$date $heure:00") >= $premier && ($prises["$date $heure"] ?? 0) < $places;
            $creneaux[] = ['h' => $heure, 'libre' => $libre];
        }
        $jours[$date] = ['ferme' => null, 'creneaux' => $creneaux];
    }
    return $jours;
}

/* Premier créneau libre à partir d'aujourd'hui, ou null. */
function prochain_creneau(?array $r = null)
{
    $r = $r ?? reglages();
    $debut = date('Y-m-d', maintenant());
    $fin = date('Y-m-d', maintenant() + (int) $r['reservation']['horizonJours'] * 86400);
    foreach (disponibilites($debut, $fin, $r) as $date => $jour) {
        foreach ($jour['creneaux'] as $c) {
            if ($c['libre']) {
                return ['date' => $date, 'heure' => $c['h']];
            }
        }
    }
    return null;
}

/* Résumé lisible des horaires : [['jours' => 'Lundi au vendredi', 'heures' => '9 h – 12 h, 14 h – 18 h 30'], ...] */
function horaires_resumes(?array $r = null)
{
    $r = $r ?? reglages();
    $groupes = [];
    foreach (JOURS_SEMAINE as $i => $cle) {
        $plages = $r['horaires'][$cle] ?? [];
        $texte = $plages ? implode(', ', array_map(function ($p) {
            return heure_lisible($p[0]) . ' – ' . heure_lisible($p[1]);
        }, $plages)) : 'Fermé';
        $dernier = count($groupes) - 1;
        if ($dernier >= 0 && $groupes[$dernier]['heures'] === $texte) {
            $groupes[$dernier]['fin'] = $i;
        } else {
            $groupes[] = ['debut' => $i, 'fin' => $i, 'heures' => $texte];
        }
    }
    return array_map(function ($g) {
        $noms = JOURS_LONGS;
        if ($g['debut'] === $g['fin']) {
            $jours = ucfirst($noms[$g['debut']]);
        } elseif ($g['fin'] - $g['debut'] === 1) {
            $jours = ucfirst($noms[$g['debut']]) . ' et ' . $noms[$g['fin']];
        } else {
            $jours = ucfirst($noms[$g['debut']]) . ' au ' . $noms[$g['fin']];
        }
        return ['jours' => $jours, 'heures' => $g['heures'], 'ferme' => $g['heures'] === 'Fermé'];
    }, $groupes);
}

/* ---------- prestations proposées à la réservation ---------- */

function prestations_reservables()
{
    return [
        'depannage' => ['nom' => 'Panne ou dépannage', 'aide' => 'Le PC ne démarre plus, plante, affiche une erreur'],
        'lenteur' => ['nom' => 'PC lent', 'aide' => 'Démarrage interminable, tout rame, virus possible'],
        'nettoyage' => ['nom' => 'Nettoyage et pâte thermique', 'aide' => 'Il chauffe, souffle fort ou n\'a jamais été ouvert'],
        'upgrade' => ['nom' => 'Upgrade', 'aide' => 'SSD, mémoire, carte graphique, alimentation…'],
        'montage' => ['nom' => 'Montage d\'un PC', 'aide' => 'Vous apportez les pièces ou on les commande ensemble'],
        'installation' => ['nom' => 'Installation et réglages', 'aide' => 'Windows, pilotes, transfert de données, mise en service'],
        'autre' => ['nom' => 'Autre demande', 'aide' => 'Expliquez-nous, on vous dira si on sait faire'],
    ];
}

function appareils_reservables()
{
    return ['fixe' => 'PC fixe', 'portable' => 'PC portable', 'autre' => 'Autre appareil'];
}

/*
 * Enregistre une demande de dépôt. Renvoie ['ok' => true, 'reservation' => [...]]
 * ou ['ok' => false, 'erreurs' => ['champ' => 'message']].
 */
function creer_reservation(array $saisie)
{
    $nettoie = function ($cle, $max) use ($saisie) {
        $v = isset($saisie[$cle]) && is_string($saisie[$cle]) ? $saisie[$cle] : '';
        $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/', '', $v);
        return couper(trim($v), $max);
    };
    $res = [
        'prestation' => $nettoie('prestation', 30),
        'appareil' => $nettoie('appareil', 20),
        'modele' => $nettoie('modele', 80),
        'description' => $nettoie('description', 1500),
        'date' => $nettoie('date', 10),
        'heure' => $nettoie('heure', 5),
        'nom' => preg_replace('/\s+/', ' ', $nettoie('nom', 80)),
        'telephone' => $nettoie('telephone', 25),
        'email' => $nettoie('email', 120),
    ];
    $erreurs = [];
    if (!isset(prestations_reservables()[$res['prestation']])) {
        $erreurs['prestation'] = 'Choisissez le type de demande.';
    }
    if (!isset(appareils_reservables()[$res['appareil']])) {
        $erreurs['appareil'] = 'Indiquez le type d\'appareil.';
    }
    if (longueur($res['description']) < 10) {
        $erreurs['description'] = 'Décrivez le problème en quelques mots (10 caractères au moins).';
    }
    if (longueur($res['nom']) < 2) {
        $erreurs['nom'] = 'Indiquez votre nom.';
    }
    $chiffres = preg_replace('/\D+/', '', $res['telephone']);
    if (strlen($chiffres) < 9 || strlen($chiffres) > 15 || !preg_match('/^[0-9+().\s\-]+$/', $res['telephone'])) {
        $erreurs['telephone'] = 'Indiquez un numéro de téléphone valide.';
    }
    if ($res['email'] !== '' && !filter_var($res['email'], FILTER_VALIDATE_EMAIL)) {
        $erreurs['email'] = 'Cette adresse e-mail semble incomplète.';
    }
    if (empty($saisie['accord'])) {
        $erreurs['accord'] = 'Merci de cocher la case pour que l\'on puisse vous recontacter.';
    }
    if (!date_valide($res['date']) || !heure_valide($res['heure'])) {
        $erreurs['creneau'] = 'Choisissez un jour et une heure de dépôt.';
    }
    if ($erreurs) {
        return ['ok' => false, 'erreurs' => $erreurs];
    }

    return avec_verrou('reservations', function () use ($res) {
        $toutes = reservations();
        $jour = disponibilites($res['date'], $res['date'], null, $toutes)[$res['date']];
        $libre = false;
        foreach ($jour['creneaux'] as $c) {
            if ($c['h'] === $res['heure'] && $c['libre']) {
                $libre = true;
            }
        }
        if (!$libre) {
            return ['ok' => false, 'erreurs' => ['creneau' => 'Ce créneau vient d\'être pris ou n\'est plus disponible. Choisissez-en un autre.']];
        }
        do {
            $ref = identifiant_aleatoire(3) . '-' . identifiant_aleatoire(3);
        } while (array_filter($toutes, function ($x) use ($ref) {
            return ($x['ref'] ?? '') === $ref;
        }));
        $res['ref'] = $ref;
        $res['cle'] = bin2hex(random_bytes(12));
        $res['statut'] = 'nouvelle';
        $res['creeLe'] = date('c', maintenant());
        $res['note'] = '';
        $toutes[] = $res;
        if (!ecrire_donnees('reservations', $toutes)) {
            return ['ok' => false, 'erreurs' => ['general' => 'Enregistrement impossible pour le moment. Réessayez ou appelez-nous.']];
        }
        return ['ok' => true, 'reservation' => $res];
    });
}

function trouver_reservation($ref, $cle = null)
{
    foreach (reservations() as $res) {
        if (($res['ref'] ?? '') === $ref && ($res['statut'] ?? '') !== 'blocage') {
            if ($cle !== null && !hash_equals((string) ($res['cle'] ?? ''), (string) $cle)) {
                return null;
            }
            return $res;
        }
    }
    return null;
}

/* Modifie une réservation (statut, note, date, heure). $modifs ne contient que les champs à changer. */
function modifier_reservation($ref, array $modifs)
{
    return avec_verrou('reservations', function () use ($ref, $modifs) {
        $toutes = reservations();
        foreach ($toutes as $i => $res) {
            if (($res['ref'] ?? '') === $ref) {
                foreach (['statut', 'note', 'date', 'heure'] as $champ) {
                    if (array_key_exists($champ, $modifs)) {
                        $toutes[$i][$champ] = $modifs[$champ];
                    }
                }
                $toutes[$i]['modifieLe'] = date('c', maintenant());
                return ecrire_donnees('reservations', $toutes) ? $toutes[$i] : null;
            }
        }
        return null;
    });
}

function supprimer_reservation($ref)
{
    return avec_verrou('reservations', function () use ($ref) {
        $toutes = reservations();
        $restantes = array_values(array_filter($toutes, function ($res) use ($ref) {
            return ($res['ref'] ?? '') !== $ref;
        }));
        return count($restantes) !== count($toutes) && ecrire_donnees('reservations', $restantes);
    });
}

/* Créneau rendu indisponible à la main depuis l'espace privé. */
function bloquer_creneau($date, $heure)
{
    return avec_verrou('reservations', function () use ($date, $heure) {
        $toutes = reservations();
        $toutes[] = ['ref' => 'B-' . identifiant_aleatoire(6), 'statut' => 'blocage', 'date' => $date, 'heure' => $heure, 'creeLe' => date('c', maintenant())];
        return ecrire_donnees('reservations', $toutes);
    });
}

/* ---------- demandes de devis et messages ---------- */

function enregistrer_demande(array $demande)
{
    return avec_verrou('demandes', function () use ($demande) {
        $toutes = lire_donnees('demandes');
        $demande['ref'] = 'D-' . identifiant_aleatoire(5);
        $demande['creeLe'] = date('c', maintenant());
        $demande['statut'] = 'nouvelle';
        $toutes[] = $demande;
        if (count($toutes) > 2000) {
            $toutes = array_slice($toutes, -2000);
        }
        return ecrire_donnees('demandes', $toutes) ? $demande : null;
    });
}
