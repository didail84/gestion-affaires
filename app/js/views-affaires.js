/* Roseau Gestion — affaires, clients, appels d'offres, contrats d'entretien */
'use strict';
const STATUTS_AFF = ['Prospection', 'Étude', 'Devis envoyé', 'Signé', 'En cours', 'Réceptionné', 'Clôturé', 'Perdu'];
const TYPES_AFF = ['Phyto-épuration', 'Bassin', 'Aménagement', 'Génie végétal', 'Bois', 'Entretien', 'Autre'];
const TYPES_CLI = ['Particulier', 'Entreprise', 'Collectivité', 'Bureau d\'études', 'Promoteur', 'Association'];
const optsClients = () => DB.d.clients.slice().sort((a, b) => a.nom.localeCompare(b.nom)).map(c => [c.id, c.nom]);
const optsAffaires = (filtre = () => true) => DB.d.affaires.filter(filtre).slice().sort((a, b) => (b.numero || '').localeCompare(a.numero || '')).map(a => [a.id, a.numero + ' — ' + a.nom]);
const CHAMPS_AFF = [
  { k: 'nom', l: 'Nom de l\'affaire', req: 1, w: 8 }, { k: 'type', l: 'Type de chantier', t: 'select', opts: TYPES_AFF, w: 4 },
  { k: 'clientId', l: 'Client', t: 'select', opts: optsClients, req: 1, w: 6 }, { k: 'statut', l: 'Statut', t: 'select', opts: STATUTS_AFF, vide: false, w: 3 }, { k: 'probabilite', l: 'Probabilité de signature (%)', t: 'number', w: 3 },
  { k: 'adresse', l: 'Adresse du chantier', w: 6 }, { k: 'ville', l: 'Commune', w: 3 }, { k: 'conducteur', l: 'Responsable', w: 3 },
  { k: 'dateDebut', l: 'Début prévu', t: 'date', w: 3 }, { k: 'dateFin', l: 'Fin prévue', t: 'date', w: 3 }, { k: 'dateReception', l: 'Date de réception', t: 'date', w: 3 }, { k: 'avancementManuel', l: 'Avancement forcé (%)', t: 'number', w: 3, hint: 'Laisser vide : calcul par les situations' },
  { k: 'retenue', l: 'Retenue de garantie 5 % sur les factures', t: 'check', w: 6 }, { k: 'autoliquidation', l: 'Sous-traitance : autoliquidation de la TVA', t: 'check', w: 6 },
  { k: 'ao.estAO', l: 'Marché sur appel d\'offres', t: 'check', w: 4 }, { k: 'ao.organisme', l: 'Acheteur', w: 4 }, { k: 'ao.dateLimite', l: 'Date limite de remise', t: 'date', w: 4 },
  { k: 'ao.montantEstime', l: 'Montant estimé (€ HT)', t: 'number', w: 4 }, { k: 'ao.depose', l: 'Offre déposée', t: 'check', w: 4 }, { k: 'ao.resultat', l: 'Résultat', t: 'select', opts: ['En attente', 'Gagné', 'Perdu', 'Sans suite'], w: 4 },
  { k: 'revision.actif', l: 'Révision de prix sur les situations', t: 'check', w: 3 }, { k: 'revision.index', l: 'Index', t: 'select', opts: () => Object.keys(DB.d.reglages.index || {}), w: 3 }, { k: 'revision.moisBase', l: 'Mois de base (mois zéro)', t: 'month', w: 3 }, { k: 'revision.fixe', l: 'Partie fixe (a)', t: 'number', w: 3, hint: '0,125 en général' },
  { k: 'notes', l: 'Notes', t: 'textarea', w: 12 }
];
function nouvelleAffaire(clientId) {
  const r = { statut: 'Prospection', type: 'Phyto-épuration', clientId: clientId || '', conducteur: DB.user?.nom || 'Didier Beltran', probabilite: 50, retenue: false, ao: {}, documents: [] };
  modal({ titre: 'Nouvelle affaire', taille: 'wide', corps: formHTML(CHAMPS_AFF, r) + '<p class="small mut mt">Client absent de la liste ? <a href="#" id="nvCli">Créer un client</a></p>', onOpen: (el, close) => { el.querySelector('#nvCli').onclick = e => { e.preventDefault(); close(); editerClient(null, c => nouvelleAffaire(c.id)); }; },
    boutons: [{ t: 'Annuler' }, { t: 'Créer l\'affaire', cls: 'pri', f: el => { if (!verifier(el, CHAMPS_AFF)) return false; lireForm(el, CHAMPS_AFF, r); r.numero = prochainNumero('Affaire'); DB.add('affaires', r, 'affaire'); location.hash = '#/affaires/' + r.id; } }] });
}
function nouveauDevisRapide() {
  const f = [{ k: 'affaireId', l: 'Affaire', t: 'select', opts: () => optsAffaires(a => !['Clôturé', 'Perdu'].includes(a.statut)), w: 12, req: 1 }, { k: 'modele', l: 'Partir d\'un modèle', t: 'select', opts: () => DB.d.modeles.map(m => [m.id, m.nom]), w: 12 }];
  modal({ titre: 'Nouveau devis', corps: formHTML(f, {}) + '<p class="small mut mt">Pas encore d\'affaire ? <a href="#" onclick="event.preventDefault();document.querySelector(\'.modal-bg\').remove();nouvelleAffaire()">Créer d\'abord l\'affaire</a></p>', boutons: [{ t: 'Annuler' }, { t: 'Créer', cls: 'pri', f: el => { if (!verifier(el, f)) return false; const r = lireForm(el, f); creerDevis(r.affaireId, r.modele); } }] });
}
function creerDevis(affaireId, modeleId) {
  const m = byId('modeles', modeleId); const d = m ? devisDepuisModele(m, affaireId) : nouveauDevis(affaireId);
  if (!m) d.lots.push({ id: uid(), titre: 'Lot 1', lignes: [] });
  DB.add('devis', d, 'devis'); const a = byId('affaires', affaireId); if (a && ['Prospection'].includes(a.statut)) { a.statut = 'Étude'; }
  location.hash = '#/devis/' + d.id;
}

/* ---------- Liste des affaires ---------- */
V.affaires = p => {
  if (p[0]) return ficheAffaire(byId('affaires', p[0]), p[1]);
  const st = V.affaires.f || (V.affaires.f = { q: '', statut: 'actives', type: '' });
  const rows = DB.d.affaires.filter(a => {
    if (st.statut === 'actives' && ['Clôturé', 'Perdu'].includes(a.statut)) return false;
    if (st.statut && st.statut !== 'actives' && st.statut !== 'toutes' && a.statut !== st.statut) return false;
    if (st.type && a.type !== st.type) return false;
    return !st.q || norm([a.nom, a.numero, a.ville, nomDe('clients', a.clientId)].join(' ')).includes(norm(st.q));
  }).map(a => ({ a, b: bilanAffaire(a) }));
  App.apres(() => { $('#fq').oninput = debounce(e => { st.q = e.target.value; App.render(); setTimeout(() => { const i = $('#fq'); i.focus(); i.setSelectionRange(99, 99); }); }, 250); $('#fs').onchange = e => { st.statut = e.target.value; App.render(); }; $('#ft').onchange = e => { st.type = e.target.value; App.render(); }; $('#expAff').onclick = () => exportExcel('Affaires-' + today(), [{ nom: 'Affaires', entetes: ['Numéro', 'Affaire', 'Client', 'Type', 'Statut', 'Marché HT', 'Prévu', 'Réalisé', 'Engagé', 'Avancement %', 'Marge projetée', 'Taux %', 'Facturé HT', 'Encaissé'], lignes: rows.map(({ a, b }) => [a.numero, a.nom, nomDe('clients', a.clientId), a.type, a.statut, b.vendu, b.prevu.total, b.reel.total, b.engage, b.avancement, b.margeProjetee, b.tauxProjete, b.facture, b.encaisse]) }]); });
  return { titre: 'Affaires', html: `<div class="head"><div><h1>Affaires</h1><div class="sub">${rows.length} affaire(s) — pipeline pondéré : ${fmtE0(sum(DB.d.affaires.filter(a => ['Prospection', 'Étude', 'Devis envoyé'].includes(a.statut)), a => { const d = DB.d.devis.filter(x => x.affaireId === a.id && x.statut !== 'Remplacé').at(-1); return (d ? totauxDevis(d).ht : num(a.ao?.montantEstime)) * num(a.probabilite) / 100; }))}</div></div><div class="actions"><button class="btn" id="expAff">Exporter Excel</button>${lectureSeule() ? '' : '<button class="btn pri" onclick="nouvelleAffaire()">+ Nouvelle affaire</button>'}</div></div>
<div class="toolbar"><input type="search" id="fq" placeholder="Filtrer…" value="${esc(st.q)}"><select id="fs"><option value="actives" ${st.statut === 'actives' ? 'selected' : ''}>Affaires actives</option><option value="toutes" ${st.statut === 'toutes' ? 'selected' : ''}>Toutes</option>${STATUTS_AFF.map(s => `<option ${st.statut === s ? 'selected' : ''}>${s}</option>`).join('')}</select><select id="ft"><option value="">Tous types</option>${TYPES_AFF.map(s => `<option ${st.type === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
${tableau({ id: 'tbAff', rows, onRow: x => Panneau.ouvrir('affaire', x.a.id), onDbl: x => location.hash = '#/affaires/' + x.a.id, cols: [
    { l: 'N°', v: x => x.a.numero, h: x => `<span class="mono">${esc(x.a.numero)}</span>` },
    { l: 'Affaire', v: x => x.a.nom, h: x => `<b>${esc(x.a.nom)}</b>${x.a.ao?.estAO ? ' ' + pill('AO', 'info') : ''}<div class="mut small">${esc(nomDe('clients', x.a.clientId))} · ${esc(x.a.ville || '')}</div>` },
    { l: 'Type', v: x => x.a.type }, { l: 'Statut', v: x => STATUTS_AFF.indexOf(x.a.statut), h: x => pillStatutAffaire(x.a.statut) },
    { l: 'Montant HT', num: 1, v: x => x.b.vendu || (x.b.td?.ht || 0), h: x => x.b.vendu ? fmtE0(x.b.vendu) : x.b.td ? `<span class="mut">${fmtE0(x.b.td.ht)}</span>` : '—' },
    { l: 'Avanc.', num: 1, v: x => x.b.avancement, h: x => x.b.vendu ? fmtP(x.b.avancement, 0) : '' },
    { l: 'Marge', num: 1, v: x => x.b.vendu ? x.b.tauxProjete : x.b.td?.tauxMarge || 0, h: x => x.b.vendu ? `<span class="${x.b.tauxProjete < num(DB.d.reglages.seuilMarge) ? 'bad-t' : 'ok-t'}">${fmtP(x.b.tauxProjete)}</span>` : x.b.td ? `<span class="mut">${fmtP(x.b.td.tauxMarge)}</span>` : '' },
    { l: 'Facturé', num: 1, v: x => x.b.facture, h: x => x.b.facture ? fmtE0(x.b.facture) : '' }
  ] })}` };
};

function ficheAffaire(a, onglet = 'synthese') {
  if (!a) return { titre: 'Introuvable', html: '<div class="empty">Affaire introuvable.</div>' };
  const b = bilanAffaire(a); const c = byId('clients', a.clientId); const L = lectureSeule();
  const devis = DB.d.devis.filter(d => d.affaireId === a.id).sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  const facts = DB.d.factures.filter(f => f.affaireId === a.id).sort((x, y) => (x.date || '').localeCompare(y.date || ''));
  const tabs = [['synthese', 'Synthèse'], ['devis', 'Devis (' + devis.length + ')'], ['facturation', 'Facturation (' + facts.length + ')'], ['couts', 'Coûts et achats'], ['heures', 'Heures'], ['journal', 'Journal de chantier' + ((DB.d.journalChantier || []).filter(j => j.affaireId === a.id).length ? ' (' + DB.d.journalChantier.filter(j => j.affaireId === a.id).length + ')' : '')], ['site', 'Étude de site' + (a.site?.photos?.length ? ' (' + a.site.photos.length + ')' : '')], ['documents', 'Documents'], ['garantie', 'Réception et garantie']];
  let corps = '';
  if (onglet === 'synthese') {
    const lg = k => `<tr><td>${CATS[k]}</td><td class="num">${fmtE(b.prevu[k])}</td><td class="num">${fmtE(b.reel[k])}</td><td class="num ${b.reel[k] > b.prevu[k] && b.prevu[k] ? 'bad-t' : ''}">${b.prevu[k] ? fmtP(b.reel[k] / b.prevu[k] * 100, 0) : '—'}</td></tr>`;
    corps = `<div class="grid g4">${kpi('Marché HT', fmtE0(b.vendu), b.devis ? 'Devis ' + b.devis.numero + ' ' + b.devis.statut.toLowerCase() : 'Aucun devis')}${kpi('Avancement', fmtP(b.avancement, 0), bar(b.avancement))}${kpi('Marge prévue', fmtE0(b.margePrevue), fmtP(b.tauxPrevu))}${kpi('Marge projetée', fmtE0(b.margeProjetee), fmtP(b.tauxProjete) + ' — coût final estimé ' + fmtE0(b.coutFinal), b.tauxProjete < num(DB.d.reglages.seuilMarge) ? 'bad-t' : 'ok-t')}</div>
<div class="grid g2 mt"><div class="card"><h2>Prévu / réalisé</h2><table class="t"><thead><tr><th>Poste</th><th class="num">Prévu</th><th class="num">Réalisé</th><th class="num">Consommé</th></tr></thead><tbody>${Object.keys(CATS).map(lg).join('')}</tbody><tfoot><tr><td>Total</td><td class="num">${fmtE(b.prevu.total)}</td><td class="num">${fmtE(b.reel.total)}</td><td class="num">${fmtP(b.prevu.total ? b.reel.total / b.prevu.total * 100 : 0, 0)}</td></tr></tfoot></table>
<div class="split mt small"><span>Heures : ${fmtN(b.reel.heures)} h réalisées / ${fmtN(b.prevu.heures)} h prévues</span><span class="right">Engagé non facturé : <b>${fmtE(b.engage)}</b></span></div>
<div class="mt">${graphBarres(Object.values(CATS), [{ n: 'Prévu', v: Object.keys(CATS).map(k => b.prevu[k]), c: COUL.c }, { n: 'Réalisé', v: Object.keys(CATS).map(k => b.reel[k]), c: COUL.a }, { n: 'Engagé', v: Object.keys(CATS).map(k => k === 'mat' ? b.engage : 0), c: COUL.b }], { h: 180 })}</div></div>
<div class="card"><h2>Informations</h2><dl class="dl"><dt>Client</dt><dd><a href="#/clients/${c?.id}">${esc(c?.nom || '—')}</a>${c?.contact ? '<br><span class="mut">' + esc(c.contact) + '</span>' : ''}</dd><dt>Type</dt><dd>${esc(a.type)}</dd><dt>Chantier</dt><dd>${esc([a.adresse, a.ville].filter(Boolean).join(', ') || '—')}</dd><dt>Dates prévues</dt><dd>${fmtD(a.dateDebut) || '—'} → ${fmtD(a.dateFin) || '—'}</dd><dt>Responsable</dt><dd>${esc(a.conducteur || '—')}</dd><dt>Facturation</dt><dd>${a.retenue ? 'Retenue de garantie 5 %' : 'Sans retenue'}${a.autoliquidation ? ' · Autoliquidation TVA' : ''}</dd>
${a.ao?.estAO ? `<dt>Appel d'offres</dt><dd>${esc(a.ao.organisme || '')} — remise le ${fmtD(a.ao.dateLimite)} ${a.ao.depose ? pill('Déposée', 'ok') : pill('À déposer', 'warn')} ${a.ao.resultat ? pill(a.ao.resultat, a.ao.resultat === 'Gagné' ? 'ok' : a.ao.resultat === 'Perdu' ? 'bad' : '') : ''}</dd>` : ''}
<dt>Facturé HT</dt><dd>${fmtE(b.facture)} (acomptes ${fmtE(b.acomptes)})</dd><dt>Encaissé TTC</dt><dd>${fmtE(b.encaisse)}</dd><dt>Reste à facturer</dt><dd><b>${fmtE(b.resteAFacturer)}</b></dd></dl>${a.notes ? `<div class="note mt" style="white-space:pre-wrap">${esc(a.notes)}</div>` : ''}</div></div>`;
  }
  if (onglet === 'devis') {
    corps = `<div class="actions mb">${L ? '' : `<button class="btn pri" onclick="nouveauDevisAffaire('${a.id}')">+ Nouveau devis</button>`}</div>${tableau({ id: 'tbAfDv', rows: devis, onRow: d => location.hash = '#/devis/' + d.id, cols: [{ l: 'N°', v: d => d.numero, h: d => `<span class="mono">${esc(d.numero)}</span> <span class="mut">ind. ${esc(d.indice || '')}</span>` }, { l: 'Date', v: d => d.date, h: d => fmtD(d.date) }, { l: 'Objet', v: d => d.objet }, { l: 'Statut', v: d => d.statut, h: d => pillStatutDevis(d.statut) }, { l: 'HT', num: 1, v: d => totauxDevis(d).ht, h: d => fmtE(totauxDevis(d).ht) }, { l: 'Marge', num: 1, v: d => totauxDevis(d).tauxMarge, h: d => fmtP(totauxDevis(d).tauxMarge) }] })}`;
  }
  if (onglet === 'facturation') {
    const dv = devisAccepte(a.id);
    corps = `<div class="actions mb">${L || !peut('factures') ? '' : `<button class="btn" onclick="nouvelleFacture('acompte','${a.id}')">+ Acompte</button><button class="btn pri" onclick="nouvelleFacture('situation','${a.id}')" ${dv ? '' : 'disabled title="Il faut un devis accepté"'}>+ Situation de travaux</button><button class="btn" onclick="nouvelleFacture('facture','${a.id}')">+ Facture</button><button class="btn" onclick="nouvelleFacture('avoir','${a.id}')">+ Avoir</button>`}</div>
<div class="grid g4 mb">${kpi('Marché HT', fmtE0(b.vendu))}${kpi('Facturé HT', fmtE0(b.facture), fmtP(b.vendu ? b.facture / b.vendu * 100 : 0, 0) + ' du marché')}${kpi('Encaissé TTC', fmtE0(b.encaisse))}${kpi('Retenues de garantie', fmtE0(sum(facturesAffaire(a.id), f => totauxFacture(f).retenue)), a.rgLiberee ? 'libérées' : 'à libérer après réception')}</div>
${tableauFactures(facts, 'tbAfFac')}`;
  }
  if (onglet === 'couts') {
    const ff = DB.d.facturesFournisseurs.filter(f => f.affaireId === a.id); const cd = DB.d.commandes.filter(x => x.affaireId === a.id); const mv = DB.d.mouvements.filter(m => m.affaireId === a.id);
    corps = `<div class="actions mb">${L ? '' : `<button class="btn" onclick="editerCommande(null,'${a.id}')">+ Commande fournisseur</button><button class="btn" onclick="editerFF(null,'${a.id}')">+ Facture fournisseur</button><button class="btn" onclick="sortieStock('${a.id}')">+ Sortie de stock</button>`}</div>
<h2>Commandes</h2>${tableau({ id: 'tbAfCd', rows: cd, onRow: x => editerCommande(x), cols: [{ l: 'N°', v: x => x.numero }, { l: 'Date', v: x => x.date, h: x => fmtD(x.date) }, { l: 'Fournisseur', v: x => nomDe('fournisseurs', x.fournisseurId) }, { l: 'Statut', v: x => x.statut, h: x => pill(x.statut) }, { l: 'HT', num: 1, v: x => sum(x.lignes, l => num(l.qte) * num(l.pu)), h: x => fmtE(sum(x.lignes, l => num(l.qte) * num(l.pu))) }], vide: 'Aucune commande' })}
<h2 class="mt">Factures fournisseurs</h2>${tableau({ id: 'tbAfFF', rows: ff, onRow: x => editerFF(x), cols: [{ l: 'N°', v: x => x.numero }, { l: 'Date', v: x => x.date, h: x => fmtD(x.date) }, { l: 'Fournisseur', v: x => nomDe('fournisseurs', x.fournisseurId) }, { l: 'Catégorie', v: x => x.categorie }, { l: 'HT', num: 1, v: x => num(x.montantHT), h: x => fmtE(x.montantHT) }, { l: 'Payée', v: x => x.payee ? 1 : 0, h: x => x.payee ? pill('Payée', 'ok') : pill('À payer', 'warn') }], vide: 'Aucune facture fournisseur', pied: ['', '', '', 'Total', { h: fmtE(sum(ff, x => x.montantHT)), num: 1 }, ''] })}
<h2 class="mt">Sorties de stock</h2>${tableau({ id: 'tbAfMv', rows: mv, cols: [{ l: 'Date', v: x => x.date, h: x => fmtD(x.date) }, { l: 'Article', v: x => nomDe('articles', x.articleId, 'designation') }, { l: 'Quantité', num: 1, v: x => num(x.qte), h: x => fmtN(x.qte) }, { l: 'Valeur', num: 1, v: x => num(x.qte) * num(x.pu), h: x => fmtE(num(x.qte) * num(x.pu)) }, { l: 'Motif', v: x => x.motif }], vide: 'Aucune sortie' })}`;
  }
  if (onglet === 'heures') {
    const H = DB.d.heures.filter(h => h.affaireId === a.id).sort((x, y) => y.date.localeCompare(x.date));
    const parSal = {}; H.filter(h => estTravail(h) || h.type === 'engin').forEach(h => { const k = h.salarieId ? nomDe('salaries', h.salarieId) : '🚜 ' + nomDe('materiel', h.materielId); parSal[k] = (parSal[k] || 0) + num(h.h); });
    const Tr = H.filter(h => h.type === 'trajet'); const fr = (DB.d.frais || []).filter(x => x.affaireId === a.id); const lo = (DB.d.locations || []).filter(x => x.affaireId === a.id);
    const typeH = h => h.materielId ? 'Engin' : h.type === 'trajet' ? 'Trajet' + (num(h.supp) ? ' (dont ' + fmtN(h.supp) + ' h supp.)' : '') : h.type === 'engin' ? 'Engin' : 'Travail' + (num(h.insal) ? ' (dont ' + fmtN(h.insal) + ' h insalubre)' : '');
    corps = `<div class="actions mb">${L ? '' : `<button class="btn pri" onclick="saisieHeures('${a.id}')">+ Saisir des heures</button><button class="btn" onclick="importerHeures()">Importer (CSV pointage)</button>`}</div>
<div class="grid g4 mb">${kpi('Heures de travail', fmtN(r2(b.reel.heures)) + ' h', fmtN(r2(b.prevu.heures)) + ' h prévues')}${kpi('Heures de trajet', fmtN(r2(sum(Tr, h => h.h))) + ' h', 'dont ' + fmtN(r2(sum(Tr, h => h.supp))) + ' h de trajet supplémentaire')}${kpi('Frais des équipes', fmtE(sum(fr, x => x.ttc)) + ' TTC', fmtE(sum(fr, x => x.ht)) + ' HT dans le réalisé')}${kpi('Locations déclarées', lo.length, lo.some(x => x.pu === '') ? '<a href="#/pointage/locations">à valoriser</a>' : 'valorisées')}</div>
<div class="grid g2"><div class="card"><h2>Travail par personne / engin</h2><table class="t">${Object.entries(parSal).sort((x, y) => y[1] - x[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${fmtN(r2(v))} h</td></tr>`).join('') || '<tr><td class="empty">Aucune heure</td></tr>'}</table></div>
<div class="card"><h2>Détail</h2>${tableau({ id: 'tbAfH', rows: H.slice(0, 300), onRow: h => editerHeure(h), cols: [{ l: 'Date', v: h => h.date, h: h => fmtD(h.date) }, { l: 'Qui / quoi', v: h => h.salarieId ? nomDe('salaries', h.salarieId) : nomDe('materiel', h.materielId) }, { l: 'Nature', v: h => typeH(h) }, { l: 'Origine', v: h => h.source || 'Bureau', h: h => h.pointageId ? `<a href="#" onclick="event.preventDefault();event.stopPropagation();detailPointage('${h.pointageId}')">Fiche ${esc(h.declarant || '')}</a>` : `<span class="mut small">${esc(h.source || 'Bureau')}</span>` }, { l: 'Heures', num: 1, v: h => num(h.h), h: h => fmtN(h.h) }, { l: 'Coût', num: 1, v: h => coutHeure(h), h: h => fmtE(coutHeure(h)) }] })}</div></div>`;
  }
  if (onglet === 'site') corps = ongletSite(a);
  if (onglet === 'journal') corps = ongletJournalChantier(a);
  if (onglet === 'documents') {
    corps = `<div class="card"><p class="mut">Plans, PV de réception, DOE, photos, courriers… Les fichiers sont conservés dans les données du logiciel (évitez les fichiers de plus de 5 Mo).</p><div class="actions mb">${L ? '' : '<button class="btn pri" id="addDoc">+ Ajouter un fichier</button>'}</div>
${tableau({ id: 'tbAfDoc', rows: a.documents || [], cols: [{ l: 'Fichier', v: d => d.nom }, { l: 'Catégorie', v: d => d.cat || '' }, { l: 'Ajouté le', v: d => d.date, h: d => fmtD(d.date) }, { l: '', v: () => '', h: d => `<button class="btn sm" data-open="${d.id}">Ouvrir</button> ${L ? '' : `<button class="btn sm danger" data-del="${d.id}">×</button>`}` }], vide: 'Aucun document' })}</div>`;
    App.apres(() => {
      const ad = $('#addDoc'); if (ad) ad.onclick = async () => { const f = await Platform.openFile(''); if (!f) return; if (f.size > 5e6) return toast('Fichier trop lourd (5 Mo maximum)', 'bad'); const cat = f.type.startsWith('image/') ? 'Photo' : /pdf/.test(f.type) ? 'PDF' : 'Fichier'; (a.documents = a.documents || []).push({ id: uid(), nom: f.name, cat, date: today(), data: await readFileB64(f) }); DB.upd('affaires', a, 'document'); App.render(); };
      $$('[data-open]').forEach(b => b.onclick = () => { const d = a.documents.find(x => x.id === b.dataset.open); const bin = atob(d.data.split(',')[1]); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); Platform.saveFile(d.nom, u, d.data.slice(5, d.data.indexOf(';'))); });
      $$('[data-del]').forEach(b => b.onclick = async () => { if (!(await confirmer('Supprimer ce document ?'))) return; a.documents = a.documents.filter(x => x.id !== b.dataset.del); DB.upd('affaires', a, 'document'); App.render(); });
    });
  }
  if (onglet === 'garantie') {
    const rg = sum(facturesAffaire(a.id), f => totauxFacture(f).retenue);
    corps = `<div class="card"><dl class="dl"><dt>Réception</dt><dd>${a.dateReception ? fmtD(a.dateReception) : '<span class="warn-t">Non réceptionné</span>'}${a.reserves ? ' — avec réserves' : ''}</dd>
<dt>Garantie de parfait achèvement</dt><dd>${a.dateReception ? 'jusqu\'au ' + fmtD(addMonths(a.dateReception, 12)) : '—'}</dd><dt>Garantie biennale</dt><dd>${a.dateReception ? 'jusqu\'au ' + fmtD(addMonths(a.dateReception, 24)) : '—'}</dd><dt>Garantie décennale</dt><dd>${a.dateReception ? 'jusqu\'au ' + fmtD(addMonths(a.dateReception, 120)) : '—'}</dd>
<dt>Retenue de garantie</dt><dd>${fmtE(rg)} ${rg ? (a.rgLiberee ? pill('Libérée le ' + fmtD(a.rgLiberee), 'ok') : a.dateReception ? 'libérable le ' + fmtD(addMonths(a.dateReception, 12)) : 'libérable 1 an après la réception') : ''}</dd></dl>
${L ? '' : `<div class="form mt" id="fGar">${champ({ k: 'dateReception', l: 'Date de réception', t: 'date', w: 4 }, a.dateReception)}${champ({ k: 'reserves', l: 'Réception avec réserves', t: 'check', w: 4 }, a.reserves)}${champ({ k: 'rgLiberee', l: 'Retenue libérée le', t: 'date', w: 4 }, a.rgLiberee)}${champ({ k: 'reservesTexte', l: 'Réserves et levée', t: 'textarea', w: 6 }, a.reservesTexte)}${champ({ k: 'lecons', l: 'Leçons pour les prochains devis (reprises dans le bilan)', t: 'textarea', w: 6 }, a.lecons)}</div><div class="actions mt"><button class="btn pri" id="saveGar">Enregistrer</button><button class="btn" onclick="imprimer(Docs.bilan(byId('affaires','${a.id}')),'Bilan-${esc(a.numero)}.pdf')">Bilan de fin de chantier</button><button class="btn" onclick="rendementsReels('${a.id}')">Rendements réels ${a.rendementsFaits ? '✓' : ''}</button></div>`}</div>`;
    App.apres(() => { const s = $('#saveGar'); if (s) s.onclick = () => { const f = [{ k: 'dateReception', t: 'date' }, { k: 'reserves', t: 'check' }, { k: 'rgLiberee', t: 'date' }, { k: 'reservesTexte' }, { k: 'lecons' }]; const avant = a.dateReception; lireForm($('#fGar'), f, a); if (a.dateReception && ['Signé', 'En cours'].includes(a.statut)) a.statut = 'Réceptionné'; DB.upd('affaires', a, 'réception'); App.render(); if (a.dateReception && !avant) modal({ titre: 'Chantier réceptionné', corps: '<p>Voulez-vous produire le bilan de fin de chantier et comparer les rendements réels à la bibliothèque ?</p>', boutons: [{ t: 'Plus tard' }, { t: 'Rendements réels', f: () => rendementsReels(a.id) }, { t: 'Bilan PDF', cls: 'pri', f: () => imprimer(Docs.bilan(a), 'Bilan-' + a.numero + '.pdf') }] }); else toast('Enregistré', 'ok'); }; });
  }
  return {
    titre: a.nom, crumbs: [['#/affaires', 'Affaires'], [null, a.numero]],
    html: `<div class="head"><div><h1>${esc(a.nom)}</h1><div class="sub"><span class="mono">${esc(a.numero)}</span> · ${esc(c?.nom || '')} · ${pillStatutAffaire(a.statut)}</div></div>
<div class="actions"><button class="btn" onclick="imprimer(Docs.bilan(byId('affaires','${a.id}')),'Bilan-${esc(a.numero)}.pdf')">Bilan PDF</button>${L ? '' : `<select id="chgStatut" style="width:auto">${STATUTS_AFF.map(s => `<option ${s === a.statut ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="btn" onclick="editer({coll:'affaires',rec:byId('affaires','${a.id}'),fields:CHAMPS_AFF,titre:'Modifier l\\'affaire',label:'affaire',taille:'wide'})">Modifier</button>`}</div></div>
<div class="tabs">${tabs.map(([k, l]) => `<div class="tab ${k === onglet ? 'on' : ''}" onclick="location.hash='#/affaires/${a.id}/${k}'">${l}</div>`).join('')}</div>${corps}`,
    apres: () => { const s = $('#chgStatut'); if (s) s.onchange = () => { a.statut = s.value; DB.upd('affaires', a, 'statut affaire'); App.render(); }; }
  };
}
function nouveauDevisAffaire(affaireId) {
  const f = [{ k: 'modele', l: 'Partir d\'un modèle', t: 'select', opts: () => DB.d.modeles.map(m => [m.id, m.nom]), w: 12 }, { k: 'copie', l: 'Ou copier un devis existant de l\'affaire', t: 'select', opts: () => DB.d.devis.filter(d => d.affaireId === affaireId).map(d => [d.id, d.numero + ' ind. ' + d.indice]), w: 12 }];
  modal({ titre: 'Nouveau devis', corps: formHTML(f, {}), boutons: [{ t: 'Annuler' }, { t: 'Créer', cls: 'pri', f: el => { const r = lireForm(el, f); if (r.copie) dupliquerDevis(byId('devis', r.copie), true); else creerDevis(affaireId, r.modele); } }] });
}
const coutHeure = h => { if (h.materielId) return num(h.h) * num(byId('materiel', h.materielId)?.coutHoraire); const t = num(byId('salaries', h.salarieId)?.tauxHoraire || DB.d.reglages.tauxMO); const PT = DB.d.reglages.pointage || {}; if (h.type === 'trajet') return (PT.trajetCout === 'tout' ? num(h.h) : PT.trajetCout === 'aucun' ? 0 : num(h.supp)) * t; return num(h.h) * t + (h.panier ? num(PT.panier) : 0) + (h.gd ? num(PT.grandDep) : 0); };

/* ---------- Clients ---------- */
const CHAMPS_CLI = [
  { k: 'nom', l: 'Nom / raison sociale', req: 1, w: 8 }, { k: 'type', l: 'Type', t: 'select', opts: TYPES_CLI, w: 4 },
  { k: 'contact', l: 'Interlocuteur', w: 6 }, { k: 'statut', l: 'Statut', t: 'select', opts: ['Prospect', 'Client', 'Inactif'], vide: false, w: 3 }, { k: 'refClient', l: 'Référence / n° de marché client', w: 3 },
  { k: 'adresse', l: 'Adresse', w: 12 }, { k: 'cp', l: 'Code postal', w: 3 }, { k: 'ville', l: 'Ville', w: 5 }, { k: 'tel', l: 'Téléphone', w: 4 },
  { k: 'email', l: 'E-mail', w: 6 }, { k: 'siret', l: 'SIRET', w: 3 }, { k: 'tvaIntra', l: 'TVA intracom.', w: 3 },
  { k: 'delaiPaiement', l: 'Délai de paiement spécifique (jours)', t: 'number', w: 6, hint: 'Collectivités : 30 jours (mandat administratif)' }, { k: 'notes', l: 'Notes', t: 'textarea', w: 12 }
];
function editerClient(c, apres) { editer({ coll: 'clients', rec: c, fields: CHAMPS_CLI, titre: c ? 'Modifier le client' : 'Nouveau client', label: 'client', taille: 'wide', apres: r => r && apres?.(r) }); }
V.clients = p => {
  if (p[0]) return ficheClient(byId('clients', p[0]));
  const st = V.clients.f || (V.clients.f = { q: '', t: '' });
  const rows = DB.d.clients.filter(c => (!st.t || c.statut === st.t) && (!st.q || norm([c.nom, c.contact, c.ville, c.email].join(' ')).includes(norm(st.q))));
  const ca = c => sum(DB.d.factures.filter(f => f.clientId === c.id && f.statut !== 'Brouillon' && f.type !== 'acompte'), f => (f.type === 'avoir' ? -1 : 1) * totauxFacture(f).ht);
  App.apres(() => { $('#fq').oninput = debounce(e => { st.q = e.target.value; App.render(); setTimeout(() => { const i = $('#fq'); i.focus(); i.setSelectionRange(99, 99); }); }, 250); $('#fs').onchange = e => { st.t = e.target.value; App.render(); }; $('#exp').onclick = () => exportExcel('Clients-' + today(), [{ nom: 'Clients', entetes: ['Nom', 'Type', 'Statut', 'Contact', 'Adresse', 'CP', 'Ville', 'Téléphone', 'E-mail', 'SIRET', 'CA HT'], lignes: rows.map(c => [c.nom, c.type, c.statut, c.contact, c.adresse, c.cp, c.ville, c.tel, c.email, c.siret, ca(c)]) }]); });
  return { titre: 'Clients', html: `<div class="head"><div><h1>Clients et prospects</h1><div class="sub">${rows.length} fiche(s)</div></div><div class="actions"><button class="btn" id="exp">Exporter Excel</button>${lectureSeule() ? '' : '<button class="btn pri" onclick="editerClient()">+ Nouveau client</button>'}</div></div>
<div class="toolbar"><input type="search" id="fq" placeholder="Filtrer…" value="${esc(st.q)}"><select id="fs"><option value="">Tous</option>${['Prospect', 'Client', 'Inactif'].map(s => `<option ${st.t === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
${tableau({ id: 'tbCli', rows, onRow: c => Panneau.ouvrir('client', c.id), onDbl: c => location.hash = '#/clients/' + c.id, cols: [{ l: 'Nom', v: c => c.nom, h: c => `<b>${esc(c.nom)}</b><div class="mut small">${esc(c.contact || '')}</div>` }, { l: 'Type', v: c => c.type }, { l: 'Statut', v: c => c.statut, h: c => pill(c.statut, c.statut === 'Client' ? 'ok' : c.statut === 'Prospect' ? 'info' : '') }, { l: 'Ville', v: c => c.ville }, { l: 'Téléphone', v: c => c.tel }, { l: 'Affaires', num: 1, v: c => DB.d.affaires.filter(a => a.clientId === c.id).length }, { l: 'CA HT', num: 1, v: ca, h: c => fmtE0(ca(c)) }] })}` };
};
function ficheClient(c) {
  if (!c) return { titre: 'Introuvable', html: '<div class="empty">Client introuvable.</div>' };
  const aff = DB.d.affaires.filter(a => a.clientId === c.id); const fac = DB.d.factures.filter(f => f.clientId === c.id && f.statut !== 'Brouillon');
  const dev = DB.d.devis.filter(d => aff.some(a => a.id === d.affaireId));
  const dec = dev.filter(d => ['Accepté', 'Refusé'].includes(d.statut)); const tx = dec.length ? dec.filter(d => d.statut === 'Accepté').length / dec.length * 100 : 0;
  const L = lectureSeule();
  return { titre: c.nom, crumbs: [['#/clients', 'Clients'], [null, c.nom]], html: `<div class="head"><div><h1>${esc(c.nom)}</h1><div class="sub">${esc(c.type || '')} · ${pill(c.statut, c.statut === 'Client' ? 'ok' : 'info')}</div></div><div class="actions">${L ? '' : `<button class="btn" onclick="editerClient(byId('clients','${c.id}'))">Modifier</button><button class="btn pri" onclick="nouvelleAffaire('${c.id}')">+ Affaire</button>`}</div></div>
<div class="grid g4">${kpi('Chiffre d\'affaires HT', fmtE0(sum(fac.filter(f => f.type !== 'acompte'), f => (f.type === 'avoir' ? -1 : 1) * totauxFacture(f).ht)))}${kpi('Reste dû', fmtE0(sum(fac.filter(f => f.type !== 'avoir'), f => Math.max(0, resteFacture(f)))))}${kpi('Devis', dev.length, 'transformation ' + fmtP(tx, 0))}${kpi('Retard moyen de paiement', (() => { const pp = fac.filter(f => f.paiements?.length && f.echeance).map(f => daysBetween(f.echeance, f.paiements.at(-1).date)); return pp.length ? Math.round(sum(pp) / pp.length) + ' j' : '—'; })())}</div>
<div class="grid g2 mt"><div class="card"><h2>Coordonnées</h2><dl class="dl"><dt>Interlocuteur</dt><dd>${esc(c.contact || '—')}</dd><dt>Adresse</dt><dd>${esc([c.adresse, [c.cp, c.ville].join(' ')].filter(x => x.trim()).join(', ') || '—')}</dd><dt>Téléphone</dt><dd>${esc(c.tel || '—')}</dd><dt>E-mail</dt><dd>${esc(c.email || '—')}</dd><dt>SIRET</dt><dd>${esc(c.siret || '—')}</dd></dl>${c.notes ? `<div class="note mt">${esc(c.notes)}</div>` : ''}</div>
<div class="card"><h2>Historique des échanges</h2>${L ? '' : `<div class="split mb"><select id="exT" style="width:130px">${['Appel', 'E-mail', 'Réunion', 'Visite', 'Relance'].map(x => `<option>${x}</option>`).join('')}</select><input id="exTxt" placeholder="Compte rendu, prochaine action…"><button class="btn" id="exAdd">Ajouter</button></div>`}
<div class="alerts">${(c.echanges || []).slice().reverse().map(e => `<div class="alert"><b>${fmtD(e.date)}</b> ${pill(e.type)} ${esc(e.texte)}</div>`).join('') || '<div class="mut small">Aucun échange noté</div>'}</div></div></div>
<div class="card mt"><h2>Affaires</h2>${tableau({ id: 'tbCliAff', rows: aff, onRow: a => location.hash = '#/affaires/' + a.id, cols: [{ l: 'N°', v: a => a.numero }, { l: 'Affaire', v: a => a.nom }, { l: 'Statut', v: a => a.statut, h: a => pillStatutAffaire(a.statut) }, { l: 'Marché HT', num: 1, v: a => bilanAffaire(a).vendu, h: a => fmtE0(bilanAffaire(a).vendu) }] })}</div>`,
    apres: () => { const b = $('#exAdd'); if (b) b.onclick = () => { const t = $('#exTxt').value.trim(); if (!t) return; (c.echanges = c.echanges || []).push({ date: today(), type: $('#exT').value, texte: t }); DB.upd('clients', c, 'échange client'); App.render(); }; } };
}

/* ---------- Appels d'offres ---------- */
V.ao = () => {
  const rows = DB.d.affaires.filter(a => a.ao?.estAO).sort((x, y) => (y.ao.dateLimite || '').localeCompare(x.ao.dateLimite || ''));
  const gagnes = rows.filter(a => a.ao.resultat === 'Gagné').length, decides = rows.filter(a => ['Gagné', 'Perdu'].includes(a.ao.resultat)).length;
  return { titre: 'Appels d\'offres', html: `<div class="head"><div><h1>Appels d'offres</h1><div class="sub">Taux de réussite : ${fmtP(decides ? gagnes / decides * 100 : 0, 0)} (${gagnes}/${decides})</div></div><div class="actions">${lectureSeule() ? '' : '<button class="btn pri" onclick="nouvelleAffaire()">+ Nouvelle consultation</button>'}</div></div>
<p class="mut small">Une consultation est une affaire cochée « Marché sur appel d'offres ». Le devis sert de DPGF ou de BPU ; ses lignes sont numérotées comme dans le cadre de l'acheteur.</p>
${tableau({ id: 'tbAO', rows, onRow: a => location.hash = '#/affaires/' + a.id, cols: [{ l: 'Remise', v: a => a.ao.dateLimite, h: a => { const j = a.ao.dateLimite ? daysBetween(today(), a.ao.dateLimite) : null; return fmtD(a.ao.dateLimite) + (j !== null && j >= 0 && !a.ao.depose ? ` <span class="${j <= 7 ? 'bad-t' : 'warn-t'} small">J-${j}</span>` : ''); } }, { l: 'Consultation', v: a => a.nom, h: a => `<b>${esc(a.nom)}</b><div class="mut small">${esc(a.ao.organisme || nomDe('clients', a.clientId))}</div>` }, { l: 'Estimation', num: 1, v: a => num(a.ao.montantEstime), h: a => fmtE0(a.ao.montantEstime) }, { l: 'Notre offre HT', num: 1, v: a => bilanAffaire(a).td?.ht || 0, h: a => { const t = bilanAffaire(a).td; return t ? fmtE0(t.ht) : '—'; } }, { l: 'Dépôt', v: a => a.ao.depose ? 1 : 0, h: a => a.ao.depose ? pill('Déposée', 'ok') : pill('À déposer', 'warn') }, { l: 'Résultat', v: a => a.ao.resultat || '', h: a => a.ao.resultat ? pill(a.ao.resultat, a.ao.resultat === 'Gagné' ? 'ok' : a.ao.resultat === 'Perdu' ? 'bad' : '') : '' }] })}` };
};

/* ---------- Contrats d'entretien ---------- */
const MOIS_L = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
V.contrats = p => {
  if (p[0]) return ficheContrat(p[0] === 'nouveau' ? null : byId('contrats', p[0]));
  const rows = DB.d.contrats;
  const annuel = c => sum(c.prestations, x => num(x.montantHT) * (x.mois || []).length);
  return { titre: 'Contrats d\'entretien', html: `<div class="head"><div><h1>Contrats d'entretien</h1><div class="sub">Chiffre d'affaires récurrent : ${fmtE0(sum(rows.filter(c => c.statut !== 'Terminé'), annuel))} HT par an</div></div><div class="actions">${lectureSeule() ? '' : '<button class="btn pri" onclick="location.hash=\'#/contrats/nouveau\'">+ Nouveau contrat</button>'}</div></div>
${tableau({ id: 'tbCtr', rows, onRow: c => location.hash = '#/contrats/' + c.id, cols: [{ l: 'N°', v: c => c.numero }, { l: 'Objet', v: c => c.objet, h: c => `<b>${esc(c.objet)}</b><div class="mut small">${esc(nomDe('clients', c.clientId))}</div>` }, { l: 'Période', v: c => c.debut, h: c => fmtD(c.debut) + ' → ' + fmtD(c.fin) }, { l: 'Statut', v: c => c.statut, h: c => pill(c.statut, c.statut === 'Actif' ? 'ok' : '') }, { l: 'Prochain passage', v: c => c.passages?.find(x => !x.fait)?.date || '', h: c => { const x = c.passages?.find(x => !x.fait); return x ? fmtD(x.date) + ' — ' + esc(x.prestation) : '—'; } }, { l: 'Annuel HT', num: 1, v: annuel, h: c => fmtE0(annuel(c)) }], vide: 'Aucun contrat' })}` };
};
function ficheContrat(c) {
  const neuf = !c; const L = lectureSeule();
  if (neuf) c = { numero: '', clientId: '', objet: '', debut: today(), fin: addMonths(today(), 12), reconduction: true, revision: 2, statut: 'Actif', prestations: [{ id: uid(), libelle: '', mois: [], montantHT: 0 }], passages: [] };
  const F = [{ k: 'objet', l: 'Objet du contrat', req: 1, w: 8 }, { k: 'statut', l: 'Statut', t: 'select', opts: ['Actif', 'Suspendu', 'Terminé'], vide: false, w: 4 }, { k: 'clientId', l: 'Client', t: 'select', opts: optsClients, req: 1, w: 6 }, { k: 'affaireId', l: 'Ouvrage lié (affaire)', t: 'select', opts: () => optsAffaires(), w: 6 }, { k: 'debut', l: 'Début', t: 'date', w: 3 }, { k: 'fin', l: 'Fin', t: 'date', w: 3 }, { k: 'revision', l: 'Révision annuelle (%)', t: 'number', w: 3 }, { k: 'reconduction', l: 'Reconduction tacite', t: 'check', w: 3 }, { k: 'notes', l: 'Notes', t: 'textarea', w: 12 }];
  const prest = () => `<table class="t"><thead><tr><th>Prestation</th><th>Mois d'intervention</th><th class="num" style="width:130px">Prix par passage HT</th><th></th></tr></thead><tbody>${c.prestations.map((p, i) => `<tr><td><input data-pl="${i}" value="${esc(p.libelle)}" placeholder="Faucardage, visite…"></td><td><div class="chips">${MOIS_L.map((m, j) => `<span class="chip ${(p.mois || []).map(Number).includes(j + 1) ? 'on' : ''}" data-pm="${i}" data-m="${j + 1}">${m.slice(0, 3)}</span>`).join('')}</div></td><td><input class="num" data-pp="${i}" value="${String(p.montantHT).replace('.', ',')}"></td><td><span class="dv-ico" data-pd="${i}">×</span></td></tr>`).join('')}</tbody></table><button class="btn sm mt" id="addP">+ Prestation</button>`;
  const html = `<div class="head"><div><h1>${neuf ? 'Nouveau contrat d\'entretien' : esc(c.objet)}</h1><div class="sub">${esc(c.numero || '')}</div></div><div class="actions">${neuf ? '' : `<button class="btn" onclick="imprimer(Docs.contrat(byId('contrats','${c.id}')),'Contrat.pdf')">Contrat PDF</button>`}${L ? '' : '<button class="btn pri" id="saveC">Enregistrer</button>'}</div></div>
<div class="card"><div id="fC">${formHTML(F, c)}</div></div><div class="card"><h2>Prestations</h2><div id="prest">${prest()}</div></div>
${neuf ? '' : `<div class="card"><h2>Passages planifiés</h2><p class="mut small">Générés automatiquement selon les mois choisis. Cochez « fait » puis facturez en un clic.</p>${tableau({ id: 'tbPass', rows: c.passages, cols: [{ l: 'Date', v: x => x.date, h: x => `<input type="date" value="${x.date}" data-pdate="${x.id}" style="width:150px">` }, { l: 'Prestation', v: x => x.prestation }, { l: 'Montant HT', num: 1, v: x => num(x.montantHT), h: x => fmtE(x.montantHT) }, { l: 'Fait', v: x => x.fait ? 1 : 0, h: x => `<input type="checkbox" data-pfait="${x.id}" ${x.fait ? 'checked' : ''}>` }, { l: 'Facture', v: x => x.factureId, h: x => x.factureId ? `<a href="#/factures/${x.factureId}">${esc(byId('factures', x.factureId)?.numero || 'Brouillon')}</a>` : (L ? '' : `<button class="btn sm" data-pfac="${x.id}">Facturer</button>`) }] })}</div>`}`;
  return { titre: neuf ? 'Nouveau contrat' : c.objet, crumbs: [['#/contrats', 'Contrats'], [null, c.numero || 'Nouveau']], html, apres: () => {
    const majP = () => { $$('[data-pl]').forEach(i => c.prestations[+i.dataset.pl].libelle = i.value); $$('[data-pp]').forEach(i => c.prestations[+i.dataset.pp].montantHT = num(i.value)); };
    const bind = () => {
      $$('[data-pm]').forEach(ch => ch.onclick = () => { majP(); const p = c.prestations[+ch.dataset.pm]; const m = +ch.dataset.m; p.mois = (p.mois || []).map(Number); p.mois = p.mois.includes(m) ? p.mois.filter(x => x !== m) : [...p.mois, m].sort((a, b) => a - b); $('#prest').innerHTML = prest(); bind(); });
      $$('[data-pd]').forEach(x => x.onclick = () => { majP(); c.prestations.splice(+x.dataset.pd, 1); $('#prest').innerHTML = prest(); bind(); });
      $('#addP').onclick = () => { majP(); c.prestations.push({ id: uid(), libelle: '', mois: [], montantHT: 0 }); $('#prest').innerHTML = prest(); bind(); };
    }; bind();
    const s = $('#saveC'); if (s) s.onclick = () => { if (!verifier($('#fC'), F)) return; lireForm($('#fC'), F, c); majP(); genererPassages(c); if (neuf) { c.numero = prochainNumero('Contrat'); DB.add('contrats', c, 'contrat'); location.hash = '#/contrats/' + c.id; } else { DB.upd('contrats', c, 'contrat'); App.render(); } toast('Contrat enregistré, passages mis à jour', 'ok'); };
    $$('[data-pfait]').forEach(x => x.onchange = () => { c.passages.find(p => p.id === x.dataset.pfait).fait = x.checked; DB.upd('contrats', c, 'passage'); });
    $$('[data-pdate]').forEach(x => x.onchange = () => { c.passages.find(p => p.id === x.dataset.pdate).date = x.value; DB.upd('contrats', c, 'passage'); });
    $$('[data-pfac]').forEach(x => x.onclick = () => { const p = c.passages.find(y => y.id === x.dataset.pfac); const f = { id: uid(), type: 'facture', affaireId: c.affaireId || '', clientId: c.clientId, date: today(), echeance: addDays(today(), num(byId('clients', c.clientId)?.delaiPaiement || DB.d.reglages.delaiPaiement)), statut: 'Brouillon', objet: c.objet + ' — contrat ' + c.numero, lignes: [{ id: uid(), type: 'ligne', designation: p.prestation + ' (passage du ' + fmtD(p.date) + ')', unite: 'u', qte: 1, pu: num(p.montantHT), tva: DB.d.reglages.tvaDefaut }], paiements: [], relances: [], contratId: c.id }; DB.add('factures', f, 'facture'); p.factureId = f.id; p.fait = true; DB.upd('contrats', c, 'passage facturé'); location.hash = '#/factures/' + f.id; });
  } };
}
