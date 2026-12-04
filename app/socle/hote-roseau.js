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
})();
