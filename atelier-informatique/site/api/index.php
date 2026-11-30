<?php
/*
 * Point d'entrée de l'API : /api/?action=...
 * Réponses en JSON. Les actions « admin-… » exigent d'être connecté à l'espace privé.
 */
require dirname(__DIR__) . '/inc/init.php';

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function repondre(array $donnees, $code = 200)
{
    http_response_code($code);
    echo json_encode($donnees, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function refuser($message, $code = 400, array $plus = [])
{
    repondre(array_merge(['ok' => false, 'erreur' => $message], $plus), $code);
}

function corps_json()
{
    $brut = file_get_contents('php://input');
    if (strlen($brut) > 200000) {
        refuser('Demande trop volumineuse.', 413);
    }
    $donnees = json_decode($brut, true);
    return is_array($donnees) ? $donnees : [];
}

function exiger_post()
{
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
        refuser('Cette action attend un envoi de formulaire.', 405);
    }
}

function exiger_admin()
{
    if (!admin_connecte()) {
        refuser('Session expirée. Reconnectez-vous.', 401);
    }
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST' && !admin_jeton_valide()) {
        refuser('Demande refusée par sécurité. Rechargez la page.', 403);
    }
}

function texte_propre($valeur, $max)
{
    $valeur = is_string($valeur) ? $valeur : '';
    return couper(trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/', '', $valeur)), $max);
}

/* Fiche de réservation telle qu'on la montre au client (sans la note interne). */
function reservation_publique(array $res)
{
    return [
        'ref' => $res['ref'],
        'cle' => $res['cle'],
        'date' => $res['date'],
        'heure' => $res['heure'],
        'prestation' => $res['prestation'],
        'prestationNom' => prestations_reservables()[$res['prestation']]['nom'] ?? $res['prestation'],
        'appareil' => appareils_reservables()[$res['appareil']] ?? $res['appareil'],
        'modele' => $res['modele'],
        'nom' => $res['nom'],
        'email' => $res['email'],
        'statut' => $res['statut'],
        'lieu' => reglage('entreprise.ville') . ' (' . reglage('entreprise.codePostal') . ')',
        'lieuDetail' => reglage('entreprise.adresse') !== '' ? reglage('entreprise.adresse') : 'Adresse exacte donnée à la confirmation',
    ];
}

$action = isset($_GET['action']) && is_string($_GET['action']) ? $_GET['action'] : '';

switch ($action) {

    /* ---------- agenda public ---------- */
    case 'creneaux':
        $du = $_GET['du'] ?? '';
        $au = $_GET['au'] ?? '';
        if (!date_valide($du) || !date_valide($au) || $au < $du || (strtotime($au) - strtotime($du)) > 70 * 86400) {
            refuser('Période invalide.');
        }
        repondre(['ok' => true, 'jours' => disponibilites($du, $au), 'aujourdhui' => date('Y-m-d', maintenant())]);
        break;

    case 'prochain':
        repondre(['ok' => true, 'creneau' => prochain_creneau()]);
        break;

    case 'reserver':
        exiger_post();
        $corps = corps_json();
        if (ressemble_a_un_robot($corps)) {
            repondre(['ok' => true, 'reservation' => null]); /* on laisse croire au robot que tout va bien */
        }
        if (envoi_trop_rapide($corps)) {
            refuser('Envoi trop rapide. Patientez quelques secondes, puis validez de nouveau.', 429);
        }
        if (!debit_autorise('reserver', 6, 3600)) {
            refuser('Trop de demandes en peu de temps. Réessayez dans une heure ou appelez-nous.', 429);
        }
        $resultat = creer_reservation($corps);
        if (!$resultat['ok']) {
            refuser('Certains champs sont à corriger.', 422, ['erreurs' => $resultat['erreurs']]);
        }
        $envois = courriels_reservation($resultat['reservation']);
        repondre(['ok' => true, 'reservation' => reservation_publique($resultat['reservation']), 'courriel' => $envois[0]]);
        break;

    case 'reservation':
        $res = trouver_reservation(texte_propre($_GET['ref'] ?? '', 12), texte_propre($_GET['cle'] ?? '', 40));
        if (!$res) {
            refuser('Réservation introuvable. Vérifiez le lien reçu par e-mail.', 404);
        }
        repondre(['ok' => true, 'reservation' => reservation_publique($res)]);
        break;

    case 'annuler':
        exiger_post();
        $corps = corps_json();
        $res = trouver_reservation(texte_propre($corps['ref'] ?? '', 12), texte_propre($corps['cle'] ?? '', 40));
        if (!$res) {
            refuser('Réservation introuvable.', 404);
        }
        if (!in_array($res['statut'], ['nouvelle', 'confirmee'], true)) {
            refuser('Cette réservation ne peut plus être annulée en ligne.');
        }
        $modifiee = modifier_reservation($res['ref'], ['statut' => 'annulee']);
        if (!$modifiee) {
            refuser('Annulation impossible pour le moment. Appelez-nous.', 500);
        }
        courriel_annulation($modifiee, true);
        repondre(['ok' => true, 'reservation' => reservation_publique($modifiee)]);
        break;

    /* ---------- demandes : devis du configurateur, contact, projet de site ---------- */
    case 'devis':
    case 'message':
        exiger_post();
        $corps = corps_json();
        if (ressemble_a_un_robot($corps)) {
            repondre(['ok' => true, 'ref' => null]);
        }
        if (envoi_trop_rapide($corps)) {
            refuser('Envoi trop rapide. Patientez quelques secondes, puis validez de nouveau.', 429);
        }
        if (!debit_autorise('demande', 8, 3600)) {
            refuser('Trop de messages en peu de temps. Réessayez dans une heure.', 429);
        }
        $type = $action === 'devis' ? 'devis' : (($corps['type'] ?? '') === 'site' ? 'site' : 'contact');
        $demande = [
            'type' => $type,
            'nom' => preg_replace('/\s+/', ' ', texte_propre($corps['nom'] ?? '', 80)),
            'telephone' => texte_propre($corps['telephone'] ?? '', 25),
            'email' => texte_propre($corps['email'] ?? '', 120),
            'message' => texte_propre($corps['message'] ?? '', 3000),
        ];
        $erreurs = [];
        if (longueur($demande['nom']) < 2) {
            $erreurs['nom'] = 'Indiquez votre nom.';
        }
        if ($demande['email'] !== '' && !filter_var($demande['email'], FILTER_VALIDATE_EMAIL)) {
            $erreurs['email'] = 'Cette adresse e-mail semble incomplète.';
        }
        if ($demande['email'] === '' && strlen(preg_replace('/\D+/', '', $demande['telephone'])) < 9) {
            $erreurs['email'] = 'Laissez une adresse e-mail ou un numéro de téléphone pour qu\'on puisse vous répondre.';
        }
        if (empty($corps['accord'])) {
            $erreurs['accord'] = 'Merci de cocher la case pour que l\'on puisse vous recontacter.';
        }
        if ($type === 'devis') {
            /* Les pièces sont relues dans le catalogue du serveur : on ne fait pas confiance aux noms envoyés. */
            $lignes = [];
            foreach (categories_catalogue() as $cat) {
                foreach (array_slice((array) ($corps['pieces'][$cat['id']] ?? []), 0, 10) as $choix) {
                    $id = is_array($choix) ? ($choix['id'] ?? '') : $choix;
                    $c = is_string($id) ? composant($cat['id'], $id) : null;
                    if ($c) {
                        $lignes[] = [
                            'categorie' => $cat['nom'],
                            'cat' => $cat['id'],
                            'id' => $c['id'],
                            'nom' => nom_composant($cat['id'], $c),
                            'quantite' => max(1, min(9, (int) (is_array($choix) ? ($choix['quantite'] ?? 1) : 1))),
                        ];
                    }
                }
            }
            if (!$lignes) {
                $erreurs['pieces'] = 'Votre configuration est vide.';
            }
            $demande['lignes'] = $lignes;
            $demande['bilan'] = texte_propre($corps['bilan'] ?? '', 400);
            $demande['montage'] = !empty($corps['montage']);
        } else {
            if (longueur($demande['message']) < 10) {
                $erreurs['message'] = 'Écrivez-nous quelques mots (10 caractères au moins).';
            }
            if ($type === 'site') {
                $demande['activite'] = texte_propre($corps['activite'] ?? '', 120);
                $demande['siteActuel'] = texte_propre($corps['siteActuel'] ?? '', 160);
            }
        }
        if ($erreurs) {
            refuser('Certains champs sont à corriger.', 422, ['erreurs' => $erreurs]);
        }
        $enregistree = enregistrer_demande($demande);
        if (!$enregistree) {
            refuser('Enregistrement impossible pour le moment. Réessayez ou appelez-nous.', 500);
        }
        $envois = courriels_demande($enregistree);
        repondre(['ok' => true, 'ref' => $enregistree['ref'], 'courriel' => $envois[0]]);
        break;

    case 'prix':
        repondre(['ok' => true, 'composants' => prix_composants()]);
        break;

    /* ---------- espace privé ---------- */
    case 'admin-etat':
        $connecte = admin_connecte();
        repondre(['ok' => true, 'installe' => admin_installe(), 'connecte' => $connecte, 'jeton' => $connecte ? ($_SESSION['jeton'] ?? null) : null,
            'ecriture' => preparer_dossier_donnees()]);
        break;

    case 'admin-installer':
        exiger_post();
        if (admin_installe()) {
            refuser('L\'espace privé est déjà protégé par un mot de passe.', 403);
        }
        $corps = corps_json();
        if (!mot_de_passe_acceptable($corps['motDePasse'] ?? null)) {
            refuser('Choisissez un mot de passe d\'au moins 10 caractères.', 422);
        }
        if (!ecrire_donnees('acces', ['empreinte' => password_hash($corps['motDePasse'], PASSWORD_DEFAULT), 'creeLe' => date('c')])) {
            refuser('Le dossier « donnees » n\'est pas accessible en écriture. Donnez-lui les droits 755 depuis votre hébergement.', 500);
        }
        repondre(['ok' => true, 'jeton' => admin_ouvrir_session()]);
        break;

    case 'admin-connexion':
        exiger_post();
        if (!debit_autorise('connexion', 8, 900)) {
            refuser('Trop d\'essais. Patientez un quart d\'heure avant de réessayer.', 429);
        }
        $corps = corps_json();
        $acces = lire_donnees('acces');
        if (empty($acces['empreinte']) || !is_string($corps['motDePasse'] ?? null) || !password_verify($corps['motDePasse'], $acces['empreinte'])) {
            usleep(400000);
            refuser('Mot de passe incorrect.', 401);
        }
        repondre(['ok' => true, 'jeton' => admin_ouvrir_session()]);
        break;

    case 'admin-deconnexion':
        exiger_post();
        session_admin();
        $_SESSION = [];
        @session_destroy();
        repondre(['ok' => true]);
        break;

    case 'admin-donnees':
        exiger_admin();
        $toutes = reservations();
        usort($toutes, function ($a, $b) {
            return strcmp($a['date'] . $a['heure'], $b['date'] . $b['heure']);
        });
        $demandes = array_reverse(lire_donnees('demandes'));
        repondre([
            'ok' => true,
            'reservations' => $toutes,
            'demandes' => $demandes,
            'reglages' => reglages(),
            'tarifs' => tarifs(),
            'prix' => prix_composants(),
            'manques' => reglages_manquants(),
            'prestations' => prestations_reservables(),
            'appareils' => appareils_reservables(),
            'aujourdhui' => date('Y-m-d', maintenant()),
            'expediteur' => adresse_expediteur(),
            'courrielPossible' => function_exists('mail'),
        ]);
        break;

    case 'admin-reservation':
        exiger_post();
        exiger_admin();
        $corps = corps_json();
        $ref = texte_propre($corps['ref'] ?? '', 12);
        $geste = $corps['geste'] ?? '';
        $res = null;
        foreach (reservations() as $r0) {
            if (($r0['ref'] ?? '') === $ref) {
                $res = $r0;
            }
        }
        if (!$res) {
            refuser('Réservation introuvable.', 404);
        }
        if ($geste === 'supprimer') {
            repondre(['ok' => supprimer_reservation($ref)]);
        }
        $modifs = [];
        if ($geste === 'confirmer') {
            $modifs['statut'] = 'confirmee';
        } elseif ($geste === 'terminer') {
            $modifs['statut'] = 'terminee';
        } elseif ($geste === 'annuler') {
            $modifs['statut'] = 'annulee';
        } elseif ($geste === 'rouvrir') {
            $modifs['statut'] = 'nouvelle';
        } elseif ($geste === 'noter') {
            $modifs['note'] = texte_propre($corps['note'] ?? '', 1000);
        } elseif ($geste === 'deplacer') {
            if (!date_valide($corps['date'] ?? '') || !heure_valide($corps['heure'] ?? '')) {
                refuser('Date ou heure invalide.', 422);
            }
            $modifs['date'] = $corps['date'];
            $modifs['heure'] = $corps['heure'];
        } else {
            refuser('Action inconnue.');
        }
        $modifiee = modifier_reservation($ref, $modifs);
        if (!$modifiee) {
            refuser('Enregistrement impossible.', 500);
        }
        $prevenu = false;
        if (!empty($corps['prevenir'])) {
            if ($geste === 'confirmer' || $geste === 'deplacer') {
                $prevenu = courriel_confirmation($modifiee);
            } elseif ($geste === 'annuler') {
                courriel_annulation($modifiee, false);
                $prevenu = $modifiee['email'] !== '';
            }
        }
        repondre(['ok' => true, 'reservation' => $modifiee, 'prevenu' => $prevenu]);
        break;

    case 'admin-bloquer':
        exiger_post();
        exiger_admin();
        $corps = corps_json();
        if (!date_valide($corps['date'] ?? '') || !heure_valide($corps['heure'] ?? '')) {
            refuser('Date ou heure invalide.', 422);
        }
        repondre(['ok' => (bool) bloquer_creneau($corps['date'], $corps['heure'])]);
        break;

    case 'admin-demande':
        exiger_post();
        exiger_admin();
        $corps = corps_json();
        $ref = texte_propre($corps['ref'] ?? '', 12);
        $ok = avec_verrou('demandes', function () use ($ref, $corps) {
            $toutes = lire_donnees('demandes');
            foreach ($toutes as $i => $d) {
                if (($d['ref'] ?? '') === $ref) {
                    if (($corps['geste'] ?? '') === 'supprimer') {
                        array_splice($toutes, $i, 1);
                    } else {
                        $toutes[$i]['statut'] = in_array($corps['statut'] ?? '', ['nouvelle', 'traitee'], true) ? $corps['statut'] : 'traitee';
                    }
                    return ecrire_donnees('demandes', $toutes);
                }
            }
            return false;
        });
        repondre(['ok' => (bool) $ok]);
        break;

    case 'admin-tarifs':
        exiger_post();
        exiger_admin();
        $corps = corps_json();
        if (!empty($corps['defaut'])) {
            repondre(['ok' => ecrire_donnees('tarifs', tarifs_defaut()), 'tarifs' => tarifs_defaut()]);
        }
        $propres = nettoyer_tarifs((array) ($corps['tarifs'] ?? []));
        if (!$propres) {
            refuser('La grille de tarifs ne peut pas être vide.', 422);
        }
        repondre(['ok' => ecrire_donnees('tarifs', $propres), 'tarifs' => $propres]);
        break;

    case 'admin-prix':
        exiger_post();
        exiger_admin();
        $corps = corps_json();
        $propres = nettoyer_prix_composants((array) ($corps['prix'] ?? []));
        repondre(['ok' => ecrire_donnees('prix-composants', $propres), 'prix' => $propres]);
        break;

    case 'admin-reglages':
        exiger_post();
        exiger_admin();
        $corps = corps_json();
        $propres = nettoyer_reglages((array) ($corps['reglages'] ?? []));
        if (!ecrire_donnees('reglages', $propres)) {
            refuser('Enregistrement impossible.', 500);
        }
        repondre(['ok' => true, 'reglages' => fusionner(reglages_defaut(), $propres)]);
        break;

    case 'admin-mot-de-passe':
        exiger_post();
        exiger_admin();
        $corps = corps_json();
        $acces = lire_donnees('acces');
        if (!is_string($corps['ancien'] ?? null) || !password_verify($corps['ancien'], $acces['empreinte'] ?? '')) {
            refuser('Le mot de passe actuel est incorrect.', 422);
        }
        if (!mot_de_passe_acceptable($corps['nouveau'] ?? null)) {
            refuser('Le nouveau mot de passe doit compter au moins 10 caractères.', 422);
        }
        $acces['empreinte'] = password_hash($corps['nouveau'], PASSWORD_DEFAULT);
        repondre(['ok' => ecrire_donnees('acces', $acces)]);
        break;

    case 'admin-essai-courriel':
        exiger_post();
        exiger_admin();
        $vers = adresse_atelier();
        if ($vers === '') {
            refuser('Renseignez d\'abord l\'adresse qui reçoit les réservations.', 422);
        }
        $ok = envoyer_courriel($vers, 'Essai – ' . reglage('entreprise.nom'), "Ceci est un message d'essai envoyé depuis l'espace privé du site.\nS'il arrive dans votre boîte, les alertes de réservation fonctionneront aussi.\n");
        repondre(['ok' => (bool) $ok, 'vers' => $vers]);
        break;

    default:
        refuser('Action inconnue.', 404);
}
