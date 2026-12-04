# Roseau Gestion — fiche projet

Suite **Chantier**. Gestion d'affaires pour les chantiers, dans le style d'Everwin GX.
Dépôt : `didail84/gestion-affaires` (le logiciel attend `didail84/roseau-gestion` : renommer le dépôt).

## État au 4 décembre 2026

- Version mise en ligne : **1.3.0**, telle que livrée par Didier (code du kit d'installation, sans modification).
- Ce que fait le logiciel : devis détaillés (déboursé sec, coefficients, marges), acomptes, situations de travaux, factures, avoirs, retenue de garantie, paiements et relances, achats, stock, personnel, matériel, sous-traitants, heures et pointage, planning, rentabilité prévu / engagé / réalisé, trésorerie prévisionnelle, rapports, étude de site, assistant IA Gemini. Données dans un fichier JSON, copie quotidienne sur le NAS.
- Technique : Electron ; code dans `app/js/` ; kit d'installation dans `kit/` ; `relais.json` pour Relais.

## Reste à faire

- Renommer le dépôt en `roseau-gestion` (Settings › General › Repository name) pour que les mises à jour et Relais le trouvent.
- Décider du rapprochement avec **Devis Global** (les deux font des devis et de la rentabilité) : reprendre dans Roseau Gestion ce que Devis Global a en plus (fournisseurs les plus proches du chantier, prix lissés avec hausse prévue, import de lots « didail-lot » et Excel, variantes comparées), ou garder Devis Global comme module de chiffrage qui alimente Roseau Gestion.
- Passer au socle 2.0 et au contrôle qualité (banc d'essai), workflows GitHub (installateurs automatiques).

## Historique

- 2026-12-04 : première mise en ligne du code sur GitHub.
