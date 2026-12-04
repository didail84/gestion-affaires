/* Roseau Gestion — bibliothèque de départ et données d'exemple
   Les prix sont des exemples indicatifs à remplacer par vos tarifs réels. */
'use strict';
function bibliothequeDeBase(d) {
  const F = (id, nom, categorie, ville, tel, delai) => ({ id, nom, categorie, ville, tel, email: '', adresse: '', cp: '', delai, notes: '' });
  d.fournisseurs.push(
    F('f_pum', 'PUM Plastiques', 'Canalisations PVC', 'Avignon', '04 90 00 00 01', 2),
    F('f_carr', 'Carrière du Luberon', 'Granulats', 'Apt', '04 90 00 00 02', 1),
    F('f_geo', 'Géosynthétiques Sud', 'Géotextiles / membranes', 'Cavaillon', '04 90 00 00 03', 5),
    F('f_pep', 'Pépinière Aquatique du Calavon', 'Végétaux', 'Gargas', '04 90 00 00 04', 7),
    F('f_bois', 'Scierie des Monts de Vaucluse', 'Bois', 'Sault', '04 90 00 00 05', 10),
    F('f_loc', 'Loxam Apt', 'Location matériel', 'Apt', '04 90 00 00 06', 1),
    F('f_neg', 'Négoce Matériaux Pays d\'Apt', 'Matériaux divers', 'Apt', '04 90 00 00 07', 2)
  );
  const A = (id, ref, designation, unite, famille, prixAchat, fournisseurId, stocke = false, seuil = 0) => ({ id, ref, designation, unite, famille, prixAchat, fournisseurId, stocke, seuil, codeBarre: '', historique: [{ date: today(), prix: prixAchat }] });
  d.articles.push(
    A('a_g26', 'GR-2/6', 'Gravier roulé lavé 2/6', 't', 'Granulats', 32, 'f_carr'),
    A('a_g1020', 'GR-10/20', 'Gravier roulé lavé 10/20', 't', 'Granulats', 29, 'f_carr'),
    A('a_g2040', 'GR-20/40', 'Gravier drainant 20/40', 't', 'Granulats', 27, 'f_carr'),
    A('a_sable', 'SA-0/4', 'Sable lavé 0/4', 't', 'Granulats', 30, 'f_carr'),
    A('a_geo300', 'GT-300', 'Géotextile non tissé 300 g/m²', 'm²', 'Géosynthétiques', 1.35, 'f_geo', true, 200),
    A('a_epdm', 'EPDM-114', 'Géomembrane EPDM 1,14 mm', 'm²', 'Géosynthétiques', 7.9, 'f_geo', true, 100),
    A('a_pvc100', 'PUM-CR8-100', 'Tube PVC CR8 assainissement Ø100 (barre 4 m)', 'ml', 'Canalisations PVC', 4.6, 'f_pum', true, 40),
    A('a_pvc125', 'PUM-CR8-125', 'Tube PVC CR8 assainissement Ø125', 'ml', 'Canalisations PVC', 6.9, 'f_pum', true, 30),
    A('a_pvc160', 'PUM-CR8-160', 'Tube PVC CR8 assainissement Ø160', 'ml', 'Canalisations PVC', 10.4, 'f_pum', true, 24),
    A('a_drain100', 'PUM-DR-100', 'Drain PVC fendu Ø100', 'ml', 'Canalisations PVC', 3.2, 'f_pum', true, 50),
    A('a_coude100', 'PUM-CD-100', 'Coude PVC 45° Ø100', 'u', 'Raccords PVC', 3.1, 'f_pum', true, 20),
    A('a_te100', 'PUM-TE-100', 'Té PVC 87° Ø100', 'u', 'Raccords PVC', 4.4, 'f_pum', true, 10),
    A('a_regard', 'RG-400', 'Regard de visite PVC 400×400 avec couvercle', 'u', 'Regards', 68, 'f_pum', true, 4),
    A('a_chasse', 'CH-PEND', 'Chasse pendulaire alimentation filtre', 'u', 'Équipements phyto', 690, 'f_pum'),
    A('a_poste', 'PR-1P', 'Poste de relevage 1 pompe, cuve PEHD', 'u', 'Équipements phyto', 2150, 'f_pum'),
    A('a_roseau', 'VG-PHR', 'Phragmites australis godet 9 cm', 'u', 'Végétaux', 1.15, 'f_pep'),
    A('a_helo', 'VG-HELO', 'Hélophytes assortis godet 9 cm', 'u', 'Végétaux', 2.4, 'f_pep'),
    A('a_saule', 'VG-SAU', 'Boutures de saule 1 m', 'u', 'Végétaux', 0.85, 'f_pep'),
    A('a_platelage', 'BO-PLT', 'Lame de platelage mélèze 27×145', 'm²', 'Bois', 38, 'f_bois'),
    A('a_pieu', 'BO-PIEU', 'Pieu châtaignier Ø14-16 L 2 m', 'u', 'Bois', 11.5, 'f_bois', true, 20),
    A('a_lambourde', 'BO-LAM', 'Lambourde mélèze 45×70', 'ml', 'Bois', 4.2, 'f_bois'),
    A('a_visinox', 'QU-VIS', 'Vis inox A2 5×60 (boîte de 200)', 'u', 'Quincaillerie', 24, 'f_neg', true, 5),
    A('a_gabion', 'GB-1x1', 'Gabion grillagé 2×1×1 m', 'u', 'Gabions', 52, 'f_neg'),
    A('a_pierre', 'PI-GAB', 'Pierre de remplissage gabion 80/150', 't', 'Granulats', 38, 'f_carr'),
    A('a_enroch', 'EN-300', 'Enrochement calcaire 300/500 kg', 't', 'Granulats', 34, 'f_carr'),
    A('a_terre', 'TV-01', 'Terre végétale criblée', 'm³', 'Matériaux divers', 24, 'f_neg'),
    A('a_gazon', 'SE-GAZ', 'Semence gazon rustique (sac 10 kg)', 'kg', 'Végétaux', 6.5, 'f_pep')
  );
  d.materiel.push(
    { id: 'm_pelle8', nom: 'Pelle sur chenilles 8 t', type: 'Engin', immat: '', coutHoraire: 48, compteur: 3120, actif: true, entretiens: [], echeances: [{ libelle: 'VGP', date: addMonths(today(), 2) }] },
    { id: 'm_mini', nom: 'Mini-pelle 2,5 t', type: 'Engin', immat: '', coutHoraire: 28, compteur: 1840, actif: true, entretiens: [], echeances: [{ libelle: 'VGP', date: addDays(today(), 18) }] },
    { id: 'm_dumper', nom: 'Dumper 3 t', type: 'Engin', immat: '', coutHoraire: 18, compteur: 960, actif: true, entretiens: [], echeances: [] },
    { id: 'm_benne', nom: 'Camion benne 19 t', type: 'Véhicule', immat: 'AB-123-CD', coutHoraire: 52, compteur: 0, actif: true, entretiens: [], echeances: [{ libelle: 'Contrôle technique', date: addMonths(today(), 5) }] },
    { id: 'm_plaque', nom: 'Plaque vibrante', type: 'Petit matériel', immat: '', coutHoraire: 6, compteur: 0, actif: true, entretiens: [], echeances: [] }
  );
  const C = (type, refId, qte, extra = {}) => ({ id: uid(), type, refId, qte, ...extra });
  const O = (id, code, famille, designation, unite, composants, description = '') => ({ id, code, famille, designation, unite, composants, description, tva: 20 });
  d.ouvrages.push(
    O('o_inst', 'GEN-01', 'Généralités', 'Installation et repli de chantier', 'ft', [C('mo', '', 14), C('materiel', 'm_benne', 4), C('divers', '', 1, { libelle: 'Signalisation, clôture, base vie', pu: 320 })]),
    O('o_impl', 'GEN-02', 'Généralités', 'Piquetage, implantation et relevé topographique', 'ft', [C('mo', '', 7), C('divers', '', 1, { libelle: 'Matériel topo', pu: 60 })]),
    O('o_decap', 'TER-01', 'Terrassement', 'Décapage de terre végétale ép. 20 cm, mise en dépôt', 'm²', [C('mo', '', 0.012), C('materiel', 'm_pelle8', 0.012)]),
    O('o_fouille', 'TER-02', 'Terrassement', 'Fouille en pleine masse terrain ordinaire, réglage des fonds', 'm³', [C('mo', '', 0.07), C('materiel', 'm_pelle8', 0.07), C('materiel', 'm_dumper', 0.05)]),
    O('o_evac', 'TER-03', 'Terrassement', 'Évacuation des déblais excédentaires en décharge agréée', 'm³', [C('materiel', 'm_benne', 0.06), C('divers', '', 1, { libelle: 'Redevance décharge', pu: 9 })]),
    O('o_tranch', 'TER-04', 'Terrassement', 'Tranchée pour canalisation prof. 0,80 m, lit de pose et remblai', 'ml', [C('mo', '', 0.12), C('materiel', 'm_mini', 0.08), C('article', 'a_sable', 0.08)]),
    O('o_geo', 'PHY-01', 'Phyto-épuration', 'Géotextile de protection 300 g/m² posé', 'm²', [C('article', 'a_geo300', 1, { perte: 12 }), C('mo', '', 0.025)]),
    O('o_epdm', 'PHY-02', 'Phyto-épuration', 'Géomembrane EPDM 1,14 mm posée, soudée et ancrée', 'm²', [C('article', 'a_epdm', 1, { perte: 15 }), C('mo', '', 0.06), C('divers', '', 1, { libelle: 'Colle / bande de jonction', pu: 0.45 })]),
    O('o_g26', 'PHY-03', 'Phyto-épuration', 'Massif filtrant gravier 2/6 lavé, mis en œuvre', 'm³', [C('article', 'a_g26', 1.6), C('mo', '', 0.25), C('materiel', 'm_mini', 0.12)], 'Densité retenue 1,6 t/m³.'),
    O('o_g2040', 'PHY-04', 'Phyto-épuration', 'Couche drainante gravier 20/40, mise en œuvre', 'm³', [C('article', 'a_g2040', 1.55), C('mo', '', 0.2), C('materiel', 'm_mini', 0.1)]),
    O('o_drain', 'PHY-05', 'Phyto-épuration', 'Réseau de drainage PVC Ø100 fendu en fond de filtre', 'ml', [C('article', 'a_drain100', 1, { perte: 5 }), C('mo', '', 0.08)]),
    O('o_alim', 'PHY-06', 'Phyto-épuration', 'Réseau d\'alimentation PVC CR8 Ø100 et raccords', 'ml', [C('article', 'a_pvc100', 1, { perte: 5 }), C('article', 'a_coude100', 0.15), C('mo', '', 0.15)]),
    O('o_chasse', 'PHY-07', 'Phyto-épuration', 'Fourniture et pose d\'une chasse pendulaire', 'u', [C('article', 'a_chasse', 1), C('mo', '', 6)]),
    O('o_poste', 'PHY-08', 'Phyto-épuration', 'Poste de relevage 1 pompe, raccordé, mis en service', 'u', [C('article', 'a_poste', 1), C('mo', '', 10), C('materiel', 'm_mini', 3), C('st', '', 1, { libelle: 'Raccordement électrique (électricien)', pu: 450 })]),
    O('o_regard', 'PHY-09', 'Phyto-épuration', 'Regard de visite / répartition PVC 400×400', 'u', [C('article', 'a_regard', 1), C('mo', '', 1.5)]),
    O('o_roseaux', 'PHY-10', 'Phyto-épuration', 'Plantation de roseaux Phragmites (4 plants/m²)', 'm²', [C('article', 'a_roseau', 4, { perte: 5 }), C('mo', '', 0.07)]),
    O('o_bache', 'BAS-01', 'Bassins', 'Étanchéité de bassin : feutre 300 g + EPDM 1,14 mm', 'm²', [C('article', 'a_geo300', 1, { perte: 15 }), C('article', 'a_epdm', 1, { perte: 15 }), C('mo', '', 0.09)]),
    O('o_helo', 'BAS-02', 'Bassins', 'Plantation d\'hélophytes en berge (5 plants/m²)', 'm²', [C('article', 'a_helo', 5, { perte: 5 }), C('mo', '', 0.09)]),
    O('o_galets', 'BAS-03', 'Bassins', 'Protection de bâche par galets / gravier roulé', 'm²', [C('article', 'a_g1020', 0.15), C('mo', '', 0.06)]),
    O('o_plat', 'BOI-01', 'Bois', 'Platelage bois mélèze sur lambourdes et pieux', 'm²', [C('article', 'a_platelage', 1, { perte: 8 }), C('article', 'a_lambourde', 3.2), C('article', 'a_pieu', 1.2), C('article', 'a_visinox', 0.12), C('mo', '', 1.6)]),
    O('o_fascine', 'BOI-02', 'Génie végétal', 'Fascine de saules vivants sur pieux châtaignier', 'ml', [C('article', 'a_pieu', 1.5), C('article', 'a_saule', 12), C('mo', '', 0.9)]),
    O('o_tressage', 'BOI-03', 'Génie végétal', 'Tressage de saule en pied de berge h. 0,40 m', 'ml', [C('article', 'a_pieu', 2), C('article', 'a_saule', 25), C('mo', '', 1.2)]),
    O('o_gabion', 'AME-01', 'Aménagements', 'Mur en gabions 1×1 m, rempli de pierre 80/150', 'm³', [C('article', 'a_gabion', 0.5), C('article', 'a_pierre', 1.75), C('mo', '', 1.8), C('materiel', 'm_mini', 0.4)]),
    O('o_enroch', 'AME-02', 'Aménagements', 'Enrochement libre de berge 300/500 kg', 't', [C('article', 'a_enroch', 1), C('materiel', 'm_pelle8', 0.12), C('mo', '', 0.12)]),
    O('o_terre', 'AME-03', 'Aménagements', 'Apport et régalage de terre végétale ép. 20 cm', 'm²', [C('article', 'a_terre', 0.2), C('materiel', 'm_mini', 0.01), C('mo', '', 0.02)]),
    O('o_gazon', 'AME-04', 'Aménagements', 'Engazonnement rustique (préparation et semis)', 'm²', [C('article', 'a_gazon', 0.035), C('mo', '', 0.015)]),
    O('o_faucard', 'ENT-01', 'Entretien', 'Faucardage des roseaux et évacuation des végétaux', 'm²', [C('mo', '', 0.03), C('divers', '', 1, { libelle: 'Évacuation déchets verts', pu: 0.15 })]),
    O('o_visite', 'ENT-02', 'Entretien', 'Visite de contrôle de l\'ouvrage et compte rendu', 'u', [C('mo', '', 2.5), C('materiel', 'm_benne', 0)])
  );
  const L = (titre, lignes) => ({ titre, lignes: lignes.map(([ouvrageId, qte]) => ({ ouvrageId, qte })) });
  d.modeles.push(
    { id: 'md_phy', nom: 'Filtre planté de roseaux (type collectif)', typeChantier: 'Phyto-épuration', lots: [L('Installation de chantier', [['o_inst', 1], ['o_impl', 1]]), L('Terrassements', [['o_decap', 400], ['o_fouille', 300], ['o_evac', 120]]), L('Étanchéité', [['o_geo', 800], ['o_epdm', 400]]), L('Massifs filtrants et réseaux', [['o_g2040', 60], ['o_g26', 180], ['o_drain', 120], ['o_alim', 140], ['o_chasse', 1], ['o_regard', 3]]), L('Plantations', [['o_roseaux', 400]])] },
    { id: 'md_anc', nom: 'Filtre planté individuel (ANC)', typeChantier: 'Phyto-épuration', lots: [L('Installation', [['o_inst', 1]]), L('Terrassements', [['o_fouille', 25], ['o_evac', 10], ['o_tranch', 15]]), L('Filtre', [['o_geo', 60], ['o_epdm', 30], ['o_g2040', 4], ['o_g26', 12], ['o_drain', 12], ['o_alim', 20], ['o_regard', 2]]), L('Plantations', [['o_roseaux', 20]])] },
    { id: 'md_bas', nom: 'Bassin d\'agrément bâché', typeChantier: 'Bassin', lots: [L('Installation', [['o_inst', 1]]), L('Terrassement', [['o_fouille', 80], ['o_evac', 30]]), L('Étanchéité', [['o_bache', 160], ['o_galets', 60]]), L('Plantations', [['o_helo', 40]])] },
    { id: 'md_berge', nom: 'Restauration de berge en génie végétal', typeChantier: 'Aménagement', lots: [L('Installation', [['o_inst', 1], ['o_impl', 1]]), L('Protection de berge', [['o_tressage', 60], ['o_fascine', 40], ['o_enroch', 30]]), L('Revégétalisation', [['o_helo', 120], ['o_terre', 200], ['o_gazon', 200]])] },
    { id: 'md_pont', nom: 'Ponton / platelage bois', typeChantier: 'Bois', lots: [L('Installation', [['o_inst', 1]]), L('Structure et platelage', [['o_plat', 30]])] }
  );
}

function donneesExemple(d) {
  const t = today();
  d.salaries.push(
    { id: 's_jm', nom: 'Jean-Marc Roux', poste: 'Chef d\'équipe', tauxHoraire: 46, actif: true, habilitations: [{ nom: 'CACES R482 cat. C1', echeance: addMonths(t, 14) }, { nom: 'SST', echeance: addDays(t, 20) }], absences: [] },
    { id: 's_kev', nom: 'Kévin Morel', poste: 'Conducteur d\'engins', tauxHoraire: 40, actif: true, habilitations: [{ nom: 'CACES R482 cat. A et C1', echeance: addMonths(t, 30) }, { nom: 'AIPR opérateur', echeance: addDays(t, -10) }], absences: [{ du: addDays(t, 9), au: addDays(t, 13), motif: 'Congés' }] },
    { id: 's_lea', nom: 'Léa Garcia', poste: 'Ouvrière paysagiste', tauxHoraire: 36, actif: true, habilitations: [], absences: [] },
    { id: 's_tom', nom: 'Thomas Blanc', poste: 'Ouvrier VRD', tauxHoraire: 37, actif: true, habilitations: [{ nom: 'Habilitation électrique B0', echeance: addMonths(t, 8) }], absences: [] },
    { id: 's_sam', nom: 'Samir Haddad', poste: 'Charpentier bois', tauxHoraire: 41, actif: true, habilitations: [], absences: [] }
  );
  d.soustraitants.push(
    { id: 'st_elec', nom: 'Électricité Luberon Services', specialite: 'Électricité', contact: 'M. Faure', tel: '04 90 00 00 10', email: '', documents: [{ nom: 'Attestation de vigilance URSSAF', echeance: addDays(t, 12) }, { nom: 'Kbis', echeance: addMonths(t, 2) }, { nom: 'Attestation décennale', echeance: addMonths(t, 7) }] },
    { id: 'st_topo', nom: 'Géomètres Associés du Vaucluse', specialite: 'Topographie', contact: 'Mme Pons', tel: '04 90 00 00 11', email: '', documents: [{ nom: 'Attestation de vigilance URSSAF', echeance: addMonths(t, 4) }] }
  );
  const Cl = (id, type, nom, contact, adresse, cp, ville, tel, email, statut) => ({ id, type, nom, contact, adresse, cp, ville, tel, email, statut, siret: '', tvaIntra: '', notes: '', echanges: [] });
  d.clients.push(
    Cl('c_mairie', 'Collectivité', 'Commune de Saint-Saturnin-lès-Apt', 'Service technique — M. Arnaud', 'Place de la Mairie', '84490', 'Saint-Saturnin-lès-Apt', '04 90 00 01 00', 'technique@exemple.fr', 'Client'),
    Cl('c_camping', 'Entreprise', 'Camping Les Cigales', 'Mme Vidal', '1250 route de Gordes', '84220', 'Roussillon', '04 90 00 02 00', 'contact@exemple.fr', 'Client'),
    Cl('c_durand', 'Particulier', 'M. et Mme Durand', '', '12 chemin des Oliviers', '84400', 'Apt', '06 00 00 00 03', 'durand@exemple.fr', 'Prospect'),
    Cl('c_be', 'Bureau d\'études', 'Hydra Ingénierie', 'M. Lambert', '5 avenue de la Gare', '84000', 'Avignon', '04 90 00 04 00', 'contact@exemple.fr', 'Client'),
    Cl('c_synd', 'Collectivité', 'Syndicat de rivière du Calavon', 'Mme Roche', 'Maison de l\'eau', '84400', 'Apt', '04 90 00 05 00', 'riviere@exemple.fr', 'Prospect')
  );
  d.clients[0].echanges.push({ date: addDays(t, -40), type: 'Réunion', texte: 'Présentation de la solution filtre planté pour la station du hameau.' });
  const Af = (id, numero, nom, clientId, type, statut, ville, extra = {}) => ({ id, numero, nom, clientId, type, statut, ville, adresse: '', conducteur: 'Didier Beltran', retenue: false, autoliquidation: false, notes: '', documents: [], ao: {}, probabilite: 50, ...extra });
  d.affaires.push(
    Af('af_step', 'AFF-2026-001', 'Station de traitement du hameau des Gourdons', 'c_mairie', 'Phyto-épuration', 'En cours', 'Saint-Saturnin-lès-Apt', { retenue: true, dateDebut: addDays(t, -35), dateFin: addDays(t, 30), ao: { estAO: true, organisme: 'Commune de Saint-Saturnin-lès-Apt', dateLimite: addDays(t, -90), depose: true, resultat: 'Gagné', montantEstime: 120000 } }),
    Af('af_camp', 'AFF-2026-002', 'Bassin de baignade biologique', 'c_camping', 'Bassin', 'Signé', 'Roussillon', { dateDebut: addDays(t, 12), dateFin: addDays(t, 40) }),
    Af('af_dur', 'AFF-2026-003', 'Filtre planté individuel', 'c_durand', 'Phyto-épuration', 'Devis envoyé', 'Apt', { probabilite: 70 }),
    Af('af_berge', 'AFF-2026-004', 'Restauration des berges du Calavon — tranche 1', 'c_synd', 'Aménagement', 'Étude', 'Apt', { ao: { estAO: true, organisme: 'Syndicat de rivière du Calavon', dateLimite: addDays(t, 8), depose: false, montantEstime: 85000 }, probabilite: 40 }),
    Af('af_pont', 'AFF-2026-005', 'Ponton d\'observation — zone humide', 'c_be', 'Bois', 'Réceptionné', 'Gargas', { dateDebut: addDays(t, -120), dateFin: addDays(t, -60), dateReception: addMonths(t, -11), retenue: true, autoliquidation: true })
  );
  // Devis construits à partir des modèles
  const mk = (affaireId, modeleId, statut, date, mult = 1) => { const dv = devisDepuisModele(byId('modeles', modeleId), affaireId); dv.statut = statut; dv.date = date; dv.lots.forEach(lot => lot.lignes.forEach(l => { if (l.type === 'ouvrage' && l.unite !== 'ft' && l.unite !== 'u') l.qte = r2(num(l.qte) * mult); })); d.devis.push(dv); return dv; };
  const d1 = mk('af_step', 'md_phy', 'Accepté', addDays(t, -60), 2.2);
  const d2 = mk('af_camp', 'md_bas', 'Accepté', addDays(t, -20), 1.2);
  const d3 = mk('af_dur', 'md_anc', 'Envoyé', addDays(t, -18));
  mk('af_berge', 'md_berge', 'Brouillon', addDays(t, -3));
  const d5 = mk('af_pont', 'md_pont', 'Accepté', addDays(t, -150), 1.4);
  // Factures
  const nouvFact = (type, aff, dv, date, extra) => { const f = { id: uid(), type, affaireId: aff, devisId: dv.id, clientId: byId('affaires', aff).clientId, date, echeance: addDays(date, 30), statut: 'Brouillon', lignes: [], paiements: [], relances: [], retenue: byId('affaires', aff).retenue, tauxRetenue: 5, ...extra }; d.factures.push(f); return f; };
  const ac = nouvFact('acompte', 'af_step', d1, addDays(t, -55), { objet: 'Acompte 20 % à la commande', lignes: [{ id: uid(), type: 'ligne', designation: 'Acompte de 20 % sur marché ' + d1.numero, unite: 'ft', qte: 1, pu: r2(totauxDevis(d1).ht * 0.2), tva: 20 }] });
  const s1 = nouvFact('situation', 'af_step', d1, addDays(t, -25), { situationN: 1, avancements: {} });
  const s2 = nouvFact('situation', 'af_step', d1, addDays(t, -2), { situationN: 2, avancements: {} });
  d1.lots.forEach((lot, i) => lot.lignes.forEach(l => { if (l.type !== 'ouvrage') return; s1.avancements[l.id] = i <= 1 ? 100 : (i === 2 ? 40 : 0); s2.avancements[l.id] = i <= 2 ? 100 : (i === 3 ? 50 : 0); }));
  const fp = nouvFact('facture', 'af_pont', d5, addDays(t, -58), { objet: 'Facture de fin de travaux', lignes: lignesFactureDepuisDevis(d5) });
  const acCamp = nouvFact('acompte', 'af_camp', d2, addDays(t, -15), { objet: 'Acompte 30 %', lignes: [{ id: uid(), type: 'ligne', designation: 'Acompte de 30 % sur devis ' + d2.numero, unite: 'ft', qte: 1, pu: r2(totauxDevis(d2).ht * 0.3), tva: 20 }], echeance: addDays(t, -5) });
  [ac, s1, s2, fp, acCamp].forEach(f => emettreFacture(f, true));
  ac.paiements.push({ id: uid(), date: addDays(t, -40), montant: totauxFacture(ac).net, mode: 'Virement' });
  s1.paiements.push({ id: uid(), date: addDays(t, -6), montant: totauxFacture(s1).net, mode: 'Mandat administratif' });
  fp.paiements.push({ id: uid(), date: addDays(t, -20), montant: totauxFacture(fp).net, mode: 'Virement' });
  // Heures et matériel sur la station
  const sal = ['s_jm', 's_kev', 's_tom'];
  for (let j = 35; j >= 1; j--) { const dt = addDays(t, -j); const wd = new Date(dt + 'T12:00').getDay(); if (wd === 0 || wd === 6) continue; sal.forEach(s => d.heures.push({ id: uid(), date: dt, salarieId: s, affaireId: 'af_step', h: 7, source: 'Exemple' })); d.heures.push({ id: uid(), date: dt, materielId: j > 20 ? 'm_pelle8' : 'm_mini', affaireId: 'af_step', h: 6, source: 'Exemple' }); }
  // Achats
  const cde = { id: uid(), numero: 'CDE-2026-0001', fournisseurId: 'f_carr', affaireId: 'af_step', date: addDays(t, -30), statut: 'Livrée', lignes: [{ id: uid(), articleId: 'a_g26', designation: 'Gravier roulé lavé 2/6', unite: 't', qte: 290, pu: 32, recu: 290 }, { id: uid(), articleId: 'a_g2040', designation: 'Gravier drainant 20/40', unite: 't', qte: 95, pu: 27, recu: 95 }], livraisons: [{ date: addDays(t, -26), bl: 'BL-88412' }], notes: '' };
  const cde2 = { id: uid(), numero: 'CDE-2026-0002', fournisseurId: 'f_pep', affaireId: 'af_step', date: addDays(t, -5), statut: 'Envoyée', lignes: [{ id: uid(), articleId: 'a_roseau', designation: 'Phragmites australis godet 9 cm', unite: 'u', qte: 1700, pu: 1.15, recu: 0 }], livraisons: [], notes: 'Livraison souhaitée semaine prochaine' };
  d.commandes.push(cde, cde2); d.compteurs['Commande-' + t.slice(0, 4)] = 2;
  d.facturesFournisseurs.push(
    { id: uid(), fournisseurId: 'f_carr', numero: 'FC-2026-4471', date: addDays(t, -24), echeance: addDays(t, 6), affaireId: 'af_step', commandeId: cde.id, categorie: 'Matériaux', montantHT: 11845, tva: 20, payee: false },
    { id: uid(), fournisseurId: 'f_geo', numero: 'GS-10233', date: addDays(t, -32), echeance: addDays(t, -2), affaireId: 'af_step', categorie: 'Matériaux', montantHT: 4990, tva: 20, payee: false },
    { id: uid(), fournisseurId: 'f_loc', numero: 'LX-77810', date: addDays(t, -10), echeance: addDays(t, 20), affaireId: 'af_step', categorie: 'Location matériel', montantHT: 1260, tva: 20, payee: true },
    { id: uid(), fournisseurId: 'f_pum', numero: 'PUM-559001', date: addDays(t, -45), echeance: addDays(t, -15), affaireId: '', categorie: 'Matériaux', montantHT: 1980, tva: 20, payee: true, stock: true }
  );
  d.facturesFournisseurs.push({ id: uid(), fournisseurId: 'f_bois', numero: 'SMV-2026-118', date: addDays(t, -110), echeance: addDays(t, -80), affaireId: 'af_pont', categorie: 'Matériaux', montantHT: 2140, tva: 20, payee: true });
  for (let j = 120; j >= 66; j--) { const dt = addDays(t, -j); const wd = new Date(dt + 'T12:00').getDay(); if (wd === 0 || wd === 6 || j % 5) continue; ['s_sam', 's_lea'].forEach(s => d.heures.push({ id: uid(), date: dt, salarieId: s, affaireId: 'af_pont', h: 7.5, source: 'Exemple' })); }
  cde.statut = 'Facturée';
  // Stock
  const ent = (articleId, qte, date) => d.mouvements.push({ id: uid(), date, articleId, type: 'entree', qte, pu: byId('articles', articleId)?.prixAchat, motif: 'Réception PUM-559001' });
  ent('a_pvc100', 160, addDays(t, -45)); ent('a_drain100', 150, addDays(t, -45)); ent('a_coude100', 40, addDays(t, -45)); ent('a_regard', 6, addDays(t, -45)); ent('a_geo300', 300, addDays(t, -45)); ent('a_pieu', 30, addDays(t, -45)); ent('a_te100', 8, addDays(t, -45)); ent('a_epdm', 260, addDays(t, -45)); ent('a_pvc125', 72, addDays(t, -45)); ent('a_pvc160', 36, addDays(t, -45)); ent('a_visinox', 9, addDays(t, -45));
  d.mouvements.push({ id: uid(), date: addDays(t, -12), articleId: 'a_drain100', type: 'sortie', qte: 126, pu: 3.2, affaireId: 'af_step', motif: 'Drainage filtre 1' }, { id: uid(), date: addDays(t, -12), articleId: 'a_regard', type: 'sortie', qte: 3, pu: 68, affaireId: 'af_step', motif: 'Regards répartition' });
  // Contrats d'entretien
  const ct = { id: uid(), numero: 'CTR-2026-001', clientId: 'c_camping', affaireId: '', objet: 'Entretien du lagunage du camping', debut: addMonths(t, -6), fin: addMonths(t, 6), reconduction: true, revision: 2, statut: 'Actif', prestations: [{ id: uid(), libelle: 'Faucardage des roseaux', mois: [10], montantHT: 1850 }, { id: uid(), libelle: 'Visite de contrôle et compte rendu', mois: [3, 6, 9, 12], montantHT: 240 }], passages: [] };
  genererPassages(ct); d.contrats.push(ct);
  // Planning
  const T = (affaireId, libelle, deb, fin, salaries, materiel) => d.taches.push({ id: uid(), affaireId, libelle, debut: addDays(t, deb), fin: addDays(t, fin), salaries, materiel });
  T('af_step', 'Massifs filtrants étage 2', -3, 6, ['s_jm', 's_kev', 's_tom'], ['m_mini']);
  T('af_step', 'Plantations roseaux', 7, 11, ['s_lea', 's_jm'], []);
  T('af_camp', 'Terrassement du bassin', 12, 18, ['s_kev', 's_tom'], ['m_pelle8', 'm_dumper']);
  T('af_camp', 'Étanchéité et plantations', 19, 28, ['s_jm', 's_lea'], []);
  T('af_berge', 'Relevés topographiques (sous-traité)', 4, 5, [], []);
  T('af_step', 'Réglage chasse et mise en service', 5, 6, ['s_kev'], []);
  byId('affaires', 'af_dur').site = { photos: [], adresse: '12 chemin des Oliviers, Apt', lat: 43.8761, lon: 5.3964, terrain: { horizons: [{ de: 0, a: 0.3, nature: 'Terre végétale', obs: 'brune, racines' }, { de: 0.3, a: 1.1, nature: 'Limon', obs: 'ocre, sec' }, { de: 1.1, a: 1.6, nature: 'Calcaire altéré', obs: 'blocs, pelle difficile' }], eau: '', profFosse: 1.6, permeabilite: 22, methodePerm: 'Porchet, 3 essais' }, ajust: { acces: 'moyen' }, ajustOff: [],
    geo: { date: t, alt: 248.6, pente: 6.4, azimutPente: 190, denivele: 3.9, profil: [251.2, 250.9, 250.5, 250.1, 249.8, 249.5, 249.2, 248.9, 248.6, 248.4, 248.1, 247.8, 247.5, 247.3, 247.0, 246.8, 246.5, 246.2, 246.0, 245.7, 245.5], commune: 'Apt', geologie: 'Exemple : calcaires et marnes du Crétacé (à confirmer sur la carte BRGM)', argiles: 'Exposition moyenne (exemple)', sismique: 'Zone 3 — modérée (exemple)', risques: ['Feu de forêt', 'Mouvement de terrain'], soleil: soleilExemple(43.8761) },
    projet: { k: 'anc', v: { eh: 5, r1: 1.2, p1: 0.9, ali: 15, evac: 50 }, o: { poste: false, decap: true } } };
  d.compteurs['Affaire-' + t.slice(0, 4)] = 5; d.compteurs['Contrat-' + t.slice(0, 4)] = 1;
}

/* Création d'un devis à partir d'un modèle (lignes figées avec leur détail) */
function ligneDepuisOuvrage(o, qte) {
  return { id: uid(), type: 'ouvrage', ouvrageId: o.id, code: o.code, designation: o.designation, description: o.description || '', unite: o.unite, qte: qte ?? 1, tva: o.tva ?? DB.d.reglages.tvaDefaut, composants: clone(o.composants).map(c => ({ ...c, id: uid() })), prixManuel: false };
}
function nouveauDevis(affaireId) {
  const R = DB.d.reglages; const af = byId('affaires', affaireId);
  const existants = DB.d.devis.filter(x => x.affaireId === affaireId);
  const cl = byId('clients', af?.clientId); const prof = (R.profils || []).find(p => (p.types || []).includes(cl?.type));
  return { id: uid(), numero: prochainNumero('Devis'), affaireId, clientId: af?.clientId, indice: String.fromCharCode(65 + existants.length), date: today(), validite: R.validiteDevis, statut: 'Brouillon', objet: af?.nom || '', fc: prof ? prof.fc : R.fraisChantier, fg: prof ? prof.fg : R.fraisGeneraux, benef: prof ? prof.benef : R.benefice, profil: prof?.nom || '', remise: 0, acompte: R.acompteDefaut, conditions: DB.d.entreprise.conditionsPaiement, delai: '', notes: '', lots: [], relances: [], historique: [] };
}
function devisDepuisModele(m, affaireId) {
  const d = nouveauDevis(affaireId);
  d.lots = (m?.lots || []).map(lot => ({ id: uid(), titre: lot.titre, lignes: lot.lignes.map(l => { const o = byId('ouvrages', l.ouvrageId); return o ? ligneDepuisOuvrage(o, l.qte) : null; }).filter(Boolean) }));
  return d;
}
function lignesFactureDepuisDevis(d) {
  const td = totauxDevis(d); const n = numerosDevis(d); const L = [];
  d.lots.forEach(lot => { L.push({ id: uid(), type: 'texte', designation: n[lot.id] + ' — ' + lot.titre }); lot.lignes.forEach(l => { if (l.type === 'ouvrage') L.push({ id: uid(), type: 'ligne', no: n[l.id], designation: l.designation, unite: l.unite, qte: l.qte, pu: r2(td.lignes[l.id].pu * (td.brutHT ? td.ht / td.brutHT : 1)), tva: td.lignes[l.id].tva }); else if (l.type === 'texte') L.push({ id: uid(), type: 'texte', designation: l.designation }); }); });
  return L;
}
/* Émission : numéro définitif, montants figés, coordonnées client figées */
function emettreFacture(f, silencieux) {
  if (f.statut !== 'Brouillon') return;
  f.numero = prochainNumero(f.type === 'avoir' ? 'Avoir' : 'Facture', f.date);
  const t = totauxFacture(f); f.figee = clone(t);
  const c = byId('clients', f.clientId); f.clientFige = c ? { nom: c.nom, contact: c.contact, adresse: c.adresse, cp: c.cp, ville: c.ville, siret: c.siret, tvaIntra: c.tvaIntra } : null;
  f.statut = 'Émise'; f.emiseLe = new Date().toISOString();
  if (!silencieux) DB.commit('Émission facture', f.numero);
}
/* Contrats : passages générés selon les mois choisis */
function genererPassages(c) {
  const garder = (c.passages || []).filter(p => p.fait || p.factureId);
  const out = [...garder];
  if (!c.debut) { c.passages = out; return; }
  const fin = c.fin || addMonths(c.debut, 12);
  let cur = c.debut.slice(0, 7) + '-01';
  while (cur <= fin) {
    const mois = +cur.slice(5, 7);
    for (const p of c.prestations || []) if ((p.mois || []).map(Number).includes(mois)) {
      const date = cur.slice(0, 7) + '-15';
      if (date >= c.debut && date <= fin && !out.some(x => x.prestationId === p.id && x.date.slice(0, 7) === date.slice(0, 7))) out.push({ id: uid(), prestationId: p.id, prestation: p.libelle, date, montantHT: p.montantHT, fait: false, factureId: '' });
    }
    cur = addMonths(cur, 1);
  }
  c.passages = out.sort((a, b) => a.date.localeCompare(b.date));
}

function soleilExemple(lat) { return typeof soleil === 'function' ? soleil(lat) : null; }
