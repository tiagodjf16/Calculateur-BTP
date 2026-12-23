/* Données du prototype. Tout vient du site petanquefrancaise.com (relevé le 22 décembre 2026),
   sauf les entrées marquées `exemple: true`, ajoutées pour montrer les différents états d'une étape,
   et les nombres de places (`places`, `restantes`), qui sont des chiffres d'exemple.
   `places` : nombre maximum d'équipes. `file` : file d'attente en cas d'affluence. */

const CIRCUITS = {
  M: { nom: 'Masculin', court: 'Masc.' },
  F: { nom: 'Féminin', court: 'Fém.' },
  V: { nom: 'Vétérans', court: 'Vét.' },
};

const RES = 'https://www.resultats-ppf.com/resultats/Page_Rslt_';

/* Saison à venir */
const ETAPES_2027 = [
  {
    id: 'gf27', circuits: ['M', 'F', 'V'], ville: 'Sin-le-Noble', dep: 'Nord',
    titre: 'Grande Finale PPF 2027', niveau: 'Clôture du PPF Tour 2026', format: 'Triplette',
    debut: '2027-03-05', fin: '2027-03-07', lieu: 'Boulodrome du Douaisis', etat: 'qualif', image: 'or',
    texte: 'Trois jours pour clore le circuit 2026. Les équipes se composent à partir des listes pré-qualificatives : le premier du classement choisit ses deux partenaires, puis le suivant, jusqu’à former douze équipes. Les vainqueurs du Mondial La Marseillaise sont qualifiés d’office et le comité directeur attribue trois invitations.',
    faits: [['Messieurs', '61 joueurs pré-qualifiés'], ['Dames', '33 joueuses pré-qualifiées'], ['Vétérans', '38 joueurs pré-qualifiés'], ['Tableau', '16 équipes de 3 joueurs']],
  },
  {
    id: 'lv27', circuits: ['M'], ville: 'Les Vans', dep: 'Ardèche',
    titre: 'PPF Tour 2027 : Les Vans', niveau: 'National Open Top 1000', format: 'Triplette',
    debut: '2027-05-15', fin: '2027-05-15', lieu: 'Les Armas, 07140 Les Vans', etat: 'ouvert', restantes: 100, places: 600, file: true, image: 'etape1',
    organisateur: 'Joyeux Pétanqueurs Vanséens', tarif: 30,
    texte: 'Première étape ouverte de la saison 2027. Concours national ouvert à tous les licenciés des fédérations membres de la FIPJP, sans invitation.',
  },
  {
    id: 'ru27', circuits: ['M', 'F'], ville: 'Rumilly', dep: 'Haute-Savoie', exemple: true,
    titre: 'PPF Tour 2027 : Rumilly', niveau: 'National', format: 'Triplette mixte',
    debut: '2027-05-22', fin: '2027-05-23', lieu: 'Boulodrome de Rumilly', etat: 'bientot', ouverture: '2027-02-01', image: 'etape2', tarif: 30,
    texte: 'En triplette mixte, les joueurs marquent leurs points dans le circuit masculin et les joueuses dans le circuit féminin.',
  },
  {
    id: 'ni27', circuits: ['V'], ville: 'Nice Métropole', dep: 'Alpes-Maritimes', exemple: true,
    titre: 'PPF Tour 2027 : Nice Métropole', niveau: 'National vétérans', format: 'Triplette',
    debut: '2027-06-11', fin: '2027-06-11', lieu: 'CASE Nice, 11 bis avenue de Rimiez', etat: 'ouvert', restantes: 12, places: 128, image: 'etape1',
    organisateur: 'CASE Nice', tarif: 30,
    texte: 'Étape du circuit vétérans sur une journée.',
  },
  {
    id: 'bl27', circuits: ['F'], ville: 'Blangy-sur-Bresle', dep: 'Seine-Maritime', exemple: true,
    titre: 'PPF Tour 2027 : Blangy-sur-Bresle', niveau: 'National féminin', format: 'Triplette',
    debut: '2027-06-12', fin: '2027-06-13', lieu: 'Boulodrome de Blangy-sur-Bresle', etat: 'complet', restantes: 0, places: 128, image: 'etape2',
    organisateur: 'SEP Blangy-Bouttancourt Pétanque', tarif: 30,
    texte: 'Tableau complet. Une liste d’attente prend le relais en cas de désistement.',
  },
];

/* Saison 2026, terminée : [n°, ville, département, début, fin, format, page de résultats, note] */
const CAL_2026 = {
  M: [
    [1, 'Rumilly', 'Haute-Savoie', '05-23', '05-24', 'Triplette mixte', 'PPF_TOUR_2026_RUMILLY_MIXTE'],
    [2, 'Les Vans', 'Ardèche', '05-30', '05-31', 'Triplette', 'PPF_TOUR_2026_LES_VANS_CIRCUIT_MASCULIN'],
    [3, 'Blangy-sur-Bresle', 'Seine-Maritime', '06-13', '06-14', 'Triplette', 'PPF_TOUR_2026_BLANGY_OPEN'],
    [3, 'Nice Métropole', 'Alpes-Maritimes', '06-13', '06-14', 'Triplette', null],
    [4, 'Marseille', 'Bouches-du-Rhône', '07-05', '07-08', 'Triplette', null, 'Mondial La Marseillaise'],
    [5, 'Valréas', 'Vaucluse', '07-11', '07-12', 'Triplette', 'PPFVALREAS2026TOP1000'],
    [6, 'Espalion', 'Aveyron', '08-08', '08-09', 'Triplette', 'PPF_TOUR_2026_ESPALION_CIRCUIT_MASCULIN'],
    [7, 'Trévoux', 'Ain', '08-15', '08-16', 'Triplette', 'PPF_TOUR_2026_TREVOUX_TRI_OPEN'],
    [8, 'Bastia', 'Haute-Corse', '08-22', '08-23', 'Triplette', 'PPF_TOUR_2026_BASTIA_OPEN'],
    [8, 'Kerlouan', 'Finistère', '08-22', '08-23', 'Triplette', 'PPF_TOUR_2026_KERLOUAN_CIRCUIT_MASCULIN'],
    [9, 'Auch', 'Gers', '08-29', '08-30', 'Triplette', 'PPF_TOUR_2026_AUCH_TRI_OPEN'],
    [10, 'La Talaudière', 'Loire', '09-05', '09-06', 'Triplette', 'PPF_TOUR_2026_TALAU_H'],
    [11, 'Carcassonne', 'Aude', '09-12', '09-13', 'Triplette', 'PPF_TOUR_2026_CARCASSONNE_TRI_OPEN'],
    [12, 'Île-Rousse', 'Haute-Corse', '09-19', '09-20', 'Triplette', 'PPF_TOUR_2026_ILE_ROUSSE_TRI_OPEN'],
    [12, 'Ruoms', 'Ardèche', '09-19', '09-20', 'Triplette', 'PPF_TOUR_2026_RUOMS_OPEN'],
    [13, 'Ota Porto', 'Corse-du-Sud', '09-26', '09-27', 'Triplette', 'PPF_TOUR_2026_OTA_PORTO_CIRCUIT_MASCULIN'],
    [14, 'Saint-Tropez', 'Var', '10-31', '11-01', 'Triplette', 'PPF_TOUR_2026_ST_TROPEZ_CIRCUIT_MASCULIN'],
  ],
  F: [
    [1, 'Rumilly', 'Haute-Savoie', '05-23', '05-24', 'Triplette mixte', 'PPF_TOUR_2026_RUMILLY_MIXTE'],
    [2, 'Blangy-sur-Bresle', 'Seine-Maritime', '06-13', '06-14', 'Triplette', 'PPF_TOUR_2026_BLANGY_FEM'],
    [2, 'Nice Métropole', 'Alpes-Maritimes', '06-13', '06-14', 'Triplette', null],
    [3, 'Espalion', 'Aveyron', '08-09', '08-10', 'Triplette', 'PPF_TOUR_2026_ESPALION_CIRCUIT_FEMININ'],
    [4, 'Bastia', 'Haute-Corse', '08-22', '08-23', 'Doublette', 'PPF_TOUR_2026_BASTIA_DB_FEM'],
    [5, 'Auch', 'Gers', '08-29', '08-30', 'Doublette', 'PPF_TOUR_2026_AUCH_DB_FEM'],
    [6, 'La Talaudière', 'Loire', '09-05', '09-06', 'Doublette', 'PPF_TOUR_2026_TALAU_FEM'],
    [7, 'Carcassonne', 'Aude', '09-12', '09-13', 'Doublette', 'PPF_TOUR_2026_CARCASSONNE_DB_FEM'],
    [8, 'Île-Rousse', 'Haute-Corse', '09-19', '09-20', 'Doublette', 'PPF_TOUR_2026_ILE_ROUSSE_DB_FEM'],
    [8, 'Ruoms', 'Ardèche', '09-19', '09-20', 'Triplette', 'PPF_TOUR_2026_RUOMS_FEM'],
    [9, 'Ota Porto', 'Corse-du-Sud', '09-26', '09-27', 'Doublette', 'PPF_TOUR_2026_CIRCUIT_FEMININ_OTA_PORTO'],
    [10, 'Saint-Tropez', 'Var', '10-31', '11-01', 'Triplette', 'PPF_TOUR_2026_CIRCUIT_FEMININ_ST_TROPEZ'],
  ],
  V: [
    [1, 'Les Vans', 'Ardèche', '05-29', '05-30', 'Triplette', 'PPF_TOUR_2026_LES_VANS_VETERANS'],
    [2, 'Nice Métropole', 'Alpes-Maritimes', '06-12', '06-12', 'Triplette', null],
    [3, 'Valréas', 'Vaucluse', '07-07', '07-08', 'Triplette', 'finale_v_t_rans_PPF_2026_VALREAS'],
    [4, 'Espalion', 'Aveyron', '08-07', '08-08', 'Triplette', 'PPF_TOUR_2026_ESPALION_CIRCUIT_VETERANS'],
    [5, 'Auch', 'Gers', '08-27', '08-28', 'Triplette', 'PPF_TOUR_2026_AUCH_TRI_VET'],
    [6, 'Carcassonne', 'Aude', '09-10', '09-11', 'Triplette', 'PPF_TOUR_2026_CARCASSONNE_VET'],
    [7, 'Ruoms', 'Ardèche', '09-17', '09-18', 'Triplette', 'PPF_TOUR_2026_RUOMS_VET'],
    [8, 'Ajaccio', 'Corse-du-Sud', '09-22', '09-23', 'Triplette', 'PPF_TOUR_2026_VETERAN_AJACCIO'],
    [9, 'Chusclan', 'Gard', '10-07', '10-08', 'Triplette', 'PPF_TOUR_2026_CHUSCLAN_CIRCUIT_VETERANS'],
  ],
};

const ETAPES_2026 = [];
for (const c of Object.keys(CAL_2026)) {
  for (const [num, ville, dep, d, f, format, page, note] of CAL_2026[c]) {
    ETAPES_2026.push({
      id: `26${c}${num}-${ville.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 6)}`,
      circuits: [c], ville, dep, num, format, note,
      titre: `PPF Tour 2026 : ${ville}`, niveau: note || `Étape ${num} du circuit ${CIRCUITS[c].nom.toLowerCase()}`,
      debut: `2026-${d}`, fin: `2026-${f}`, etat: 'termine',
      resultats: page ? `${RES}${page}.html` : null,
      image: num % 2 ? 'etape1' : 'etape2',
    });
  }
}
const ETAPES = [...ETAPES_2027, ...ETAPES_2026];

/* Classements 2026 = listes pré-qualificatives de la Grande Finale 2027.
   [rang, nom, club, département, points, détail, prime, mention] */
const CLASSEMENTS = {
  M: {
    titre: 'Liste pré-qualificative des 61 joueurs', mini: 4,
    bonus: '10 ou 11 étapes : +1 pt · 12 ou 13 étapes : +2 pts · 14 étapes : +3 pts',
    lignes: [
      [1, 'Mickaël Bonetto', 'Club Pétanque Bron Terraillon', 'Rhône', 49, '2 victoires + 2 finales + 1 demi-finale + 1 huitième = 48 pts · 11 étapes disputées : +1 pt', 3000],
      [2, 'Henri Lacroix', 'Boule Fleurie Crauroise', 'Var', 48, '2 victoires + 1 finale + 2 demi-finales + 1 quart = 48 pts · 8 étapes disputées', 2000],
      [3, 'Maison Durk', 'Pétanque Canouharde', 'Pyrénées-Orientales', 47, '2 victoires + 1 finale + 1 demi-finale + 1 quart + 2 huitièmes = 46 pts · 10 étapes disputées : +1 pt', 1500],
      [null, 'Yohan Cousin', 'Gonfreville L’Orcher', 'Seine-Maritime', 38, '3 victoires + 1 huitième = 38 pts · Vainqueur du Mondial La Marseillaise', 850, 'Qualifié d’office'],
      [4, 'Ludovic Montoro', 'CASE Nice', 'Alpes-Maritimes', 38, '1 victoire + 2 finales + 1 demi-finale + 2 huitièmes = 38 pts · 9 étapes disputées', 700],
      [5, 'Dylan Rocher', 'Fréjus International Pétanque', 'Var', 36, '2 victoires + 1 demi-finale + 1 quart + 1 huitième = 36 pts · 6 étapes disputées', 600],
      [6, 'Patrick Laur', 'Pétanque Montpezataise', 'Tarn-et-Garonne', 36, '1 victoire + 1 finale + 3 quarts + 1 huitième = 34 pts · 13 étapes disputées : +2 pts', 500],
      [7, 'Sébastien Rousseau', 'Le Carreau du Lathan', 'Indre-et-Loire', 35, '1 victoire + 2 finales + 1 quart + 1 huitième = 34 pts · 10 étapes disputées : +1 pt', 400],
      [8, 'Ricky Bes', 'Pétanque Club Family Carcassonne', 'Aude', 32, '1 victoire + 1 finale + 1 demi-finale + 1 quart + 1 huitième = 32 pts · 7 étapes disputées', 350],
      [null, 'Jean « Moineau » Feltain', 'La Boule Moulietsoise', 'Gironde', 30, '2 victoires + 1 demi-finale = 30 pts · 3 étapes disputées', null, 'Non éligible'],
      [9, 'Moïse Helfrick', 'La Boule Moulietsoise', 'Gironde', 30, '2 victoires + 1 demi-finale = 30 pts · 5 étapes disputées', 300],
      [10, 'Gino Deslys', 'La Boule Aixoise', 'Bouches-du-Rhône', 30, '1 finale + 2 demi-finales + 1 quart + 2 huitièmes = 28 pts · 13 étapes disputées : +2 pts'],
      [11, 'Kévin Prud’homme', 'ASP Vaulx Village', 'Rhône', 28, '1 victoire + 1 finale + 1 demi-finale + 1 huitième = 28 pts · 6 étapes disputées'],
      [12, 'Jimmy Capeleaud', 'La Boule Moulietsoise', 'Gironde', 27, '2 victoires + 1 huitième = 26 pts · 10 étapes disputées : +1 pt'],
      [13, 'Basil Jackel', 'Sport Pétanque Île-Rousse Balagne', 'Haute-Corse', 27, '2 victoires + 1 huitième = 26 pts · 10 étapes disputées : +1 pt'],
      [14, 'Antoine « Tchato » Cano', 'Pétanque Arlancoise', 'Puy-de-Dôme', 27, '2 demi-finales + 2 quarts + 3 huitièmes = 26 pts · 11 étapes disputées : +1 pt'],
      [15, 'Romain Fournié', 'ASP Vaulx Village', 'Rhône', 26, '1 victoire + 1 finale + 1 quart + 1 huitième = 26 pts · 7 étapes disputées'],
    ],
  },
  F: {
    titre: 'Liste pré-qualificative des 33 joueuses', mini: 3,
    bonus: '6 ou 7 étapes : +1 pt · 8 ou 9 étapes : +2 pts · 10 étapes : +3 pts',
    lignes: [
      [1, 'Torea Tairio', 'La Boule Moulietsoise', 'Gironde', 44, '3 victoires + 1 finale = 44 pts · 5 étapes disputées', 2500],
      [2, 'Charlotte Darodes', 'La Boule Moulietsoise', 'Gironde', 44, '3 victoires + 1 demi-finale + 1 huitième = 44 pts · 5 étapes disputées', 1500],
      [3, 'Anna Maillard', 'US La Boule Tropézienne', 'Var', 42, '2 victoires + 1 finale + 1 demi-finale + 1 quart = 42 pts · 5 étapes disputées', 1000],
      [4, 'Camille Picard', 'Thonon', 'Haute-Savoie', 37, '2 victoires + 2 demi-finales = 36 pts · 6 étapes disputées : +1 pt', 650],
      [5, 'Dorine Mesmin', 'Pétanque Pontivyenne', 'Morbihan', 24, '1 victoire + 2 demi-finales = 24 pts · 4 étapes disputées', 350],
      [6, 'Kaylie Victoor-Demeter', 'CASE Nice', 'Alpes-Maritimes', 22, '1 finale + 1 demi-finale + 1 quart + 2 huitièmes = 22 pts · 5 étapes disputées'],
      [7, 'Pauline Reguenga', 'Thonon', 'Haute-Savoie', 20, '1 victoire + 2 quarts = 20 pts · 5 étapes disputées'],
      [8, 'Josée Donatini', 'Ajaccio Sport Pétanque', 'Corse-du-Sud', 20, '1 victoire + 2 quarts = 20 pts · 3 étapes disputées'],
      [9, 'Johanna Porri', 'Ajaccio Sport Pétanque', 'Corse-du-Sud', 20, '1 victoire + 2 quarts = 20 pts · 3 étapes disputées'],
      [10, 'Sandrine Ginier-Maurel', 'AB Saint-Andréenne', 'Alpes-de-Haute-Provence', 20, '1 victoire + 2 quarts = 20 pts · 5 étapes disputées'],
      [11, 'Laëtitia Canavero', 'Sport Pétanque Île-Rousse Balagne', 'Haute-Corse', 18, '1 victoire + 1 quart + 1 huitième = 18 pts · 4 étapes disputées'],
      [12, 'Nadia Djabri', 'Sport Pétanque Île-Rousse Balagne', 'Haute-Corse', 18, '1 victoire + 1 quart + 1 huitième = 18 pts · 4 étapes disputées'],
      [13, 'Aurelia Blazquez Ruiz', 'Pétanque Arlancoise', 'Puy-de-Dôme', 18, '1 victoire + 1 quart + 1 huitième = 18 pts · 5 étapes disputées'],
      [14, 'Angélique Colombet', 'Pétanque Arlancoise', 'Puy-de-Dôme', 18, '2 demi-finales + 1 quart + 1 huitième = 18 pts · 4 étapes disputées'],
      [15, 'Manon Mahé', 'Étoile Bouliste Septemoise', 'Bouches-du-Rhône', 18, '1 demi-finale + 2 quarts + 2 huitièmes = 18 pts · 5 étapes disputées'],
      [16, 'Amélie Romuald', 'Thonon', 'Haute-Savoie', 16, '1 victoire + 1 quart = 16 pts · 5 étapes disputées'],
    ],
  },
  V: {
    titre: 'Liste pré-qualificative des 38 joueurs', mini: 0,
    bonus: '6 ou 7 étapes : +1 pt · 8 étapes : +2 pts',
    lignes: [
      [1, 'Yves Datas-Tapie', 'CB Saubion', 'Landes', 36, '1 victoire + 2 finales + 1 demi-finale + 1 huitième = 36 pts · 5 étapes disputées', 2000],
      [2, 'Philippe André', 'Boule du Cap Agde', 'Hérault', 28, '1 victoire + 1 demi-finale + 1 quart + 2 huitièmes = 26 pts · 8 étapes disputées : +2 pts', 1300],
      [3, 'Dominique Lacroix', 'US La Boule Tropézienne', 'Var', 27, '1 victoire + 1 finale + 1 demi-finale = 26 pts · 6 étapes disputées : +1 pt', 800],
      [4, 'Francis Duculty', 'PS Rieumoise', 'Haute-Garonne', 26, '1 victoire + 1 finale + 1 demi-finale = 26 pts · 4 étapes disputées', 600],
      [5, 'Pascal Tellier', 'Boule du Cap Agde', 'Hérault', 26, '1 victoire + 1 demi-finale + 1 quart + 1 huitième = 24 pts · 8 étapes disputées : +2 pts', 300],
      [6, 'Christophe Canavero', 'Pétanque Bastia L’Arinella', 'Haute-Corse', 24, '1 victoire + 1 demi-finale + 1 quart + 1 huitième = 24 pts · 3 étapes disputées'],
      [7, 'Élie Benmergui', 'CB Saubion', 'Landes', 22, '1 victoire + 1 finale + 1 huitième = 22 pts · 4 étapes disputées'],
      [8, 'Frédéric Bodet', 'Pétanqueurs Barrabans', 'Lozère', 21, '1 victoire + 1 quart + 2 huitièmes = 20 pts · 6 étapes disputées : +1 pt'],
      [9, 'Patrick Alibert', 'La Mini Boule St-Julien-en-St-Alban', 'Ardèche', 19, '1 victoire + 1 quart + 1 huitième = 18 pts · 6 étapes disputées : +1 pt'],
      [10, 'Michel Balbalian', 'La Mini Boule St-Julien-en-St-Alban', 'Ardèche', 18, '1 victoire + 1 quart + 1 huitième = 18 pts · 4 étapes disputées'],
      [11, 'Joël Barrier', 'Lalanne Arqué', 'Gers', 18, '2 finales + 1 huitième = 18 pts · 4 étapes disputées'],
      [12, 'Denis Calvignac', 'La Boule Serignanaise', 'Hérault', 17, '2 demi-finales + 2 huitièmes = 16 pts · 7 étapes disputées : +1 pt'],
      [13, 'Patrick Galletti', 'La Boule Serignanaise', 'Hérault', 17, '2 demi-finales + 2 huitièmes = 16 pts · 7 étapes disputées : +1 pt'],
    ],
  },
};

const BAREME = [['Vainqueur', 12], ['Finaliste', 8], ['Demi-finaliste', 6], ['Quart de finaliste', 4], ['Huitième de finaliste', 2]];

const ACTUS = [
  { date: '2026-02-25', titre: 'Programme Grande Finale PPF 2026', texte: 'Le programme complet de la Grande Finale PPF, les 7 et 8 mars 2026, est en ligne.', lien: 'https://www.petanquefrancaise.com/nos-actualites/' },
  { date: '2026-02-09', titre: 'Circuit PPF Tour 2026 – Masculin', texte: '14 étapes dans 17 villes, de Rumilly le 23 mai à Saint-Tropez le 1er novembre. Les inscriptions ouvrent selon le calendrier publié avec la carte du circuit.', lien: 'https://www.petanquefrancaise.com/actualite/circuit-ppf-tour-2026-masculin/' },
  { date: '2026-02-09', titre: 'Circuit PPF Tour 2026 – Féminin', texte: '10 étapes dans 12 villes, en doublette ou en triplette selon les rendez-vous.', lien: 'https://www.petanquefrancaise.com/actualite/circuit-ppf-tour-2026-feminin/' },
  { date: '2026-02-09', titre: 'Circuit PPF Tour 2026 – Vétérans', texte: '9 étapes en semaine, des Vans le 29 mai à Chusclan le 8 octobre.', lien: 'https://www.petanquefrancaise.com/actualite/circuit-ppf-tour-2026-veterans/' },
  { date: '2025-11-04', titre: 'PPF Tour 2025 – Myron Baudino et Charlotte Darodes au sommet !', texte: 'Le rideau est tombé sur le PPF Tour 2025 après une dernière étape spectaculaire à Saint-Tropez. Déjà leader avant ce rendez-vous, Myron Baudino s’impose comme le grand vainqueur du circuit masculin. Chez les dames, Charlotte Darodes conclut elle aussi une saison remarquable et décroche le titre.', lien: 'https://www.petanquefrancaise.com/nos-actualites/' },
  { date: '2025-10-29', titre: 'PPF Tour 2025 : Saint-Tropez, l’étape de tous les dangers', texte: 'Vainqueurs à Saint-Tropez en 2024, Myron Baudino, Jean-Michel Puccinelli et Mickaël Bonetto reviennent en position de force : les trois hommes dominent encore le circuit avant ce dernier rendez-vous.', lien: 'https://www.petanquefrancaise.com/nos-actualites/' },
];

const VIDEOS = [
  { id: 'S2aGgX0aZKA', date: '2026-12-03', circuit: 'M', titre: 'Étape 10 · La Talaudière', sous: 'Sortie de poules : Dubois vs Chareyre' },
  { id: 'wunYFrOdP_k', date: '2026-11-30', circuit: 'F', titre: 'Étape 6 · La Talaudière', sous: 'Finale : Miclo vs Darodes' },
  { id: 'zfcNieE035c', date: '2026-11-25', circuit: 'F', titre: 'Étape 6 · La Talaudière', sous: '8e de finale : Beji vs Colombet' },
  { id: 'yDb2034VPks', date: '2026-11-12', circuit: 'F', titre: 'Étape 5 · Auch', sous: 'Finale : Agrinier vs Darodes' },
  { id: 'Pr8381ZMet4', date: '2026-11-09', circuit: 'F', titre: 'Étape 5 · Auch', sous: 'Demi-finale : Darodes vs Tamen' },
  { id: 'LJIAQKqCdmg', date: '2026-11-01', circuit: 'F', titre: 'Étape 10 · Saint-Tropez', sous: 'Finale : Peyrot vs Djabri' },
];
const CHAINE = 'https://www.youtube.com/@ppfpetanque';

const PRODUITS = [
  { id: 'tshirt-compo', nom: 'T-Shirt Compo', prix: 25, cat: 'T-shirt', tailles: true, texte: 'Manches courtes, mesh et interlock 100 % polyester, 140 g.' },
  { id: 'polo', nom: 'Polo Zip Compo', prix: 35, cat: 'Polo', tailles: true, texte: 'Polo zippé manches courtes, mesh et interlock 100 % polyester, 140 g.' },
  { id: 'veste', nom: 'Veste Compo', prix: 55, cat: 'Veste', tailles: true, texte: '94 % polyester, 6 % spandex, 280 g.' },
  { id: 'tshirt-supporter', nom: 'T-Shirt Supporter', prix: 30, cat: 'T-shirt', tailles: true, texte: 'Manches courtes, mesh et interlock 100 % polyester, 140 g.' },
  { id: 'pantalon', nom: 'Pantalon compo', prix: 45, cat: 'Pantalon', tailles: true, texte: '94 % polyester, 6 % spandex, 280 g.' },
  { id: 'casquette', nom: 'Casquette Compo', prix: 25, cat: 'Casquette', texte: '100 % coton, taille ajustable par scratch, visière bombée, logo PPF brodé.' },
  { id: 'livre', nom: 'La Pétanque selon Dylan Rocher', prix: 24.95, cat: 'Livre', texte: 'Exclusivité : dédicacé par Dylan Rocher. 192 pages, broché, grand format.' },
];

const REGLEMENT = [
  ['Les compétitions éligibles', 'Labellisé par la FFPJP jusqu’en 2026, le circuit PPF Tour est une sélection de concours nationaux (Top 300, Top 500, Top 1000 ou plus) inscrits au calendrier de la FFPJP et des fédérations étrangères. Il est ouvert aux joueurs licenciés auprès des fédérations membres de la FIPJP. Les concours du circuit ne peuvent pas être limités aux seules invitations : chacun peut s’inscrire librement.'],
  ['Les inscriptions', 'Toutes les inscriptions aux nationaux du circuit sont gérées par PPF. Chaque participant s’engage à respecter le règlement FFPJP et les règles sportives de l’évènement. Une inscription annulée par un participant à moins de 7 jours de l’évènement n’est pas remboursée. Pour modifier une inscription : inscription@petanquefrancaise.com.'],
  ['Attribution des points', 'Vainqueur : 12 points. Finaliste : 8. Demi-finaliste : 6. Quart de finaliste : 4. Huitième de finaliste : 2. À Rumilly, en triplette mixte, les joueurs marquent dans le circuit masculin et les joueuses dans le circuit féminin. Un bonus de fidélité s’ajoute en fin de saison selon le nombre d’étapes réellement disputées : 10 participations +1 point, 12 participations +2, 14 participations +3.'],
  ['Classement annuel et primes', 'Dotation du classement masculin : 10 200 €. 1er : 3 000 € · 2e : 2 000 € · 3e : 1 500 € · 4e : 850 € · 5e : 700 € · 6e : 600 € · 7e : 500 € · 8e : 400 € · 9e : 350 € · 10e : 300 €. En cas d’égalité parfaite, les joueurs concernés cumulent leurs primes et les partagent à parts égales.'],
  ['Accès à la Grande Finale', 'Le classement annuel donne une liste pré-qualificative d’au moins 60 joueurs, à condition d’avoir disputé au moins 4 étapes sur 16. Seize équipes de trois joueurs disputent la Grande Finale : le premier du classement choisit ses deux partenaires dans la liste, et ainsi de suite jusqu’à douze équipes. Les vainqueurs du Mondial La Marseillaise sont qualifiés d’office et trois invitations sont attribuées par le comité directeur.'],
  ['Droit à l’image', 'Chaque joueur inscrit à une étape accepte d’être filmé et consent à l’utilisation de son image sur les médias et réseaux de PPF et de ses partenaires, Web TV comprise. Il en va de même pour la Grande Finale.'],
];

const CLUBS = [
  ['ABC Draguignan', 'Boulodrome municipal Marcel Oliver, avenue des Vignerons', '83300 Draguignan'],
  ['Ajaccio Sport Pétanque', '5 boulevard Sampiero', '20000 Ajaccio'],
  ['Amicale Pétanque Espalion', '13 rue de Perse', '12500 Espalion'],
  ['AS’S Petanq’s National Sète', 'Ancienne caserne Vauban, bât. B', '34200 Sète'],
  ['Association Ped Tanca', '20 rue Antonin Chauliac', '34080 Montpellier'],
  ['AS Soustons Pétanque', '17 rue de Moscou', '40140 Soustons'],
  ['CASE Nice', '11 bis avenue de Rimiez', '06100 Nice'],
  ['Club Bouliste Monégasque', '7 rue de l’Industrie', '98000 Monaco'],
  ['Joyeux Pétanqueurs Vanséens', '430 Les Armas', '07140 Les Vans'],
  ['La Boule Tropézienne', '76 rue François Sibilli', '83990 Saint-Tropez'],
  ['La Bruxelloise à Pétanque', '58 rue de l’Étoile', '1620 Drogenbos, Belgique'],
  ['Pétanque Trévoltienne', 'Boulodrome Paco Guttierez, 205 allée du Roquet', '01600 Trévoux'],
  ['SEP Blangy-Bouttancourt Pétanque', 'BP 123', '76340 Blangy-sur-Bresle'],
  ['Sou des Écoles Laïques La Talaudière', 'Section pétanque, 19 rue Romain Rolland', '42350 La Talaudière'],
  ['Sport Pétanque Île-Rousse Balagne', 'Le Glacier, 3 place Paoli', '20220 L’Île-Rousse'],
];

const PARTENAIRES = ['Le Roi Solaire', 'Obut', 'Eldera', 'FFPJP'];
const CONTACT = { adresse: '70 impasse de la Zone Artisanale, 26790 Suze-la-Rousse (Drôme)', tel: '07 66 48 53 50', mail: 'ppfcomm@gmail.com', inscriptions: 'inscription@petanquefrancaise.com', site: 'https://www.petanquefrancaise.com' };
