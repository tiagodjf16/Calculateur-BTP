<?php
if (!defined('ATELIER')) {
    http_response_code(404);
    exit;
}
/*
 * Lecture du catalogue de composants côté serveur (pages « PC sur mesure »,
 * contrôle des demandes de devis). Les données sont dans ressources/catalogue/*.json
 * et servent aussi telles quelles au configurateur dans le navigateur.
 */

function dossier_catalogue()
{
    return RACINE . '/ressources/catalogue';
}

function lire_json_catalogue($nom)
{
    static $cache = [];
    if (!array_key_exists($nom, $cache)) {
        $fichier = dossier_catalogue() . '/' . preg_replace('/[^a-z0-9\-]/', '', $nom) . '.json';
        $donnees = is_file($fichier) ? json_decode((string) file_get_contents($fichier), true) : null;
        $cache[$nom] = is_array($donnees) ? $donnees : [];
    }
    return $cache[$nom];
}

/* Emplacements du configurateur, dans l'ordre où on les remplit. */
function categories_catalogue()
{
    return lire_json_catalogue('categories');
}

function categorie_catalogue($id)
{
    foreach (categories_catalogue() as $cat) {
        if ($cat['id'] === $id) {
            return $cat;
        }
    }
    return null;
}

function composant($categorie, $id)
{
    static $index = [];
    if (!isset($index[$categorie])) {
        $index[$categorie] = [];
        foreach (lire_json_catalogue($categorie) as $c) {
            $index[$categorie][$c['id']] = $c;
        }
    }
    return $index[$categorie][$id] ?? null;
}

/* Nom affiché d'un composant. La même règle existe côté navigateur (Atelier.catalogue.libelle). */
function nom_composant($categorie, array $c)
{
    if ($categorie === 'systeme') {
        return $c['nom'];
    }
    if ($categorie === 'gpu-puces') {
        return $c['nom'];
    }
    $nom = trim(($c['marque'] ?? '') . ' ' . $c['nom']);
    if ($categorie === 'memoire') {
        $nom .= ' ' . $c['capacite'] . ' Go (' . $c['modules'] . ' × ' . ($c['capacite'] / $c['modules']) . ') ' . $c['ddr'] . '-' . $c['frequence'] . ' CL' . $c['cl'];
    }
    if (($c['couleur'] ?? '') === 'blanc' && !preg_match('/white|blanc|ice|snow|arctic|pearl|bianc|weiss/i', $c['nom'])) {
        $nom .= ', blanc';
    }
    return $nom;
}

function puce_graphique($id)
{
    return composant('gpu-puces', $id);
}

function configs_conseillees()
{
    return lire_json_catalogue('configs');
}

/* Nombre total de références proposées au configurateur. */
function taille_catalogue()
{
    $total = 0;
    foreach (categories_catalogue() as $cat) {
        $total += count(lire_json_catalogue($cat['id']));
    }
    return $total;
}

/* Prix et masquages saisis dans l'espace privé : ['cpu:r7-9800x3d' => ['prix' => 499.9, 'masque' => false], ...] */
function prix_composants()
{
    return lire_donnees('prix-composants');
}

function nettoyer_prix_composants(array $recu)
{
    $propre = [];
    foreach ($recu as $cle => $valeur) {
        if (!is_string($cle) || !preg_match('/^[a-z\-]+:[a-z0-9\-]+$/', $cle) || !is_array($valeur)) {
            continue;
        }
        $prix = $valeur['prix'] ?? null;
        $prix = ($prix === null || $prix === '') ? null : round((float) str_replace(',', '.', (string) $prix), 2);
        $masque = !empty($valeur['masque']);
        if (($prix !== null && $prix > 0 && $prix < 100000) || $masque) {
            $propre[$cle] = ['prix' => ($prix !== null && $prix > 0 && $prix < 100000) ? $prix : null, 'masque' => $masque];
        }
        if (count($propre) >= 5000) {
            break;
        }
    }
    return $propre;
}

/*
 * Une configuration conseillée avec ses pièces complètes (et non plus leurs seuls identifiants),
 * prête à être dessinée ou affichée.
 */
function config_resolue(array $config)
{
    $pieces = [];
    foreach ($config['pieces'] ?? [] as $categorie => $ids) {
        $liste = [];
        foreach ((is_array($ids) ? $ids : [$ids]) as $choix) {
            $id = is_array($choix) ? ($choix['id'] ?? '') : $choix;
            $c = is_string($id) ? composant($categorie, $id) : null;
            if ($c === null) {
                continue;
            }
            if (is_array($choix) && isset($choix['quantite'])) {
                $c['quantite'] = (int) $choix['quantite'];
            }
            if ($categorie === 'gpu') {
                $puce = puce_graphique($c['puce']);
                if ($puce) {
                    $c['puceInfos'] = $puce;
                }
            }
            $c['libelle'] = nom_composant($categorie, $c);
            $liste[] = $c;
        }
        if ($liste) {
            $cat = categorie_catalogue($categorie);
            $pieces[$categorie] = (!empty($cat['multiple'])) ? $liste : $liste[0];
        }
    }
    return ['id' => $config['id'] ?? '', 'nom' => $config['nom'] ?? '', 'cible' => $config['cible'] ?? '', 'pieces' => $pieces];
}
