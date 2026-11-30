<?php
if (!defined('ATELIER')) {
    http_response_code(404);
    exit;
}
/*
 * Envoi des e-mails (confirmation au client, alerte à l'atelier).
 * Texte brut volontairement : lisible partout et bien mieux accepté par les messageries.
 */

function adresse_site()
{
    $reglee = reglage('site.url');
    if ($reglee !== '') {
        return $reglee;
    }
    if (empty($_SERVER['HTTP_HOST'])) {
        return '';
    }
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    $hote = preg_replace('/[^a-z0-9.\-:]/i', '', $_SERVER['HTTP_HOST']);
    $dossier = rtrim(str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php'))), '/');
    return ($https ? 'https' : 'http') . '://' . $hote . $dossier;
}

function adresse_expediteur()
{
    $reglee = reglage('notifications.expediteur');
    if ($reglee !== '') {
        return $reglee;
    }
    $hote = preg_replace('/^www\./', '', preg_replace('/[^a-z0-9.\-]/i', '', explode(':', $_SERVER['HTTP_HOST'] ?? 'localhost')[0]));
    return 'ne-pas-repondre@' . ($hote !== '' ? $hote : 'localhost');
}

function adresse_atelier()
{
    $notif = reglage('notifications.email');
    return $notif !== '' ? $notif : reglage('entreprise.email');
}

function entete_propre($valeur)
{
    return trim(preg_replace('/[\r\n\x00]+/', ' ', (string) $valeur));
}

function encoder_entete($texte)
{
    $texte = entete_propre($texte);
    if (preg_match('/^[\x20-\x7E]*$/', $texte)) {
        return $texte;
    }
    return '=?UTF-8?B?' . base64_encode($texte) . '?=';
}

function envoyer_courriel($destinataire, $sujet, $texte, $repondreA = '')
{
    $destinataire = entete_propre($destinataire);
    if (!filter_var($destinataire, FILTER_VALIDATE_EMAIL)) {
        return false;
    }
    $nom = reglage('entreprise.nom');
    $entetes = [
        'From: ' . encoder_entete($nom) . ' <' . adresse_expediteur() . '>',
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
    ];
    $repondreA = entete_propre($repondreA);
    if ($repondreA !== '' && filter_var($repondreA, FILTER_VALIDATE_EMAIL)) {
        $entetes[] = 'Reply-To: ' . $repondreA;
    }
    $corps = str_replace("\r\n", "\n", $texte);
    $corps = wordwrap($corps, 900, "\n", false);

    /* Pendant les essais automatiques, les messages sont écrits dans un dossier au lieu d'être envoyés. */
    $dossierEssai = getenv('ATELIER_COURRIELS');
    if ($dossierEssai) {
        @mkdir($dossierEssai, 0755, true);
        return (bool) @file_put_contents(
            $dossierEssai . '/' . sprintf('%03d', count(glob($dossierEssai . '/*.txt')) + 1) . '.txt',
            "À: $destinataire\nSujet: $sujet\n" . implode("\n", $entetes) . "\n\n" . $corps
        );
    }
    if (!function_exists('mail')) {
        return false;
    }
    return @mail($destinataire, encoder_entete($sujet), str_replace("\n", "\r\n", $corps), implode("\r\n", $entetes));
}

function signature_courriel()
{
    $e = reglages()['entreprise'];
    $lignes = [$e['nom'], trim($e['codePostal'] . ' ' . $e['ville'])];
    if ($e['telephone'] !== '') {
        $lignes[] = $e['telephone'];
    }
    return implode("\n", $lignes);
}

function lieu_de_depot()
{
    $e = reglages()['entreprise'];
    if ($e['adresse'] !== '') {
        return $e['adresse'] . ', ' . $e['codePostal'] . ' ' . $e['ville'];
    }
    return $e['ville'] . ' (' . $e['codePostal'] . ') – l\'adresse exacte vous est donnée à la confirmation';
}

/* Les deux messages qui partent à chaque réservation. Renvoie [envoyéAuClient, envoyéÀLAtelier]. */
function courriels_reservation(array $res)
{
    $prestation = prestations_reservables()[$res['prestation']]['nom'] ?? $res['prestation'];
    $appareil = appareils_reservables()[$res['appareil']] ?? $res['appareil'];
    $quand = date_longue($res['date'], true) . ' à ' . heure_lisible($res['heure']);
    $base = adresse_site();
    $lienClient = $base !== '' ? $base . '/reservation/?ref=' . rawurlencode($res['ref']) . '&cle=' . rawurlencode($res['cle']) : '';
    $nom = reglage('entreprise.nom');
    $tel = reglage('entreprise.telephone');

    $auClient = false;
    if ($res['email'] !== '') {
        $texte = "Bonjour {$res['nom']},\n\n"
            . "Votre demande de dépôt est bien enregistrée.\n\n"
            . "  Quand : $quand\n"
            . "  Où : " . lieu_de_depot() . "\n"
            . "  Demande : $prestation ($appareil" . ($res['modele'] !== '' ? ', ' . $res['modele'] : '') . ")\n"
            . "  Référence : {$res['ref']}\n\n"
            . "On vous confirme le rendez-vous par téléphone ou par e-mail. Rien n'est facturé à ce stade :"
            . " tout travail fait l'objet d'un devis que vous acceptez avant qu'on commence.\n\n"
            . "À apporter : la machine, son chargeur s'il s'agit d'un portable, et le mot de passe de la session si vous en avez un."
            . " Si vous le pouvez, faites une copie de vos fichiers importants avant de venir.\n\n"
            . ($lienClient !== '' ? "Un empêchement ? Vous pouvez annuler ici, le créneau sera rendu à quelqu'un d'autre :\n$lienClient\n\n" : '')
            . "À bientôt,\n" . signature_courriel() . "\n";
        $auClient = envoyer_courriel($res['email'], "Votre dépôt du " . date_longue($res['date']) . " – $nom", $texte, adresse_atelier());
    }

    $aLAtelier = false;
    if (adresse_atelier() !== '') {
        $texte = "Nouvelle demande de dépôt reçue sur le site.\n\n"
            . "  Quand : $quand\n"
            . "  Client : {$res['nom']}\n"
            . "  Téléphone : {$res['telephone']}\n"
            . "  E-mail : " . ($res['email'] !== '' ? $res['email'] : 'non renseigné') . "\n"
            . "  Demande : $prestation\n"
            . "  Appareil : $appareil" . ($res['modele'] !== '' ? ' – ' . $res['modele'] : '') . "\n"
            . "  Référence : {$res['ref']}\n\n"
            . "Ce que dit le client :\n{$res['description']}\n\n"
            . ($base !== '' ? "Confirmer, déplacer ou annuler : $base/admin/\n" : '');
        $aLAtelier = envoyer_courriel(adresse_atelier(), "Dépôt $quand – {$res['nom']}", $texte, $res['email']);
    }
    return [$auClient, $aLAtelier];
}

function courriel_annulation(array $res, $parLeClient)
{
    $quand = date_longue($res['date'], true) . ' à ' . heure_lisible($res['heure']);
    $nom = reglage('entreprise.nom');
    if ($parLeClient && adresse_atelier() !== '') {
        envoyer_courriel(adresse_atelier(), "Annulation – dépôt du $quand ({$res['nom']})",
            "{$res['nom']} a annulé son dépôt du $quand (référence {$res['ref']}).\nLe créneau est de nouveau libre.\n", $res['email']);
    }
    if (!$parLeClient && $res['email'] !== '') {
        envoyer_courriel($res['email'], "Votre dépôt du " . date_longue($res['date']) . " est annulé – $nom",
            "Bonjour {$res['nom']},\n\nVotre dépôt du $quand (référence {$res['ref']}) est annulé."
            . " Vous pouvez reprendre un créneau quand vous voulez sur le site" . (adresse_site() !== '' ? " :\n" . adresse_site() . "/reservation/" : '.')
            . "\n\n" . signature_courriel() . "\n", adresse_atelier());
    }
}

function courriel_confirmation(array $res)
{
    if ($res['email'] === '') {
        return false;
    }
    $quand = date_longue($res['date'], true) . ' à ' . heure_lisible($res['heure']);
    $e = reglages()['entreprise'];
    $ou = $e['adresse'] !== '' ? $e['adresse'] . ', ' . $e['codePostal'] . ' ' . $e['ville'] : $e['codePostal'] . ' ' . $e['ville'];
    return envoyer_courriel($res['email'], "Rendez-vous confirmé : " . date_longue($res['date']) . " à " . heure_lisible($res['heure']) . " – {$e['nom']}",
        "Bonjour {$res['nom']},\n\nVotre dépôt est confirmé.\n\n  Quand : $quand\n  Où : $ou\n  Référence : {$res['ref']}\n\n"
        . "Pensez au chargeur pour un portable et au mot de passe de la session.\n\nÀ bientôt,\n" . signature_courriel() . "\n", adresse_atelier());
}

/* Demande de devis (configurateur), message de contact ou projet de site web. */
function courriels_demande(array $demande)
{
    $nom = reglage('entreprise.nom');
    $titres = ['devis' => 'Demande de devis PC', 'contact' => 'Message', 'site' => 'Projet de site web'];
    $titre = $titres[$demande['type']] ?? 'Demande';
    $corps = "  De : {$demande['nom']}\n  Téléphone : " . ($demande['telephone'] !== '' ? $demande['telephone'] : 'non renseigné')
        . "\n  E-mail : " . ($demande['email'] !== '' ? $demande['email'] : 'non renseigné') . "\n  Référence : {$demande['ref']}\n\n";
    if (!empty($demande['lignes'])) {
        $corps .= "Configuration :\n";
        foreach ($demande['lignes'] as $ligne) {
            $corps .= '  - ' . $ligne['categorie'] . ' : ' . $ligne['nom'] . ($ligne['quantite'] > 1 ? ' x' . $ligne['quantite'] : '') . "\n";
        }
        $corps .= "\n";
    }
    if (!empty($demande['bilan'])) {
        $corps .= "Bilan du configurateur : {$demande['bilan']}\n\n";
    }
    if ($demande['message'] !== '') {
        $corps .= "Message :\n{$demande['message']}\n\n";
    }
    $aLAtelier = adresse_atelier() !== ''
        ? envoyer_courriel(adresse_atelier(), "$titre – {$demande['nom']}", "$titre reçue sur le site.\n\n" . $corps
            . (adresse_site() !== '' ? "Retrouvez-la dans l'espace privé : " . adresse_site() . "/admin/\n" : ''), $demande['email'])
        : false;
    $auClient = false;
    if ($demande['email'] !== '') {
        $intro = $demande['type'] === 'devis'
            ? "Votre configuration nous est bien parvenue. On vérifie la compatibilité de chaque pièce et les prix du moment, puis on vous envoie un devis."
            : "Votre message nous est bien parvenu, on vous répond au plus vite.";
        $auClient = envoyer_courriel($demande['email'], "$titre bien reçue – $nom",
            "Bonjour {$demande['nom']},\n\n$intro\n\nRappel de votre demande :\n\n" . $corps . "À bientôt,\n" . signature_courriel() . "\n", adresse_atelier());
    }
    return [$auClient, $aLAtelier];
}
