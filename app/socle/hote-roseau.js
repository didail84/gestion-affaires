/*
 * Roseau Gestion — branchement du socle 2.0 (mode intégré)
 * ------------------------------------------------------------------
 * Roseau Gestion a déjà sa barre d'état, sa recherche Ctrl+K, ses utilisateurs et son
 * verrouillage, son journal, ses sauvegardes (quotidiennes + NAS) et son assistant.
 * Le socle ajoute ce qui manquait, sans doublon :
 *  - base commune : clients et chantiers partagés avec les autres logiciels Chantier ;
 *  - liens entre logiciels (didail://…) et fichier de base commune sur le disque ;
 *  - rapports de plantage avec signalement GitHub pré-rempli ;
 *  - Réglages communs (Ctrl+,) : statistiques d'usage, plantages, affichage (taille du texte,
 *    contraste, lecture à voix haute) ; feuille des raccourcis (Ctrl+/).
 */
(function () {
  'use strict';
  var S = window.Socle;
  if (!S) return;
  S.init({logiciel: 'Roseau Gestion', version: APP.version, suite: 'chantier', cles: ['roseau-gestion'], depot: 'didail84/gestion-affaires',
    recharger: function () { location.reload(); }});
  /* Roseau garde ses propres raccourcis */
  S.raccourcis = S.raccourcis.filter(function (r) { return ['Ctrl+K', 'Ctrl+I', 'Ctrl+Z', 'Ctrl+Maj+Z', 'Ctrl+N', 'Ctrl+Maj+D', 'Ctrl+Maj+L', 'F1'].indexOf(r.combo) < 0; });
  S.raccourci('Ctrl+,', 'Réglages communs (socle)', function () { S.ui.reglages('affichage'); });
  S.raccourci('Ctrl+/', 'Voir les raccourcis clavier', function () { S.recherche.feuilleRaccourcis(); });

  /* Base commune : clients et affaires de Roseau visibles des autres logiciels */
  var dernier = '';
  function synchroniser() {
    if (typeof DB === 'undefined' || !DB.d) return;
    var empreinte = DB.d.clients.length + ':' + DB.d.affaires.length + ':' + (DB.d.meta.modifie || '');
    if (empreinte === dernier) return; dernier = empreinte;
    S.base.charger().then(function (b) {
      var connus = {client: {}, chantier: {}};
      b.client.forEach(function (x) { connus.client[S.u.norm(x.nom)] = x; });
      b.chantier.forEach(function (x) { connus.chantier[S.u.norm(x.nom)] = x; });
      var travail = Promise.resolve();
      DB.d.clients.forEach(function (c) {
        if (!c.nom || connus.client[S.u.norm(c.nom)]) return;
        travail = travail.then(function () { return S.base.enregistrer('client', {nom: c.nom, adresse: c.adresse, ville: [c.cp, c.ville].filter(Boolean).join(' '), tel: c.tel, email: c.email, source: 'Roseau Gestion', idRoseau: c.id}, true); });
      });
      DB.d.affaires.forEach(function (a) {
        if (!a.nom || connus.chantier[S.u.norm(a.nom)]) return;
        var pos = a.site && a.site.lat != null ? a.site : {};
        travail = travail.then(function () { return S.base.enregistrer('chantier', {nom: a.nom, numero: a.numero, adresse: [a.adresse, a.cp, a.ville].filter(Boolean).join(' '), lat: pos.lat, lon: pos.lon, client: nomDe('clients', a.clientId), source: 'Roseau Gestion', idRoseau: a.id}, true); });
      });
      return travail;
    }).catch(function (e) { S.plantages.noter(e, 'base commune'); });
  }
  setTimeout(synchroniser, 4000);
  setInterval(synchroniser, 60000);
  /* après chaque enregistrement de Roseau */
  if (typeof DB !== 'undefined' && DB.commit) {
    var commitOrig = DB.commit, minuteur = null;
    DB.commit = function () { var r = commitOrig.apply(DB, arguments); clearTimeout(minuteur); minuteur = setTimeout(synchroniser, 3000); return r; };
  }
  S.sur('ouvrir', function (o) {
    if (!o || typeof DB === 'undefined') return;
    S.base.liste(o.type === 'client' ? 'client' : 'chantier').then(function (l) {
      var x = l.find(function (y) { return y.id === o.id; });
      if (x && x.idRoseau) location.hash = o.type === 'client' ? '#/clients' : '#/affaires/' + x.idRoseau;
    });
  });

  /* ---------- Socle 3.0 : Le Carrefour — nouveautés, prochainement, liens avec les autres logiciels ---------- */
  var SC = window.Socle;
  SC.conf.nouveautes = [{version: '1.6.0', date: '2026-12-12', lignes: [
    "Envoyer (📤 en bas de la fenêtre, Ctrl+Maj+E) : par WhatsApp ou par mail, avec le PDF de l’écran affiché ; carnet de contacts commun à tous les logiciels.",
    "Imprimer (🖨, Ctrl+P) : avec l’en-tête de la société, la date, les numéros de page et la mention © DIDIER BELTRAN en pied de page.",
    "Documents et photos (📎, Ctrl+Maj+J) : pièces jointes rangées par dossier ; Numériser avec le scanner de l’ordinateur, la caméra ou une photo — recadrée, contrastée, plusieurs pages réunies en un seul PDF."
  ]}, {version: '1.5.0', date: '2026-12-05', lignes: [
    'Mention de propriété en bas de la fenêtre : © DIDIER BELTRAN — Toute reproduction et modification du logiciel est interdite.',
    {texte: 'Le Carrefour (Ctrl+Maj+K) : tous vos logiciels en tuiles, « Reprendre » là où vous en étiez, chercher dans tous les logiciels, santé de l’ensemble, copie de toutes les sauvegardes sur clé USB ou NAS.', aller: function () { window.Socle.carrefour.ouvrir(); }},
    {texte: 'Réglages communs : thème, taille du texte, densité, langue, niveau d’affichage, clé de l’assistant IA, code de verrouillage, profils et en-tête société (PDF, devis) — changés une fois, appliqués dans tous les logiciels.', aller: function () { window.Socle.ui.reglages('communs'); }},
    {texte: 'Fenêtre : Ctrl+Alt+← → ↑ ↓ rangent la fenêtre sur une moitié de l’écran (Ctrl+Alt+Entrée : grande), bords des panneaux à tirer à la souris, dispositions mémorisées, mode chantier à gros boutons (Ctrl+Alt+M).', aller: function () { window.Socle.fenetre.ouvrirDispositions(); }},
    'Passer d’un logiciel à l’autre : Ctrl+Maj+1 à 9 pour vos favoris, « Côte à côte » pour en ouvrir un à droite de celui-ci, fiche chantier commune, presse-papiers chantier.',
    'Niveau d’affichage des calculs : Simple (la réponse en clair), Détail ou Expert (Réglages communs › Affichage).',
    {texte: 'Prochainement : votez pour les nouveautés qui vous serviraient et notez vos idées (Ctrl+K › « Mon idée »).', aller: function () { window.Socle.carrefour.ouvrirProchainement(); }},
    'Envois reçus des autres logiciels : un chiffrage envoyé par Gabion Calepin Pro, Plan Chantier, Bassin Métré Pro ou PhytoQuant ouvre directement « Importer des métrés » pour créer le devis.'
  ]}].concat(SC.conf.nouveautes || []);
  SC.conf.prochainement = [
    {id: "everwin", titre: "Export vers Everwin", texte: "Envoyer devis, affaires et factures vers Everwin GX."},
    {id: "relances", titre: "Relances automatiques", texte: "Rappel par mail des devis sans réponse après 15 jours."},
    {id: "planning", titre: "Planning des équipes", texte: "Planning relié au Pointage chantier (heures prévues / réelles)."},
    {id: "renta", titre: "Rentabilité par chantier", texte: "Tableau de bord marge prévue / réelle, mise à jour chaque semaine."}
  ];

  /* ---------- Envois reçus d'un autre logiciel ---------- */
  SC.carrefour.recevoir(function (c) {
    if (!c || c.format !== 'didail-lot' || typeof importerMetres !== 'function') return false;
    location.hash = '#/devis'; SC.ui.fermerPanneau();
    setTimeout(function () { importerMetres(null, JSON.stringify(c), (c.source || c.de || 'Envoi') + (c.titre ? ' — ' + c.titre : '')); }, 500);
    return true;
  });
  SC.carrefour.surColler('lignes', function (el) { importerMetres(null, JSON.stringify({format: 'didail-lot', source: el.de, lots: [{titre: el.titre, lignes: el.lignes}]}), el.de); }, 'Créer un devis avec');
  if (typeof DB !== 'undefined' && DB.add) {
    var addOrig = DB.add;
    DB.add = function (coll, rec) {
      var r = addOrig.apply(DB, arguments);
      try { if (coll === 'devis' || coll === 'affaires') { var a = coll === 'affaires' ? rec : (typeof byId === 'function' ? byId('affaires', rec.affaireId) : null); SC.carrefour.noter({type: coll, titre: (coll === 'devis' ? 'Devis ' + (rec.numero || '') : 'Affaire ' + (rec.nom || '')).trim(), chantier: a && a.nom}); } } catch (e) { /* rien */ }
      return r;
    };
  }
})();
