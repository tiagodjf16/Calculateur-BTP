<?php
if (!defined('ATELIER')) {
    http_response_code(404);
    exit;
}
/*
 * Jeu d'icônes dessiné pour le site : trait de 1,5 sur une grille de 24, angles vifs.
 * Les mêmes tracés sont repris côté navigateur (voir Atelier.icone dans site.js).
 */
function icones_traces()
{
    return [
        'fleche' => '<path d="M4 12h15M13 6l6 6-6 6"/>',
        'fleche-haut' => '<path d="M7 17 17 7M9 7h8v8"/>',
        'chevron' => '<path d="m6 9 6 6 6-6"/>',
        'chevron-droit' => '<path d="m9 6 6 6-6 6"/>',
        'chevron-gauche' => '<path d="m15 6-6 6 6 6"/>',
        'menu' => '<path d="M3 7h18M3 12h18M3 17h18"/>',
        'fermer' => '<path d="M5 5l14 14M19 5 5 19"/>',
        'telephone' => '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z"/>',
        'courriel' => '<rect x="3" y="5" width="18" height="14"/><path d="m3 7 9 6 9-6"/>',
        'lieu' => '<path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
        'horloge' => '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
        'calendrier' => '<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/>',
        'check' => '<path d="m4 12.5 5 5L20 6.5"/>',
        'attention' => '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v5M12 17.5v.5"/>',
        'info' => '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
        'croix' => '<circle cx="12" cy="12" r="9"/><path d="m8.5 8.5 7 7M15.5 8.5l-7 7"/>',
        'plus' => '<path d="M12 5v14M5 12h14"/>',
        'moins' => '<path d="M5 12h14"/>',
        'outil' => '<path d="M14.5 5.5a4.5 4.5 0 0 0-5.8 5.8L3 17l4 4 5.7-5.7a4.5 4.5 0 0 0 5.8-5.8l-3 3-2.5-.5-.5-2.5 3-3Z"/>',
        'ventilateur' => '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1.5"/><path d="M12 10.5C12 7 13 5 15.5 4.5M13.5 12c3.5 0 5.5 1 6 3.5M12 13.5c0 3.5-1 5.5-3.5 6M10.5 12C7 12 5 11 4.5 8.5"/>',
        'cpu' => '<rect x="6" y="6" width="12" height="12"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 3v3M12 3v3M15 3v3M9 18v3M12 18v3M15 18v3M3 9h3M3 12h3M3 15h3M18 9h3M18 12h3M18 15h3"/>',
        'carte-mere' => '<rect x="3" y="3" width="18" height="18"/><rect x="6.5" y="6.5" width="5" height="5"/><path d="M15 6.5v5M18 6.5v5M6.5 15.5h11M6.5 18h7"/>',
        'memoire' => '<path d="M2 8h20v8H2z"/><path d="M6 11v2M10 11v2M14 11v2M18 11v2M5 16v2M9 16v2M15 16v2M19 16v2"/>',
        'gpu' => '<path d="M2 6h2v13M4 8h17v8H4"/><circle cx="10" cy="12" r="2.5"/><circle cx="16.5" cy="12" r="2.5"/><path d="M7 16v2.5h6V16"/>',
        'stockage' => '<rect x="2" y="8" width="20" height="8"/><path d="M5.5 8v8M9 11h9M9 13.5h6"/>',
        'alimentation' => '<rect x="3" y="5" width="18" height="14"/><circle cx="9.5" cy="12" r="4"/><path d="M16.5 9v2M19 9v2M16.5 14.5H19"/>',
        'boitier' => '<rect x="6" y="2.5" width="12" height="19"/><path d="M9 6h6M9 9h6"/><circle cx="12" cy="15.5" r="2.5"/>',
        'refroidissement' => '<path d="M7 4h10M7 7h10M7 10h10M7 13h10M9.5 4v12M14.5 4v12M6 16h12v3.5H6z"/>',
        'ecran' => '<rect x="3" y="4" width="18" height="12"/><path d="M12 16v4M8 20h8"/>',
        'peripherique' => '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 3v6"/>',
        'systeme' => '<rect x="3" y="4" width="18" height="16"/><path d="M3 9h18M12 9v11"/>',
        'accessoire' => '<path d="M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0V8ZM12 16v5"/>',
        'partage' => '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.9 7.6-3.8M8.2 13.1l7.6 3.8"/>',
        'imprimer' => '<path d="M7 9V4h10v5M7 17H4V9h16v8h-3"/><rect x="7" y="14" width="10" height="6"/>',
        'corbeille' => '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
        'crayon' => '<path d="M4 20l1-4L16 5l3 3L8 19l-4 1ZM14 7l3 3"/>',
        'verrou' => '<rect x="5" y="11" width="14" height="10"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
        'recherche' => '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 5 5"/>',
        'eclair' => '<path d="M13 2 5 13.5h6L10 22l9-12.5h-6.5L13 2Z"/>',
        'thermometre' => '<path d="M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0Z"/><path d="M12 9v7"/>',
        'site' => '<rect x="3" y="4" width="18" height="16"/><path d="M3 8.5h18M6 6.3h.01M8.5 6.3h.01"/>',
        'copier' => '<rect x="8" y="8" width="12" height="12"/><path d="M16 8V4H4v12h4"/>',
        'externe' => '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
        'sortie' => '<path d="M15 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/>',
        'reglages' => '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
        'etiquette' => '<path d="M3 12V4h8l10 10-8 8L3 12Z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
        'document' => '<path d="M5 3h10l4 4v14H5V3Z"/><path d="M15 3v4h4M8.5 12h7M8.5 16h5"/>',
        'jeu' => '<path d="M7 8h10a4 4 0 0 1 4 4.5l-.7 4a2 2 0 0 1-3.5 1L15 15.5H9L7.2 17.5a2 2 0 0 1-3.5-1l-.7-4A4 4 0 0 1 7 8Z"/><path d="M8 11v3M6.5 12.5h3M15.5 12.5h.01M17.5 11.5h.01"/>',
        'utilisateur' => '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
        'rotation' => '<ellipse cx="12" cy="12" rx="9" ry="4.5"/><path d="m10 14.5 3 2-3 2.2"/>',
        'retour' => '<path d="M20 12H5M11 6l-6 6 6 6"/>',
    ];
}

function icone($nom, $taille = 20, $classe = '')
{
    $traces = icones_traces();
    $trace = $traces[$nom] ?? $traces['info'];
    return '<svg class="icone' . ($classe !== '' ? ' ' . $classe : '') . '" width="' . (int) $taille . '" height="' . (int) $taille
        . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true" focusable="false">'
        . $trace . '</svg>';
}

/*
 * Le logo : huit cases, comme les huit bits d'un octet. Les cases pleines écrivent
 * en binaire l'initiale choisie dans les réglages (« O » = 0100 1111).
 */
function bits_logo($lettre = null)
{
    $lettre = $lettre !== null ? $lettre : reglage('entreprise.lettreLogo', 'O');
    $code = ord($lettre !== '' ? $lettre[0] : 'O');
    return str_pad(decbin($code & 0xFF), 8, '0', STR_PAD_LEFT);
}

function logo_svg($hauteur = 22, $classe = 'marque__signe')
{
    $bits = bits_logo();
    $cases = '';
    $premiere = true;
    for ($i = 0; $i < 8; $i++) {
        $x = ($i % 4) * 6;
        $y = intdiv($i, 4) * 6;
        if ($bits[$i] === '1') {
            $cases .= '<rect class="' . ($premiere ? 'bit bit--signal' : 'bit') . '" x="' . $x . '" y="' . $y . '" width="5" height="5"/>';
            $premiere = false;
        } else {
            $cases .= '<rect class="bit bit--vide" x="' . ($x + 0.5) . '" y="' . ($y + 0.5) . '" width="4" height="4"/>';
        }
    }
    $largeur = round($hauteur * 23 / 11, 1);
    return '<svg class="' . $classe . '" width="' . $largeur . '" height="' . $hauteur . '" viewBox="0 0 23 11" aria-hidden="true" focusable="false">' . $cases . '</svg>';
}
