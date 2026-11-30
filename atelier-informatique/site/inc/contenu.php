<?php
if (!defined('ATELIER')) {
    http_response_code(404);
    exit;
}
/*
 * Contenu éditorial partagé entre plusieurs pages : grille de tarifs de départ,
 * symptômes, questions fréquentes.
 *
 * LES PRIX NE SE SAISISSENT PAS ICI : ils se règlent dans l'espace privé (/admin/ > Tarifs),
 * où l'on peut aussi ajouter, renommer ou retirer des lignes. Tant qu'un prix est vide,
 * le site affiche « Sur devis ».
 */

/*
 * mode : 'fixe'  = prix ferme            ->  « 49 € »
 *        'des'   = prix de départ        ->  « dès 49 € »
 *        'heure' = tarif horaire         ->  « 49 € / h »
 *        'devis' = toujours sur devis    ->  « Sur devis »
 */
function tarifs_defaut()
{
    $l = function ($id, $nom, $detail, $mode = 'fixe') {
        return ['id' => $id, 'nom' => $nom, 'detail' => $detail, 'prix' => null, 'mode' => $mode];
    };
    return [
        ['id' => 'depannage', 'titre' => 'Diagnostic et dépannage', 'lignes' => [
            $l('diagnostic', 'Diagnostic complet', 'Recherche de la panne, matériel et logiciel, compte rendu et devis de réparation.'),
            $l('demarrage', 'PC qui ne démarre plus', 'Test de l\'alimentation, de la mémoire, du stockage et de la carte mère pour isoler la pièce en cause.', 'des'),
            $l('logiciel', 'Dépannage logiciel', 'Plantages, écrans bleus, erreurs Windows, pilotes, mises à jour bloquées.', 'des'),
            $l('virus', 'Désinfection et remise au propre', 'Suppression des virus et logiciels indésirables, nettoyage du démarrage, navigateur remis d\'aplomb.'),
            $l('reinstallation', 'Réinstallation de Windows', 'Sauvegarde de vos fichiers, installation propre, pilotes, mises à jour, restauration de vos données.'),
            $l('donnees', 'Sauvegarde ou transfert de données', 'Copie de vos fichiers vers un disque externe ou vers votre nouveau PC.', 'des'),
            $l('recuperation', 'Récupération de données', 'Sur un disque encore lisible. Pour un disque en panne mécanique, on vous oriente vers un laboratoire.', 'devis'),
        ]],
        ['id' => 'nettoyage', 'titre' => 'Nettoyage et entretien', 'lignes' => [
            $l('nettoyage-fixe', 'Nettoyage complet d\'un PC fixe', 'Dépoussiérage du boîtier, des ventilateurs, des filtres, du ventirad et de la carte graphique.'),
            $l('nettoyage-portable', 'Nettoyage d\'un PC portable', 'Ouverture, dépoussiérage du ventilateur et du radiateur, remontage et contrôle des températures.'),
            $l('pate-cpu', 'Remplacement de la pâte thermique du processeur', 'Démontage du ventirad, nettoyage, pâte thermique neuve, relevé des températures avant et après.'),
            $l('pate-gpu', 'Pâte et pads thermiques de la carte graphique', 'Démontage de la carte, pâte et pads neufs aux bonnes épaisseurs, test en charge.', 'des'),
            $l('entretien', 'Forfait entretien', 'Nettoyage complet, pâte thermique du processeur, mises à jour et tri des programmes au démarrage.'),
        ]],
        ['id' => 'upgrade', 'titre' => 'Upgrade', 'lignes' => [
            $l('conseil-upgrade', 'Étude de votre configuration', 'On regarde ce que vous avez et ce qui apportera le plus pour votre budget.'),
            $l('ssd', 'Pose d\'un SSD avec copie du système', 'Votre Windows, vos programmes et vos fichiers sont copiés tels quels sur le nouveau disque.'),
            $l('ram', 'Ajout ou remplacement de mémoire', 'Pose, activation du profil XMP ou EXPO, test de stabilité.'),
            $l('gpu', 'Pose d\'une carte graphique', 'Vérification de l\'alimentation et de la place dans le boîtier, pose, pilotes propres, test en charge.'),
            $l('alim', 'Remplacement de l\'alimentation', 'Dépose de l\'ancienne, câblage soigné de la nouvelle, contrôle des tensions.'),
            $l('ventirad', 'Pose d\'un ventirad ou d\'un watercooling', 'Montage, pâte thermique, réglage des courbes de ventilation dans le BIOS.', 'des'),
            $l('plateforme', 'Changement de carte mère et de processeur', 'Dépose, remontage, mise à jour du BIOS, réinstallation ou réactivation de Windows.', 'des'),
        ]],
        ['id' => 'montage', 'titre' => 'Montage et configuration', 'lignes' => [
            $l('montage', 'Montage d\'un PC complet', 'Assemblage, câblage rangé, mise à jour du BIOS, profil mémoire, courbes de ventilation, tests de stabilité.', 'des'),
            $l('montage-eau', 'Supplément watercooling tout-en-un', 'Pose du radiateur et des ventilateurs, routage des tuyaux et des câbles.'),
            $l('windows', 'Installation de Windows et des pilotes', 'Système installé, activé et à jour, pilotes récents, logiciels inutiles écartés.'),
            $l('mise-en-service', 'Mise en service d\'un PC neuf', 'Premier démarrage, comptes, mises à jour, transfert de vos fichiers, imprimante et messagerie.', 'des'),
            $l('optimisation', 'Réglages pour le jeu', 'BIOS, profil mémoire, pilotes graphiques, réglages Windows, relevé des températures en jeu.'),
            $l('main-oeuvre', 'Main-d\'œuvre hors forfait', 'Pour ce qui ne rentre dans aucune ligne.', 'heure'),
        ]],
        ['id' => 'sites', 'titre' => 'Sites web', 'lignes' => [
            $l('site-page', 'Site d\'une page', 'Présentation, horaires, contact, plan d\'accès. Adapté au téléphone, mis en ligne et référencé.', 'des'),
            $l('site-vitrine', 'Site vitrine', 'Jusqu\'à cinq pages rédigées avec vous, formulaire de contact ou de réservation, mentions légales.', 'des'),
            $l('refonte', 'Refonte d\'un site existant', 'Reprise du contenu, nouveau design, redirection des anciennes adresses.', 'devis'),
            $l('maintenance', 'Maintenance mensuelle', 'Mises à jour, sauvegardes, petites modifications de contenu.', 'des'),
        ]],
    ];
}

function tarifs()
{
    static $cache = null;
    if ($cache === null) {
        $enregistres = lire_donnees('tarifs');
        $cache = $enregistres ? $enregistres : tarifs_defaut();
    }
    return $cache;
}

function nettoyer_tarifs(array $recu)
{
    $propre = [];
    $vus = [];
    foreach (array_slice($recu, 0, 20) as $groupe) {
        if (!is_array($groupe)) {
            continue;
        }
        $titre = couper(trim(strip_tags((string) ($groupe['titre'] ?? ''))), 60);
        if ($titre === '') {
            continue;
        }
        $lignes = [];
        foreach (array_slice((array) ($groupe['lignes'] ?? []), 0, 40) as $ligne) {
            if (!is_array($ligne)) {
                continue;
            }
            $nom = couper(trim(strip_tags((string) ($ligne['nom'] ?? ''))), 90);
            if ($nom === '') {
                continue;
            }
            $id = preg_replace('/[^a-z0-9\-]/', '', (string) ($ligne['id'] ?? ''));
            if ($id === '' || isset($vus[$id])) {
                $id = 'l' . strtolower(identifiant_aleatoire(6));
            }
            $vus[$id] = true;
            $prix = $ligne['prix'] ?? null;
            $prix = ($prix === null || $prix === '') ? null : round((float) str_replace(',', '.', (string) $prix), 2);
            $mode = in_array($ligne['mode'] ?? '', ['fixe', 'des', 'heure', 'devis'], true) ? $ligne['mode'] : 'fixe';
            $lignes[] = [
                'id' => $id,
                'nom' => $nom,
                'detail' => couper(trim(strip_tags((string) ($ligne['detail'] ?? ''))), 240),
                'prix' => ($prix !== null && $prix >= 0 && $prix < 100000) ? $prix : null,
                'mode' => $mode,
            ];
        }
        $idGroupe = preg_replace('/[^a-z0-9\-]/', '', (string) ($groupe['id'] ?? ''));
        $propre[] = ['id' => $idGroupe !== '' ? $idGroupe : 'g' . strtolower(identifiant_aleatoire(5)), 'titre' => $titre, 'lignes' => $lignes];
    }
    return $propre;
}

/* « 49 € », « dès 49 € », « 49 € / h », « Sur devis » */
function prix_lisible($ligne)
{
    if (!is_array($ligne) || $ligne['mode'] === 'devis' || $ligne['prix'] === null) {
        return 'Sur devis';
    }
    $montant = euros($ligne['prix']);
    if ($ligne['mode'] === 'des') {
        return 'dès ' . $montant;
    }
    return $ligne['mode'] === 'heure' ? $montant . ' / h' : $montant;
}

function euros($montant)
{
    $entier = abs($montant - round($montant)) < 0.005;
    return number_format((float) $montant, $entier ? 0 : 2, ',', "\u{202F}") . "\u{00A0}€";
}

function ligne_tarif($id)
{
    foreach (tarifs() as $groupe) {
        foreach ($groupe['lignes'] as $ligne) {
            if ($ligne['id'] === $id) {
                return $ligne;
            }
        }
    }
    return null;
}

/* Nombre de lignes de la grille qui portent un prix. */
function tarifs_renseignes()
{
    $n = 0;
    foreach (tarifs() as $groupe) {
        foreach ($groupe['lignes'] as $ligne) {
            if ($ligne['prix'] !== null && $ligne['mode'] !== 'devis') {
                $n++;
            }
        }
    }
    return $n;
}

/* Plus petit prix renseigné d'une famille, pour afficher « dès … » sur les pages. */
function prix_plancher($idGroupe)
{
    $mini = null;
    foreach (tarifs() as $groupe) {
        if ($groupe['id'] !== $idGroupe) {
            continue;
        }
        foreach ($groupe['lignes'] as $ligne) {
            if ($ligne['prix'] !== null && $ligne['mode'] !== 'devis' && ($mini === null || $ligne['prix'] < $mini)) {
                $mini = $ligne['prix'];
            }
        }
    }
    return $mini;
}

/*
 * Symptômes de la page d'accueil. « prestation » renvoie à une demande de réservation,
 * « tarif » à une ligne de la grille (pour afficher son prix quand il est renseigné).
 */
function symptomes()
{
    return [
        ['id' => 'lent', 'titre' => 'Il est devenu très lent',
            'causes' => ['Disque dur mécanique en fin de course ou saturé', 'Trop de programmes lancés au démarrage', 'Mémoire insuffisante pour les usages d\'aujourd\'hui'],
            'action' => 'On mesure où part le temps avant de proposer quoi que ce soit. Très souvent, un SSD et une remise au propre de Windows suffisent à redonner des années à la machine.',
            'prestation' => 'lenteur', 'tarif' => 'ssd'],
        ['id' => 'chauffe', 'titre' => 'Il chauffe et souffle fort',
            'causes' => ['Poussière dans les radiateurs et les filtres', 'Pâte thermique sèche après quelques années', 'Flux d\'air mal pensé dans le boîtier'],
            'action' => 'Démontage, dépoussiérage complet, pâte thermique neuve, puis relevé des températures avant et après pour que vous voyiez la différence.',
            'prestation' => 'nettoyage', 'tarif' => 'entretien'],
        ['id' => 'demarre', 'titre' => 'Il ne démarre plus',
            'causes' => ['Alimentation en panne', 'Barrette de mémoire ou disque défaillant', 'Windows endommagé après une mise à jour ou une coupure'],
            'action' => 'On teste pièce par pièce avec du matériel de remplacement pour trouver la vraie coupable, puis on vous donne le prix de la réparation avant de la faire.',
            'prestation' => 'depannage', 'tarif' => 'demarrage'],
        ['id' => 'plante', 'titre' => 'Il plante ou affiche un écran bleu',
            'causes' => ['Pilote graphique ou mise à jour défectueuse', 'Mémoire instable', 'Surchauffe ou alimentation trop juste'],
            'action' => 'Lecture des rapports d\'erreur, test de la mémoire et du stockage, essai en charge. Un écran bleu a toujours une cause, on la cherche au lieu de réinstaller à l\'aveugle.',
            'prestation' => 'depannage', 'tarif' => 'logiciel'],
        ['id' => 'jeux', 'titre' => 'Les jeux récents saccadent',
            'causes' => ['Carte graphique dépassée ou à court de mémoire vidéo', 'Processeur qui bride la carte graphique', 'Mémoire en simple barrette ou profil XMP jamais activé'],
            'action' => 'On regarde ce qui limite vraiment votre machine dans vos jeux. Parfois c\'est un réglage oublié, parfois une seule pièce à changer.',
            'prestation' => 'upgrade', 'tarif' => 'conseil-upgrade'],
        ['id' => 'place', 'titre' => 'Il n\'y a plus de place',
            'causes' => ['Disque système trop petit', 'Jeux et vidéos qui s\'accumulent', 'Fichiers temporaires jamais nettoyés'],
            'action' => 'Ajout d\'un second disque ou remplacement par un plus grand, avec copie de votre système à l\'identique : vous retrouvez tout à sa place.',
            'prestation' => 'upgrade', 'tarif' => 'ssd'],
        ['id' => 'virus', 'titre' => 'Des fenêtres et des pubs s\'ouvrent toutes seules',
            'causes' => ['Logiciel publicitaire installé avec un autre programme', 'Extension de navigateur malveillante', 'Virus plus sérieux, plus rare'],
            'action' => 'Désinfection complète, vérification des mots de passe enregistrés, remise en ordre du navigateur et conseils simples pour ne pas y revenir.',
            'prestation' => 'lenteur', 'tarif' => 'virus'],
        ['id' => 'neuf', 'titre' => 'Je veux un PC neuf, fait pour moi',
            'causes' => ['Un PC de grande surface mal équilibré coûte souvent plus cher qu\'un montage', 'Chaque pièce se choisit selon vos jeux et votre écran', 'Une machine montée proprement se répare et évolue'],
            'action' => 'Composez votre configuration en ligne ou partez d\'une de nos configurations types. On vérifie tout à la main avant de commander quoi que ce soit.',
            'prestation' => 'montage', 'tarif' => 'montage', 'lien' => 'configurateur/'],
    ];
}

function questions_frequentes()
{
    return [
        ['q' => 'Faut-il prendre rendez-vous pour déposer mon PC ?',
            'r' => 'Oui. L\'atelier reçoit uniquement sur rendez-vous : cela garantit que quelqu\'un est là pour vous écouter et noter ce qui ne va pas. La réservation en ligne prend deux minutes.'],
        ['q' => 'Est-ce que je paie quelque chose à la réservation ?',
            'r' => 'Non. Réserver un créneau est gratuit et sans engagement. Après le diagnostic, vous recevez un devis et rien n\'est fait sans votre accord.'],
        ['q' => 'Que deviennent mes fichiers pendant la réparation ?',
            'r' => 'On n\'ouvre pas vos documents. Quand une intervention présente un risque pour les données, une réinstallation par exemple, on vous le dit avant et on voit ensemble comment mettre vos fichiers à l\'abri. Si vous pouvez copier vos fichiers importants avant de venir, c\'est encore mieux.'],
        ['q' => 'Et si la réparation coûte plus cher que la machine ?',
            'r' => 'On vous le dit, chiffres à l\'appui, et on regarde avec vous ce qui est le plus raisonnable : réparer, faire évoluer, ou remplacer en récupérant ce qui peut l\'être.'],
        ['q' => 'Puis-je apporter mes propres pièces ?',
            'r' => 'Oui, pour un montage comme pour un upgrade. On vérifie simplement qu\'elles sont compatibles entre elles avant de commencer. On peut aussi les commander pour vous.'],
        ['q' => 'Le configurateur affiche-t-il les prix des composants ?',
            'r' => 'Les prix du matériel bougent chaque semaine, surtout la mémoire et les cartes graphiques. Vous composez votre machine, on vérifie la compatibilité et on vous envoie un devis au prix du jour.'],
        ['q' => 'Vous vous déplacez à domicile ?',
            'r' => 'Non, tout se fait à l\'atelier : c\'est là que se trouvent l\'outillage et les pièces de test qui permettent un diagnostic sérieux.'],
    ];
}
