# Roseau Gestion — fiche projet

Suite **Chantier**. Gestion d'affaires pour les chantiers, dans le style d'Everwin GX.
Dépôt : `didail84/gestion-affaires` (nom gardé : le logiciel cherche ses mises à jour à cette adresse).

## État au 4 décembre 2026

- Version : **1.4.0** (1.3.0 = version livrée par Didier, premier envoi).
- Ce que fait le logiciel : devis détaillés (déboursé sec, coefficients, marges), acomptes, situations de travaux, factures, avoirs, retenue de garantie, paiements et relances, achats, stock, personnel, matériel, sous-traitants, heures et pointage, planning, rentabilité prévu / engagé / réalisé, trésorerie prévisionnelle, rapports, étude de site, assistant IA Gemini. Données dans un fichier JSON, copie quotidienne sur le NAS.
- Technique : Electron ; code dans `app/js/` ; kit d'installation dans `kit/` ; `relais.json` pour Relais.

## Reste à faire

- Vrais devis de Didier à ajouter au banc d'essai (`tests/banc-essai.js`).
- Distances par la route (aujourd'hui à vol d'oiseau).

## Décisions

- 2026-12-04 : **Devis Global est regroupé dans Roseau Gestion** (choix de Didier). Repris : fournisseurs les plus proches du chantier (Achats › Fournisseurs proches), prix lissés pondérés et projetés avec la hausse prévue (Achats › Prix prévisionnels), comparaison des indices d'un devis, prix des lots importés (« didail-lot » et Excel). Le reste existait déjà dans Roseau Gestion (import des métrés, indices, rentabilité).
- Socle 2.0 en « mode intégré » : Roseau garde sa barre d'état, sa recherche Ctrl+K, ses utilisateurs, son journal et ses sauvegardes ; le socle ajoute la base commune (clients et chantiers partagés avec les autres logiciels), les liens entre logiciels, les rapports de plantage, les Réglages communs (Ctrl+,) et la feuille des raccourcis (Ctrl+/).

## Contrôle qualité

`npm test` : 68 cas du socle, 15 cas du moteur de calcul (devis recalculé à la main, remise répartie, prix lissé, distances, 300 devis au hasard) et démarrage réel de l'application dans une fenêtre cachée. Le banc a trouvé un défaut de la 1.3.0 : avec une remise, la somme des bases de TVA pouvait différer du total HT d'un centime ; corrigé en 1.4.0 (l'écart d'arrondi va sur la plus grosse base).

## Historique

- 2026-12-12 — **1.6.0** : socle 3.3.0 « Partager » (envoyer par WhatsApp ou mail avec PDF de l’écran, contacts communs, impression avec en-tête et mention ©, numérisation scanner / caméra / photo en PDF, documents et photos par dossier).

- 2026-12-05 — **1.5.0** : socle 3.0.0 « Le Carrefour » (réglages communs, registre et lancement des logiciels, Ctrl+Maj+K, rangement de la fenêtre, panneaux redimensionnables, dispositions, mode chantier, presse-papiers chantier, envois entre logiciels, Quoi de neuf, Prochainement, Mon idée, astuces, santé).

- 2026-12-04 — **1.4.0** : fonctions de Devis Global, socle 2.0, banc d'essai, installateurs fabriqués par GitHub (electron-builder), correction de l'arrondi des bases de TVA avec remise.

- 2026-12-04 : première mise en ligne du code sur GitHub.

## Propriété (2026-12-11)
- Mention « © DIDIER BELTRAN — Toute reproduction et modification du logiciel est interdite. » en bas de la fenêtre (barre d'état) et dans « À propos » — socle 3.2.0 pour les logiciels JavaScript, étiquette permanente de la barre d'état pour les logiciels Python. Licence : tous droits réservés (fichier `LICENSE`, `"license": "UNLICENSED"`), validé par Didier le 11/12/2026.
