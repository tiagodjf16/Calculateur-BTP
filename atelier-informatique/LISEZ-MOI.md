# Site de l'atelier informatique

Site vitrine avec réservation en ligne, configurateur de PC et espace privé.
Aucune base de données à créer : il suffit d'un hébergement avec PHP.

## Ce qu'il y a dans ce dossier

| Dossier | Contenu |
|---|---|
| `site/` | **Le site à mettre en ligne.** C'est le seul dossier à envoyer chez l'hébergeur. |
| `outils/` | Scripts de contrôle, de fabrication de l'aperçu et des images 3D. Ils ne vont pas en ligne. |

## Mettre le site en ligne (o2switch, OVH, Hostinger, Ionos…)

1. **Vérifiez la version de PHP** dans l'interface de votre hébergeur : 7.4 au minimum, 8.1 ou plus de préférence.
2. **Envoyez le contenu du dossier `site/`** à la racine de votre domaine (souvent `public_html` ou `www`).
   Le plus simple : faites un fichier zip du contenu de `site/`, envoyez-le avec le gestionnaire de fichiers de l'hébergeur, puis « Extraire ».
   Attention à bien envoyer aussi les fichiers `.htaccess` (certains explorateurs les masquent).
3. **Ouvrez `https://votre-domaine.fr/admin/`** tout de suite après l'envoi et choisissez votre mot de passe.
   Tant que ce n'est pas fait, le premier visiteur venu pourrait le choisir à votre place.
4. Dans l'onglet **Réglages**, complétez la liste « À compléter avant la mise en ligne » : téléphone, e-mail, adresse de l'atelier, SIRET, hébergeur, horaires.
5. Cliquez sur **« M'envoyer un e-mail d'essai »**. S'il n'arrive pas (regardez dans les indésirables), créez une adresse du type `contact@votre-domaine.fr` chez l'hébergeur et indiquez-la comme adresse d'expédition.
6. Dans l'onglet **Tarifs**, saisissez vos prix. Une case vide affiche « Sur devis ».
7. Faites une réservation d'essai depuis le site, puis confirmez-la dans l'espace privé.

Si le site est installé dans un sous-dossier (`votre-domaine.fr/atelier/`), tout fonctionne tel quel ; seule la page d'erreur 404 demande d'adapter une ligne du fichier `site/.htaccess` (c'est indiqué dedans).

## Au quotidien

- **Réservations** : chaque demande arrive par e-mail et dans l'espace privé. Vous confirmez, déplacez ou annulez ; le client est prévenu par e-mail si vous laissez la case cochée. Un créneau réservé disparaît de l'agenda public.
- **Congés** : Réglages > Congés et fermetures. Les jours fériés sont fermés automatiquement.
- **Devis du configurateur** : onglet Demandes, avec la liste des pièces choisies par le client.
- **Prix des composants** : facultatif. Sans prix, le configurateur affiche « Sur devis ».
- **Sauvegarde** : téléchargez de temps en temps le dossier `donnees/` du site. Il contient vos réservations, demandes, tarifs et réglages. Pour changer d'hébergeur, il suffit de le recopier.
- **Mot de passe oublié** : supprimez le fichier `donnees/acces.json.php` chez l'hébergeur, puis retournez sur `/admin/` pour en choisir un nouveau.

## Ce qu'il reste à personnaliser

- **Le nom** « Atelier Octet » est une proposition. Il se change dans Réglages (ainsi que l'initiale qui dessine le logo). Avant de l'adopter, vérifiez qu'il est libre sur annuaire-entreprises.data.gouv.fr et sur le site de l'INPI.
- **Les engagements** affichés sur le site (devis avant intervention, pièces remplacées rendues, délais de conservation des données…) sont des pratiques courantes. Relisez-les : ils doivent correspondre à ce que vous faites vraiment. Ils se trouvent dans `site/index.php`, `site/inc/contenu.php` et `site/mentions-legales/index.php`.
- **Les mentions légales** : complétez le médiateur de la consommation dans `site/mentions-legales/index.php`.
- **Vos photos** : rien ne remplace de vraies photos de l'atelier et de vos montages. Posez un fichier dans `outils/originaux/`, ajoutez-le à `outils/photos.json`, puis lancez `python3 outils/images.py`.

## Les images 3D

Le PC qui tourne sur l'accueil, la vue éclatée, la tour blanche et les composants sont des images de synthèse calculées
à partir d'un modèle écrit pour ce site (`outils/3d/pc3d.py`) : aucune photo de banque d'images, aucun produit de marque copié.
Elles sont déjà dans `site/ressources/images/3d/` ; il n'y a rien à faire pour mettre le site en ligne.

Pour les recalculer (changer une couleur d'éclairage dans `pc3d.py`, par exemple), il faut un ordinateur avec Python :

```
pip install bpy pillow numpy          # bpy = le moteur de rendu de Blender, sans interface
sh outils/3d/calculer-tout.sh         # compter deux à trois heures sur un processeur à 4 cœurs
```

- Les deux couleurs des LED (`GLACE` et `VIOLET`) sont en tête de `pc3d.py` ; ce sont aussi celles du site (`--glace` et `--violet` dans `site.css`).
- L'écran de la page « Sites web » affiche une capture de votre page d'accueil : `outils/3d/ecran.png`. Si le nom ou l'accueil change, remplacez cette capture puis lancez
  `python outils/3d/rendre.py piece --piece ecran --nom ecran --sortie outils/3d/rendus/fixes --taille 1024x820 --refaire` et `python outils/3d/finition.py outils/3d/rendus`.
- Ces images sont des illustrations, et le site le dit dans ses mentions légales. De vraies photos de vos montages auront toujours plus de poids : voyez « Vos photos » ci-dessus.

## Le catalogue de composants

Les pièces du configurateur sont dans `site/ressources/catalogue/`, un fichier par famille, une pièce par ligne.
Les configurations conseillées sont dans `configs.json`.

Après toute modification :

```
node outils/valider-catalogue.mjs    # vérifie la forme des données
node outils/essai-moteur.mjs         # vérifie que chaque configuration conseillée est compatible
```

Les caractéristiques viennent des fiches des fabricants, mais un catalogue de plus de mille pièces peut contenir des erreurs : c'est pour cela que le site annonce une vérification par l'atelier avant toute commande.

## Aperçu sans hébergement

```
node outils/apercu.mjs
```

fabrique le dossier `apercu/` : tout le site réuni en un seul fichier, qui fonctionne sans PHP en mode démonstration (les réservations restent dans le navigateur).

## Crédits

- Polices Sofia Sans et IBM Plex Mono, licence SIL Open Font License.
- Photo du pont du Robinet à Donzère : KimonBerlin, CC BY-SA 2.0, via Wikimedia Commons (créditée sur le site).
- Images 3D : modèle et rendus réalisés pour ce site avec Blender (moteur Cycles), logiciel libre sous licence GPL ; les images produites vous appartiennent.
