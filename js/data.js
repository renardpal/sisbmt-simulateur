/* =====================================================================
   Données de départ du simulateur – SISBMT
   Source : budget 2025 (BP, DM, réalisé) + proposition 2026.
   Toutes ces valeurs sont modifiables dans l'interface ; ce fichier
   ne sert qu'à l'état initial (et au bouton « Réinitialiser »).
   ===================================================================== */

// Chaque ligne a un montant 2026 (« montant ») ; les années suivantes sont
// pré-remplies avec le même montant (sauf lignes « ponctuel » : 0) et restent
// modifiables dans les onglets par année (champ « montants »).
// nature : ponctuel | report (calculé) | cotisations (calculé)

window.DEFAULT_STATE = {
  version: 17,
  meta: {
    nom: "SISBMT – Syndicat intercommunal d'intérêt scolaire",
    siege: "Thizy (89420)",
    baseYear: 2026,
    histYear: 2025, // année passée affichée pour comparaison (BP 2025, non modifiable)
    years: [2026, 2027, 2028, 2029],
    // Effectifs d'une année = enfants de la rentrée de septembre de cette année.
    // Les cotisations de l'année N sont réparties sur les effectifs de la rentrée N−1
    // (rentrée 2025 → cotisations 2026) ; le coût par enfant utilise les enfants de l'année.
    cleDecalee: true,
  },

  /* ---------------- Lignes du budget de fonctionnement ---------------- */
  lignes: [
    // ----- Dépenses -----
    { id: "d002", sens: "dep", chap: "002", art: "002", lib: "Déficit de fonctionnement reporté", bp25: 0, real25: 0.0, montant: 105.19, cat: "FIN", nature: "ponctuel", com: "" },
    { id: "d023", sens: "dep", chap: "023", art: "023", lib: "Virement à la section d'investissement", bp25: 1500, real25: 0.0, montant: 1279.94, cat: "FIN", nature: "ponctuel", com: "Selon les investissements de l'année" },

    { id: "d6042", sens: "dep", chap: "011", art: "6042", lib: "Achats de prestations de services", bp25: 1078, real25: 1067.5, montant: 1800, cat: "SCO", com: "piscine – classe bleue" },
    { id: "d60622", sens: "dep", chap: "011", art: "60622", lib: "Carburants", bp25: 3800, real25: 2495.58, montant: 1300, cat: "TRA", com: "bus temps méridien + sorties + CDL Isle" },
    { id: "d60628", sens: "dep", chap: "011", art: "60628", lib: "Autres fournitures non stockées", bp25: 100, real25: 0.0, montant: 0, cat: "ADM", com: "" },
    { id: "d60631", sens: "dep", chap: "011", art: "60631", lib: "Fournitures d'entretien", bp25: 1400, real25: 1448.6, montant: 1550, cat: "BAT", com: "classes et cantine" },
    { id: "d60632", sens: "dep", chap: "011", art: "60632", lib: "Fournitures de petit équipement", bp25: 100, real25: 340.79, montant: 500, cat: "ADM", com: "1 lecteur CD-ROM + 2 disques durs externes" },
    { id: "d60636", sens: "dep", chap: "011", art: "60636", lib: "Habillement et vêtements de travail", bp25: 50, real25: 0.0, montant: 50, cat: "PER", com: "" },
    { id: "d6064", sens: "dep", chap: "011", art: "6064", lib: "Fournitures administratives", bp25: 150, real25: 224.22, montant: 100, cat: "ADM", com: "" },
    { id: "d6067", sens: "dep", chap: "011", art: "6067", lib: "Fournitures scolaires", bp25: 3000, real25: 3852.8, montant: 3000, cat: "SCO", com: "1 500 € par classe" },
    { id: "d60668", sens: "dep", chap: "011", art: "60668", lib: "Pharmacie", bp25: 0, real25: 0.0, montant: 50, cat: "SCO", com: "trousse de secours" },
    { id: "d615221", sens: "dep", chap: "011", art: "615221", lib: "Entretien, réparations bâtiments publics", bp25: 0, real25: 69.82, montant: 130, cat: "BAT", com: "vitres école Montréal – 2 interventions/an" },
    { id: "d61551", sens: "dep", chap: "011", art: "61551", lib: "Entretien matériel roulant", bp25: 5000, real25: 5783.7, montant: 3000, cat: "TRA", com: "bus cantine" },
    { id: "d61558", sens: "dep", chap: "011", art: "61558", lib: "Entretien autres biens mobiliers", bp25: 50, real25: 0.0, montant: 0, cat: "BAT", com: "" },
    { id: "d6156", sens: "dep", chap: "011", art: "6156", lib: "Maintenance", bp25: 1100, real25: 933.16, montant: 950, cat: "ADM", com: "2 copieurs" },
    { id: "d6161", sens: "dep", chap: "011", art: "6161", lib: "Assurance multirisques", bp25: 360, real25: 356.19, montant: 370, cat: "BAT", com: "" },
    { id: "d6168", sens: "dep", chap: "011", art: "6168", lib: "Autres primes d'assurance", bp25: 3000, real25: 3079.8, montant: 3200, cat: "ADM", com: "À ventiler : part assurance du bus ?" },
    { id: "d6232", sens: "dep", chap: "011", art: "6232", lib: "Fêtes et cérémonies", bp25: 500, real25: 304.76, montant: 750, cat: "SCO", com: "Noël des élèves et agents" },
    { id: "d6236", sens: "dep", chap: "011", art: "6236", lib: "Catalogues et imprimés", bp25: 900, real25: 898.8, montant: 0, cat: "RES", com: "tickets de cantine" },
    { id: "d6247", sens: "dep", chap: "011", art: "6247", lib: "Transports collectifs", bp25: 1240, real25: 455.0, montant: 1200, cat: "SCO", com: "piscine – classe bleue" },
    { id: "d6251", sens: "dep", chap: "011", art: "6251", lib: "Voyages, déplacements et missions", bp25: 300, real25: 414.2, montant: 450, cat: "RES", com: "régie cantine SGC" },
    { id: "d6261", sens: "dep", chap: "011", art: "6261", lib: "Frais d'affranchissement", bp25: 85, real25: 0.0, montant: 100, cat: "ADM", com: "" },
    { id: "d6262", sens: "dep", chap: "011", art: "6262", lib: "Frais de télécommunications", bp25: 1400, real25: 1581.52, montant: 1800, cat: "ADM", com: "2 abonnements fibre + 1 portable" },
    { id: "d6281", sens: "dep", chap: "011", art: "6281", lib: "Concours divers – cotisations", bp25: 0, real25: 0.0, montant: 320, cat: "ADM", com: "AGEDI logiciel syndicat" },
    { id: "d6288", sens: "dep", chap: "011", art: "6288", lib: "Autres services extérieurs (repas cantine)", bp25: 18500, real25: 18248.85, montant: 19000, montants: { 2026: 19000, 2027: 21663.45, 2028: 21663.45, 2029: 21663.45 }, cat: "RES", com: "repas EHPAD Thizy – 4,05 €/repas × 5349 repas à partir de 2027" },

    { id: "d6336", sens: "dep", chap: "012", art: "6336", lib: "Cotisations CNFPT et CDG FPT", bp25: 1040, real25: 483.0, montant: 1000, cat: "PER", com: "" },
    { id: "d64111", sens: "dep", chap: "012", art: "64111", lib: "Rémunération principale titulaires", bp25: 30100, real25: 33151.75, montant: 29000, cat: "PER", com: "net + prévoyance + IRCANTEC + RAFP + URSSAF" },
    { id: "d64112", sens: "dep", chap: "012", art: "64112", lib: "SFT, indemnité de résidence", bp25: 560, real25: 644.82, montant: 560, cat: "PER", com: "3 agents" },
    { id: "d64118", sens: "dep", chap: "012", art: "64118", lib: "Autres indemnités (RIFSEEP)", bp25: 1500, real25: 1348.14, montant: 2000, cat: "PER", com: "RIFSEEP" },
    { id: "d64131", sens: "dep", chap: "012", art: "64131", lib: "Rémunérations non titulaires", bp25: 35640, real25: 36839.81, montant: 25000, cat: "PER", com: "net + URSSAF + IRCANTEC" },
    { id: "d64138", sens: "dep", chap: "012", art: "64138", lib: "Primes et autres indemnités (RIFSEEP)", bp25: 600, real25: 692.21, montant: 900, cat: "PER", com: "RIFSEEP" },
    { id: "d6451", sens: "dep", chap: "012", art: "6451", lib: "Cotisations URSSAF", bp25: 17600, real25: 18393.0, montant: 16500, cat: "PER", com: "URSSAF agents CNRACL" },
    { id: "d6453", sens: "dep", chap: "012", art: "6453", lib: "Cotisations caisses de retraite", bp25: 8000, real25: 9792.94, montant: 7860, cat: "PER", com: "ATIACL + RAFP + CNRACL + IRCANTEC" },
    { id: "d6454", sens: "dep", chap: "012", art: "6454", lib: "Cotisations ASSEDIC", bp25: 1480, real25: 1498.0, montant: 1100, cat: "PER", com: "contractuel" },
    { id: "d6455", sens: "dep", chap: "012", art: "6455", lib: "Assurance du personnel", bp25: 3200, real25: 2724.07, montant: 3000, cat: "PER", com: "" },
    { id: "d6475", sens: "dep", chap: "012", art: "6475", lib: "Médecine du travail, pharmacie", bp25: 500, real25: 502.9, montant: 800, cat: "PER", com: "" },

    { id: "d65311", sens: "dep", chap: "65", art: "65311", lib: "Indemnités de fonction (élus)", bp25: 3320, real25: 2474.58, montant: 3500, cat: "ELU", com: "élus" },
    { id: "d65313", sens: "dep", chap: "65", art: "65313", lib: "Cotisations de retraite (élus)", bp25: 0, real25: 70.0, montant: 150, cat: "ELU", com: "" },
    { id: "d65331", sens: "dep", chap: "65", art: "65331", lib: "Indemnités de fonction (autres)", bp25: 150, real25: 35.0, montant: 0, cat: "ELU", com: "" },
    { id: "d6541", sens: "dep", chap: "65", art: "6541", lib: "Créances admises en non-valeur", bp25: 0, real25: 79.1, montant: 0, cat: "FIN", com: "" },
    { id: "d65568", sens: "dep", chap: "65", art: "65568", lib: "Contributions aux organismes de regroupement", bp25: 0, real25: 0.0, montant: 3000, cat: "SCO", com: "3 enfants école Guillon (dérogation) – 1 000 €/enfant" },
    { id: "d65888", sens: "dep", chap: "65", art: "65888", lib: "Autres charges de gestion courante", bp25: 10, real25: 0.66, montant: 5, cat: "ADM", com: "PAS" },
    { id: "d673", sens: "dep", chap: "67", art: "673", lib: "Titres annulés (exercices antérieurs)", bp25: 100, real25: 0.0, montant: 0, cat: "FIN", com: "" },

    // ----- Recettes -----
    { id: "r002", sens: "rec", chap: "002", art: "002", lib: "Résultat de fonctionnement reporté", bp25: 18505.12, real25: 0, montant: 0, cat: "FIN", nature: "report", com: "Calculé : fonds de roulement de l'année précédente" },
    { id: "r7067", sens: "rec", chap: "70", art: "7067", lib: "Redevances services périscolaires (cantine)", bp25: 19500, real25: 20665.8, montant: 23000, montants: { 2026: 23000, 2027: 26745.0, 2028: 26745.0, 2029: 26745.0 }, cat: "RES", com: "repas vendu 5 € (4,30 € au BP 2026) × 5349 repas à partir de 2027" },
    { id: "r70878", sens: "rec", chap: "70", art: "70878", lib: "Remboursements de frais par des tiers", bp25: 4135, real25: 4526.46, montant: 9500, cat: "ADM", com: "CCS bus, bâtiment, Coutarnoux et Marmeaux – à ventiler" },
    { id: "r7472", sens: "rec", chap: "74", art: "7472", lib: "Participation Région", bp25: 44000, real25: 26226.3, montant: 2300, cat: "TRA", com: "30 % de l\u2019accompagnement dans le bus scolaire" },
    { id: "r74748", sens: "rec", chap: "74", art: "74748", lib: "Participation des communes membres", bp25: 67925, real25: 67925, montant: 107250, cat: "FIN", nature: "cotisations", com: "Calculé : clé population / enfants" },
    { id: "r74888", sens: "rec", chap: "74", art: "74888", lib: "Autres dotations et participations", bp25: 0, real25: 282, montant: 280, cat: "ADM", com: "" },
    { id: "r75888", sens: "rec", chap: "75", art: "75888", lib: "Autres produits de gestion courante", bp25: 5, real25: 0.35, montant: 5, cat: "ADM", com: "PAS" },
    { id: "r773", sens: "rec", chap: "77", art: "773", lib: "Mandats annulés (exercices antérieurs)", bp25: 100, real25: 0, montant: 0, cat: "FIN", com: "" },
    { id: "r6419", sens: "rec", chap: "013", art: "6419", lib: "Remboursements rémunérations personnel", bp25: 0, real25: 462.98, montant: 1100, cat: "PER", nature: "ponctuel", com: "IJ Monnot" },
  ],

  /* ---------------- Communes ---------------- */
  // Population : BANATIC (population totale regroupée en vigueur, 971 hab.).
  // budgetCommune : produits de fonctionnement annuels de la commune (budget principal),
  // pour afficher le poids de la cotisation. Source : CFU 2025 de chaque commune.
  // Enfants par rentrée : 2025 = 5/1/3/14/2/8 (ont servi aux cotisations 2026) ;
  // 2026 et suivantes = calculées depuis la grille « Effectifs par classe ».
  communes: [
    { id: "c1", nom: "Blacy", insee: "89043", pop: 100, enfants: { 2025: 5, 2026: 7, 2027: 7, 2028: 7, 2029: 7 }, tendance: 0, budgetCommune: 124000, budgetSource: "CFU 2025 – recettes réelles de fonctionnement", statut: "membre" },
    { id: "c2", nom: "Marmeaux", insee: "89244", pop: 88, enfants: { 2025: 1, 2026: 2, 2027: 2, 2028: 2, 2029: 2 }, tendance: 0, budgetCommune: 121129, budgetSource: "CFU 2025 – recettes réelles de fonctionnement", statut: "membre" },
    { id: "c3", nom: "Massangis", insee: "89246", pop: 339, enfants: { 2025: 3, 2026: 3, 2027: 3, 2028: 3, 2029: 3 }, tendance: 0, budgetCommune: 597000, budgetSource: "CFU 2025 – recettes réelles de fonctionnement", statut: "membre" },
    { id: "c4", nom: "Montréal", insee: "89267", pop: 168, enfants: { 2025: 14, 2026: 13, 2027: 13, 2028: 13, 2029: 13 }, tendance: 0, budgetCommune: 247000, budgetSource: "CFU 2025 – recettes réelles de fonctionnement", statut: "membre" },
    { id: "c5", nom: "Talcy", insee: "89406", pop: 84, enfants: { 2025: 2, 2026: 2, 2027: 2, 2028: 2, 2029: 2 }, tendance: 0, budgetCommune: 91000, budgetSource: "CFU 2025 – recettes réelles de fonctionnement", statut: "membre" },
    { id: "c6", nom: "Thizy", insee: "89412", pop: 192, enfants: { 2025: 8, 2026: 7, 2027: 7, 2028: 7, 2029: 7 }, tendance: 0, budgetCommune: 155000, budgetSource: "CFU 2025 – recettes réelles de fonctionnement", statut: "membre" },
  ],

  /* ---------------- Communes hors membre ---------------- */
  // Communes d'origine d'enfants scolarisés au syndicat sans en être membres.
  // Leurs enfants pèsent sur les dépenses (repas, fournitures…) mais elles ne
  // cotisent pas selon la clé ; si « facturée », elles paient le tarif par enfant.
  // Angely et Coutarnoux facturées (4 enfants × 1 400 € en 2027) ; Guillon non refacturée (effectif à confirmer).
  horsMembres: [
    { id: "h1", nom: "Angely", enfants: { 2025: 2, 2026: 2, 2027: 2, 2028: 2, 2029: 2 }, tendance: 0, facturee: true },
    { id: "h2", nom: "Coutarnoux", enfants: { 2025: 2, 2026: 2, 2027: 2, 2028: 2, 2029: 2 }, tendance: 0, facturee: true },
    { id: "h3", nom: "Guillon", enfants: { 2025: 4, 2026: 1, 2027: 1, 2028: 1, 2029: 1 }, tendance: 0, facturee: false },
    { id: "h4", nom: "L'Isle-sur-Serein", enfants: { 2025: 0, 2026: 1, 2027: 1, 2028: 1, 2029: 1 }, tendance: 0, facturee: false },
  ],

  /* ---------------- Clé de répartition ---------------- */
  cle: { pop: 50, enf: 50 },

  /* ---------------- Paramètres ---------------- */
  hyp: {
    // Participation par enfant facturée aux communes hors membre (€/enfant/an).
    // 2027 : 1 400 € (4 enfants facturés = 5 600 €). 2026 : rien de prévu au BP
    // en dehors des remboursements déjà inscrits en 70878 (Coutarnoux…).
    tarifHors: { 2026: 0, 2027: 1400, 2028: 1400, 2029: 1400 },
    fdr: { 2025: 0, 2026: 8054.87, 2027: 8054.87, 2028: 8054.87, 2029: 8054.87 },
  },

  /* ---------------- Effectifs par classe ---------------- */
  // Effectifs de la rentrée « rentree », par commune et par niveau.
  // Ils servent aux cotisations de l'année suivante (rentrée 2026 → budget 2027),
  // puis chaque niveau monte d'un cran par an ; le dernier niveau quitte le syndicat
  // et les « entrees » arrivent dans le premier niveau.
  // Une commune dont la grille est vide garde ses effectifs saisis à la main.
  classes: {
    rentree: 2026,
    premier: "PS",
    dernier: "CM2",
    // Rentrée 2026 (relevé du 7 décembre 2026)
    effectifs: {
      c1: { PS: 1, MS: 2, GS: 1, CE1: 1, CE2: 1, CM2: 1 },
      c2: { PS: 1, MS: 1 },
      c3: { PS: 1, CE1: 1, CE2: 1 },
      c4: { MS: 2, GS: 2, CE1: 2, CE2: 3, CM1: 2, CM2: 2 },
      c5: { MS: 1, CP: 1 },
      c6: { PS: 1, MS: 1, GS: 1, CE1: 1, CE2: 2, CM1: 1 },
      h1: { CE1: 1, CM2: 1 },
      h2: { CE1: 1, CM1: 1 },
      h3: { CE2: 1 },
      h4: { CE2: 1 },
    },
    entrees: {},
  },

  /* ---------------- Places hors secteur ---------------- */
  // plafond : nombre maximum d'élèves, tous niveaux et toutes communes confondus.
  // attendus : nouveaux PS des communes membres par rentrée, commune non précisée
  // (estimations de décembre 2026, à confirmer). Ils servent seulement à compter les
  // places ouvertes ; les cotisations utilisent les entrées saisies par commune.
  accueil: { plafond: 40, attendus: { 2027: 3, 2028: 2, 2029: null } },

  /* ---------------- Postes ---------------- */
  // Sert à répartir les charges de personnel (012) entre services, au prorata
  // des heures hebdomadaires. HEURES À SAISIR : valeurs provisoires.
  postes: [
    // Organisation actuelle, d'après la répartition par poste 2026 du secrétariat (janvier à août,
    // annualisée × 12/8). Le personnel est réparti entre services au prorata du coût annuel de chaque
    // poste (à défaut, des heures). Coût = net + primes + charges patronales, indemnités journalières déduites.
    { id: "p1", lib: "ATSEM (Montréal)", cat: "SCO", heures: null, cout: 17215 },
    { id: "p5", lib: "Aide en classe (Thizy)", cat: "SCO", heures: 10.35, cout: 8910 },
    { id: "p6", lib: "Cantine et bus du midi (3 agents)", cat: "RES", heures: 17.7, cout: 15097 },
    // La Région finance 30 % de l'accompagnement
    { id: "p7", lib: "Accompagnement dans le bus scolaire (3 agents)", cat: "TRA", heures: 7.09, cout: 5542 },
    { id: "p4", lib: "Ménage des écoles (dont remplacement)", cat: "BAT", heures: null, cout: 8652 },
    { id: "p8", lib: "Secrétariat", cat: "ADM", heures: null, cout: 9455 },
  ],

  // Répartition réelle 2025 (fichier « répartition par poste » du secrétariat), qui sert
  // à ventiler le personnel 2025. Corrige deux doubles comptes du fichier d'origine.
  eleves2025: 39, // élèves accueillis en 2025 selon le secrétariat
  postes2025: [
    { lib: "ATSEM (Montréal)", cat: "SCO", cout: 18828 },
    { lib: "Aide en classe janv.–juil. (25 h)", cat: "SCO", cout: 8604 },
    { lib: "Aide en classe sept.–déc. (10,78 h)", cat: "SCO", cout: 3074 },
    { lib: "Cantine et bus du midi", cat: "RES", cout: 13443 },
    { lib: "Accompagnement dans le bus scolaire", cat: "TRA", cout: 5774 },
    { lib: "Conduite du bus scolaire matin et soir (janv.–août)", cat: "TRA", cout: 7784 },
    { lib: "Ménage des écoles (dont remplacement)", cat: "BAT", cout: 10607 },
    { lib: "Secrétariat", cat: "ADM", cout: 9092 },
  ],


};

// Pré-remplissage des années suivantes : même montant qu'en 2026 (0 pour les lignes ponctuelles).
(function () {
  const S = window.DEFAULT_STATE;
  for (const l of S.lignes) {
    if (l.montants) continue;
    l.montants = {};
    for (const y of S.meta.years) l.montants[y] = y === S.meta.baseYear || l.nature !== "ponctuel" ? l.montant : 0;
  }
})();
