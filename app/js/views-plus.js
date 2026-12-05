/* Roseau Gestion 1.1 — accueil, pipeline, devis guidé, métrés, rendements, comparateur, envoi, signature, Everwin, réglages */
'use strict';

/* ================= Accueil ================= */
function maJournee() {
  const t = today(); const R = DB.d.reglages; const A = [];
  if (R.auto.relances) for (const f of DB.d.factures.filter(f => f.type !== 'avoir' && f.statut !== 'Brouillon' && f.echeance && f.echeance < t && resteFacture(f) > 0.009)) {
    const retard = daysBetween(f.echeance, t); const fait = (f.relances || []).length; const seuils = (R.relancesJours || [7, 15, 30]).map(Number);
    const niv = seuils.filter(j => retard >= j).length; if (niv > fait) A.push({ p: 1, ic: 'R', c: 'bad', t: `Relancer ${nomDe('clients', f.clientId)}`, s: `${TYPES_FAC[f.type]} ${f.numero} de ${fmtE(resteFacture(f))} échue depuis ${retard} jours`, b: niv >= 3 ? 'Mise en demeure' : 'Relance ' + Math.min(3, fait + 1), f: `location.hash='#/factures/${f.id}'` });
  }
  for (const a of DB.d.affaires.filter(a => a.ao?.estAO && !a.ao.depose && a.ao.dateLimite >= t && a.ao.dateLimite <= addDays(t, 14))) { const dv = DB.d.devis.filter(d => d.affaireId === a.id).at(-1); A.push({ p: 2, ic: 'AO', c: 'warn', t: `Remettre l'offre « ${a.nom} »`, s: `Date limite le ${fmtD(a.ao.dateLimite)} · ${dv ? 'devis ' + dv.statut.toLowerCase() : 'pas encore de devis'}`, b: dv ? 'Ouvrir le devis' : 'Créer le devis', f: dv ? `location.hash='#/devis/${dv.id}'` : `nouveauDevisAffaire('${a.id}')` }); }
  if (R.auto.situationMois && +t.slice(8) >= num(R.jourSituation || 25)) for (const a of DB.d.affaires.filter(a => a.statut === 'En cours' && devisAccepte(a.id))) { if (!DB.d.factures.some(f => f.affaireId === a.id && f.type === 'situation' && (f.date || '').slice(0, 7) === t.slice(0, 7))) { const n = DB.d.factures.filter(f => f.affaireId === a.id && f.type === 'situation').length + 1; A.push({ p: 3, ic: 'S', c: 'ok', t: `Situation n° ${n} — ${a.nom}`, s: 'Fin de mois : avancement à saisir', b: 'Préparer', f: `nouvelleFacture('situation','${a.id}')` }); } }
  for (const d of DB.d.devis.filter(d => d.statut === 'Envoyé')) { const env = d.envoi?.date || d.dateEnvoi || d.date; const j = daysBetween(env, t); const fin = addDays(d.date, num(d.validite || 30)); if (fin < t) A.push({ p: 4, ic: 'D', c: 'warn', t: `Devis ${d.numero} expiré`, s: `${nomDe('clients', d.clientId)} · relancer ou créer un nouvel indice`, b: 'Ouvrir', f: `location.hash='#/devis/${d.id}'` }); else if (j >= 15 && !d.pasDeRelance && !(d.relances || []).some(r => daysBetween(r.date, t) < 15)) A.push({ p: 4, ic: 'D', c: 'info', t: `Relancer le devis ${d.numero}`, s: `${nomDe('clients', d.clientId)} · envoyé il y a ${j} jours · ${fmtE(totauxDevis(d).ht)} HT`, b: 'Ouvrir', f: `location.hash='#/devis/${d.id}'` }); }
  for (const c of DB.d.contrats.filter(c => c.statut === 'Actif')) for (const p of (c.passages || []).filter(p => !p.factureId && p.date <= addDays(t, 7) && p.date >= addDays(t, -30))) A.push({ p: 5, ic: 'E', c: 'info', t: `${p.prestation} — ${nomDe('clients', c.clientId)}`, s: `Passage du ${fmtD(p.date)} · ${fmtE(p.montantHT)} HT à facturer`, b: 'Voir le contrat', f: `location.hash='#/contrats/${c.id}'` });
  for (const c of DB.d.commandes.filter(c => c.statut === 'Envoyée' && c.dateLivraison && c.dateLivraison < t)) A.push({ p: 6, ic: 'C', c: 'warn', t: `Réceptionner la commande ${c.numero}`, s: `${nomDe('fournisseurs', c.fournisseurId)} · livraison prévue le ${fmtD(c.dateLivraison)}`, b: 'Ouvrir', f: `editerCommande(byId('commandes','${c.id}'))` });
  for (const a of DB.d.affaires.filter(a => a.dateReception && !a.rendementsFaits && ['Réceptionné', 'Clôturé'].includes(a.statut))) A.push({ p: 7, ic: 'B', c: 'ok', t: `Bilan et rendements — ${a.nom}`, s: 'Chantier réceptionné : comparer le réalisé à l\'étude', b: 'Rendements', f: `rendementsReels('${a.id}')` });
  return A.sort((x, y) => x.p - y.p);
}
function sparkline(vals, coul) { const max = Math.max(1, ...vals), min = Math.min(0, ...vals); const pts = vals.map((v, i) => `${(i * 84 / Math.max(1, vals.length - 1)).toFixed(1)},${(24 - (v - min) / (max - min || 1) * 20).toFixed(1)}`).join(' '); return `<svg class="spark" width="84" height="26" viewBox="0 0 84 26" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${coul}" stroke-width="2" stroke-linecap="round"/></svg>`; }
V.tableau = () => {
  const st = V.tableau.f || (V.tableau.f = { per: 'mois' }); const t = today();
  const debutPer = (d, k) => k === 'mois' ? d.slice(0, 7) + '-01' : k === 'trim' ? d.slice(0, 5) + String(Math.floor((+d.slice(5, 7) - 1) / 3) * 3 + 1).padStart(2, '0') + '-01' : d.slice(0, 4) + '-01-01';
  const pas = { mois: 1, trim: 3, annee: 12 }[st.per]; const d0 = debutPer(t, st.per); const dPrev = addMonths(d0, -pas);
  const fac = DB.d.factures.filter(f => f.statut !== 'Brouillon' && f.statut !== 'Annulée' && f.type !== 'acompte');
  const caEntre = (a, b) => sum(fac.filter(f => f.date >= a && f.date < b), f => (f.type === 'avoir' ? -1 : 1) * totauxFacture(f).ht);
  const ca = caEntre(d0, addMonths(d0, pas)), caP = caEntre(dPrev, d0); const ev = caP ? (ca - caP) / caP * 100 : 0;
  const serie = [...Array(7)].map((_, i) => { const a = addMonths(d0, -pas * (6 - i)); return caEntre(a, addMonths(a, pas)); });
  const actives = DB.d.affaires.filter(a => ['Signé', 'En cours'].includes(a.statut)).map(a => ({ a, b: bilanAffaire(a) }));
  const carnet = sum(actives, x => x.b.resteAFacturer); const vendu = sum(actives, x => x.b.vendu);
  const mProj = vendu ? sum(actives, x => x.b.margeProjetee) / vendu * 100 : 0; const mPrev = vendu ? sum(actives, x => x.b.margePrevue) / vendu * 100 : 0;
  const retards = DB.d.factures.filter(f => etatPaiement(f) === 'En retard'); const totRet = sum(retards, resteFacture);
  const J = maJournee(); const nomCourt = (DB.user?.nom || '').split(' ')[0]; const h = new Date().getHours();
  const watch = actives.filter(x => x.b.vendu).sort((x, y) => (y.b.conso - y.b.avancement) - (x.b.conso - x.b.avancement))[0];
  // Trésorerie 13 semaines
  const sem = [...Array(13)].map((_, i) => addDays(t, i * 7)); let solde = num(V.tresorerie?.f?.solde || 0);
  const flux = []; DB.d.factures.filter(f => f.statut !== 'Brouillon' && f.type !== 'avoir' && resteFacture(f) > 0).forEach(f => flux.push([f.echeance < t ? t : f.echeance, resteFacture(f)])); DB.d.facturesFournisseurs.filter(f => !f.payee).forEach(f => flux.push([f.echeance && f.echeance > t ? f.echeance : t, -num(f.montantHT) * (1 + num(f.tva) / 100)]));
  actives.forEach(x => { if (x.b.resteAFacturer > 0) { const fin = x.a.dateFin > t ? x.a.dateFin : addMonths(t, 2); const n = Math.max(1, Math.round(daysBetween(t, fin) / 30)); for (let i = 1; i <= n; i++) flux.push([addDays(addMonths(t, i), 30), x.b.resteAFacturer / n * 1.2]); } });
  const mo = sum(DB.d.salaries.filter(s => s.actif !== false), s => num(s.tauxHoraire) * 151.67);
  const soldes = sem.map((d, i) => { const fin = addDays(d, 7); solde += sum(flux.filter(([dd]) => dd >= d && dd < fin), x => x[1]) - (i % 4 === 3 ? mo : 0); return solde; });
  const smax = Math.max(...soldes.map(Math.abs), 1); const smin = Math.min(0, ...soldes); const smx = Math.max(0, ...soldes);
  const pts = soldes.map((v, i) => `${(i * 300 / 12).toFixed(1)},${(100 - (v - smin) / ((smx - smin) || 1) * 86).toFixed(1)}`).join(' ');
  void smax;
  const ech = alertes().filter(a => /expir|VGP|URSSAF|Kbis|Retenue|Contrôle|décennale|dépassée|prévue le/.test(a.t)).slice(0, 5);
  App.apres(() => { $$('[data-per]').forEach(b => b.onclick = () => { st.per = b.dataset.per; App.render(); }); brancherKanban(); });
  return { titre: 'Accueil', html: `<div class="grid" style="grid-template-columns:minmax(0,1fr) 340px;gap:20px;align-items:start">
<div style="display:flex;flex-direction:column;gap:16px;min-width:0">
<div class="head hello" style="margin:0"><div><div class="sub">${esc(new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))} · ${esc(DB.d.entreprise.nom)}</div><h1>${h < 18 ? 'Bonjour' : 'Bonsoir'}${nomCourt ? ' ' + esc(nomCourt) : ''}, ${J.length ? J.length + (J.length > 1 ? ' actions vous attendent' : ' action vous attend') : 'tout est à jour'}</h1></div>
<div class="seg">${[['mois', 'Mois'], ['trim', 'Trimestre'], ['annee', 'Année']].map(([k, l]) => `<button data-per="${k}" class="${st.per === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
<div class="grid g4">
<div class="card kpi"><div class="l">Facturé ${({ mois: 'ce mois', trim: 'ce trimestre', annee: 'cette année' })[st.per]}</div><div class="v">${fmtE0(ca)}</div><div class="tend"><span class="${ev >= 0 ? 'ok-t' : 'bad-t'}">${caP ? (ev >= 0 ? '+' : '') + fmtP(ev, 0) + ' vs précédent' : 'HT, hors acomptes'}</span>${sparkline(serie, 'var(--acc)')}</div></div>
<div class="card kpi"><div class="l">Carnet de commandes</div><div class="v">${fmtE0(carnet)}</div><div class="tend"><span class="mut">${actives.length} chantier${actives.length > 1 ? 's' : ''} signé${actives.length > 1 ? 's' : ''} ou en cours</span></div></div>
<div class="card kpi"><div class="l">Marge projetée</div><div class="v ${mProj < num(DB.d.reglages.seuilMarge) ? 'warn-t' : ''}">${fmtP(mProj)}</div><div class="tend"><span class="${mProj >= mPrev - 0.5 ? 'ok-t' : 'bad-t'}">${(mProj - mPrev >= 0 ? '+' : '−') + fmtN(Math.abs(r2(mProj - mPrev)))} pts vs étude</span></div></div>
<div class="card kpi"><div class="l">Retards de paiement</div><div class="v ${retards.length ? 'bad-t' : ''}">${fmtE0(totRet)}</div><div class="tend"><span class="${retards.length ? 'bad-t' : 'ok-t'}">${retards.length ? retards.length + ' facture' + (retards.length > 1 ? 's' : '') : 'aucun retard'}</span></div></div>
</div>
<div class="card"><div class="split mb"><h2 style="margin:0">Ma journée</h2><span class="right small mut">${DB.d.reglages.auto.relances ? 'Relances préparées automatiquement' : ''}</span></div>
${J.length ? J.slice(0, 7).map(x => `<div class="todo"><span class="ic ${x.c}">${esc(x.ic)}</span><div class="tx"><b>${esc(x.t)}</b><span>${esc(x.s)}</span></div><button class="btn" onclick="${x.f}">${esc(x.b)}</button></div>`).join('') + (J.length > 7 ? `<div class="small mut mt">… et ${J.length - 7} autre(s)</div>` : '') : '<div class="empty">Rien à faire aujourd\'hui. Bonne journée !</div>'}</div>
<div class="card"><div class="split mb"><h2 style="margin:0">Pipeline commercial</h2><span class="right small mut">Glisser une carte pour changer son statut · <a href="#/pipeline">plein écran</a></span></div>${kanbanHTML(true)}</div>
</div>
<div style="display:flex;flex-direction:column;gap:16px">
${watch ? `<div class="watch"><div class="small mut">Chantier à surveiller</div><div style="font-size:18px;font-weight:700;margin:3px 0 12px">${esc(watch.a.nom)}</div><div class="split small"><span>Avancement</span><b class="right">${fmtP(watch.b.avancement, 0)}</b></div>${bar(watch.b.avancement)}<div class="split small" style="margin-top:10px"><span>Budget consommé</span><b class="right" style="color:#f2c14e">${fmtP(watch.b.conso, 0)}</b></div>${bar(watch.b.conso, watch.b.conso > watch.b.avancement + 10 ? 'warn' : '')}<p class="small" style="color:#c8d6ce;line-height:1.5">${watch.b.prevu.heures && watch.b.reel.heures > watch.b.prevu.heures * watch.b.avancement / 100 ? `La main-d'œuvre dépasse de ${fmtP((watch.b.reel.heures / (watch.b.prevu.heures * Math.max(.05, watch.b.avancement / 100)) - 1) * 100, 0)} le prévu à cet avancement. ` : ''}Marge projetée ${fmtP(watch.b.tauxProjete)} au lieu de ${fmtP(watch.b.tauxPrevu)}.</p><a class="btn pri" href="#/affaires/${watch.a.id}">Ouvrir le bilan</a></div>` : ''}
<div class="card"><h2>Trésorerie à 90 jours</h2><svg width="100%" height="110" viewBox="0 0 300 110" preserveAspectRatio="none" role="img" aria-label="Solde prévisionnel sur 13 semaines"><polygon points="0,110 ${pts} 300,110" fill="var(--accbg)"/><polyline points="${pts}" fill="none" stroke="var(--acc)" stroke-width="2.5"/></svg>
<div class="split small mut"><span>${fmtD(sem[0]).slice(0, 5)}</span><span class="right">${fmtD(sem[12]).slice(0, 5)}</span></div><div class="sum-row mt"><span class="mut">Variation sur 90 jours</span><b class="${soldes.at(-1) - num(V.tresorerie?.f?.solde || 0) < 0 ? 'bad-t' : 'ok-t'}">${soldes.at(-1) - num(V.tresorerie?.f?.solde || 0) >= 0 ? '+ ' : '− '}${fmtE0(Math.abs(soldes.at(-1) - num(V.tresorerie?.f?.solde || 0)))}</b></div><a class="small" href="#/tresorerie">Détail et solde bancaire</a></div>
<div class="card"><h2>Échéances</h2>${ech.map(e => `<div class="split" style="padding:6px 0;cursor:pointer" onclick="location.hash='${e.l}'"><span style="width:8px;height:8px;border-radius:50%;flex:none;background:var(--${e.n === 'bad' ? 'bad' : e.n === 'warn' ? 'warn' : 'info'})"></span><span class="small">${esc(e.t)}</span></div>`).join('') || '<div class="small mut">Aucune échéance proche</div>'}</div>
</div></div>` };
};

/* ================= Pipeline (glisser-déposer) ================= */
const COLS_PIPE = [['Prospection', '#8fa89a'], ['Étude', '#5b8fb9'], ['Devis envoyé', '#4f86b8'], ['Signé', '#1f6b4a'], ['En cours', '#c2692e']];
function montantAffaire(a) { const dv = devisAccepte(a.id) || DB.d.devis.filter(d => d.affaireId === a.id && !['Remplacé', 'Refusé'].includes(d.statut)).at(-1); return dv ? totauxDevis(dv).ht : num(a.ao?.montantEstime); }
function kanbanHTML(compact) {
  return `<div class="kanban" style="--kcols:${COLS_PIPE.length}">${COLS_PIPE.map(([s, c]) => { const L = DB.d.affaires.filter(a => a.statut === s); const tot = sum(L, montantAffaire); const pond = sum(L, a => montantAffaire(a) * (['Signé', 'En cours'].includes(s) ? 1 : num(a.probabilite || 50) / 100));
    return `<div class="kcol" data-kcol="${esc(s)}"><div class="kh"><b>${esc(s)}</b><span class="mut">${fmtE0(tot)}</span></div>${!['Signé', 'En cours'].includes(s) && L.length ? `<div class="small mut" style="margin:-4px 2px 2px">pondéré ${fmtE0(pond)}</div>` : ''}${L.slice(0, compact ? 4 : 99).map(a => `<div class="kcard" draggable="${lectureSeule() ? 'false' : 'true'}" data-kaff="${a.id}" style="--kc:${c}"><b>${esc(a.nom)}</b><div class="km"><span>${esc(nomDe('clients', a.clientId))}</span><b style="color:var(--ink)">${fmtE0(montantAffaire(a))}</b></div>${!compact && !['Signé', 'En cours'].includes(s) ? `<div class="km"><span>Probabilité</span><span>${fmtP(num(a.probabilite || 50), 0)}</span></div>` : ''}</div>`).join('')}${compact && L.length > 4 ? `<div class="small mut">+ ${L.length - 4}</div>` : ''}</div>`; }).join('')}</div>`;
}
function brancherKanban() {
  let drag = null;
  $$('[data-kaff]').forEach(c => { c.addEventListener('dragstart', e => { drag = c.dataset.kaff; c.classList.add('drag'); e.dataTransfer.setData('text/plain', drag); }); c.addEventListener('dragend', () => c.classList.remove('drag')); c.addEventListener('click', () => Panneau.ouvrir('affaire', c.dataset.kaff)); c.addEventListener('dblclick', () => { location.hash = '#/affaires/' + c.dataset.kaff; }); });
  $$('[data-kcol]').forEach(col => { col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('over'); }); col.addEventListener('dragleave', () => col.classList.remove('over')); col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('over'); const id = drag || e.dataTransfer.getData('text/plain'); const a = byId('affaires', id); if (!a || a.statut === col.dataset.kcol) return; const avant = a.statut; a.statut = col.dataset.kcol; DB.upd('affaires', a, 'statut affaire'); toast(`${a.nom} : ${avant} → ${a.statut}`, 'ok'); if (a.statut === 'Signé') { const dv = DB.d.devis.find(d => d.affaireId === a.id && d.statut === 'Envoyé'); if (dv) toast('Pensez à marquer le devis ' + dv.numero + ' comme accepté', ''); } App.render(); }); });
}
V.pipeline = () => {
  const perdus = DB.d.affaires.filter(a => a.statut === 'Perdu').length;
  App.apres(brancherKanban);
  return { titre: 'Pipeline', html: `<div class="head"><div><h1>Pipeline commercial</h1><div class="sub">Glissez une affaire d'une colonne à l'autre pour changer son statut. Montants pondérés par la probabilité de signature. ${perdus ? perdus + ' affaire(s) perdue(s) masquée(s).' : ''}</div></div><div class="actions">${lectureSeule() ? '' : '<button class="btn pri" onclick="nouvelleAffaire()">+ Affaire</button>'}</div></div>${kanbanHTML(false)}` };
};

/* ================= Devis guidé en 3 étapes ================= */
const GUIDES = {
  phyto: { nom: 'Filtre planté collectif', type: 'Phyto-épuration', desc: 'Deux étages de filtres verticaux plantés de roseaux', p: [['eh', 'Capacité (EH)', 150], ['r1', '1er étage (m²/EH)', 1.2], ['r2', '2e étage (m²/EH)', 0.8], ['p1', 'Profondeur 1er étage (m)', 0.8], ['p2', 'Profondeur 2e étage (m)', 0.7], ['ali', 'Longueur d\'alimentation (ml)', 40], ['evac', 'Déblais évacués (%)', 40]], o: [['poste', 'Poste de relevage', true], ['chasse', 'Chasse pendulaire', true], ['decap', 'Décapage de la terre végétale', true]] },
  anc: { nom: 'Filtre planté individuel (ANC)', type: 'Phyto-épuration', desc: 'Assainissement non collectif d\'une habitation', p: [['eh', 'Capacité (EH)', 5], ['r1', 'Surface (m²/EH)', 1.2], ['p1', 'Profondeur (m)', 0.9], ['ali', 'Tranchée d\'amenée (ml)', 15], ['evac', 'Déblais évacués (%)', 50]], o: [['poste', 'Poste de relevage', false], ['decap', 'Décapage de la terre végétale', true]] },
  bassin: { nom: 'Bassin bâché', type: 'Bassin', desc: 'Bassin d\'agrément ou de baignade, berges plantées', p: [['L', 'Longueur (m)', 14], ['l', 'Largeur (m)', 8], ['P', 'Profondeur maximale (m)', 1.6], ['zp', 'Largeur de zone plantée (m)', 1.2], ['pc', 'Périmètre planté (%)', 60], ['evac', 'Déblais évacués (%)', 50]], o: [['galets', 'Protection de bâche en galets', true], ['decap', 'Décapage de la terre végétale', true]] },
  berge: { nom: 'Berge en génie végétal', type: 'Génie végétal', desc: 'Protection et revégétalisation de berge', p: [['L', 'Longueur de berge (ml)', 60], ['H', 'Hauteur du talus (m)', 1.8], ['enr', 'Enrochement de pied (t/ml)', 0.8]], o: [['tress', 'Tressage de saule', true], ['fasc', 'Fascine de saules', true], ['helo', 'Hélophytes en pied', true], ['enrb', 'Enrochement de pied', false], ['ens', 'Terre végétale et engazonnement', true]] },
  ponton: { nom: 'Ponton / platelage bois', type: 'Bois', desc: 'Ponton d\'observation ou cheminement sur pilotis', p: [['S', 'Surface de platelage (m²)', 30]], o: [['impl', 'Implantation topographique', true]] },
  gabion: { nom: 'Mur en gabions', type: 'Aménagement', desc: 'Soutènement ou clôture en gabions grillagés', p: [['L', 'Longueur (ml)', 25], ['H', 'Hauteur (m)', 1.5], ['e', 'Épaisseur moyenne (m)', 1]], o: [['fond', 'Fouille et fond de forme', true]] }
};
function calculGuide(k, v, o) {
  const L = []; const lot = (titre, lignes) => L.push({ titre, lignes: lignes.filter(x => x && x[1] > 0) }); const q = n => Math.ceil(n * 2) / 2;
  if (k === 'phyto' || k === 'anc') {
    const S1 = v.eh * v.r1, S2 = k === 'phyto' ? v.eh * v.r2 : 0, S = S1 + S2;
    const fouille = S1 * (v.p1 + 0.3) + S2 * ((v.p2 || 0) + 0.3);
    lot('Installation de chantier', [['GEN-01', 1], ['GEN-02', 1]]);
    lot('Terrassements', [o.decap && ['TER-01', q(S * 1.3)], ['TER-02', q(fouille)], ['TER-03', q(fouille * v.evac / 100)], k === 'anc' && ['TER-04', q(v.ali)]]);
    lot('Étanchéité', [['PHY-01', q(S * 1.25 * 2)], ['PHY-02', q(S * 1.25)]]);
    lot('Massifs filtrants et réseaux', [['PHY-04', q(S * 0.2)], ['PHY-03', q(S1 * 0.5 + S2 * 0.4)], ['PHY-05', q(S / 3)], ['PHY-06', q((k === 'phyto' ? v.ali : 0) + S1 / 4)], o.chasse && ['PHY-07', 1], o.poste && ['PHY-08', 1], ['PHY-09', k === 'phyto' ? 3 + Math.ceil(S1 / 150) : 2]]);
    lot('Plantations', [['PHY-10', q(S)]]);
    return { lots: L, info: `Surfaces : ${k === 'phyto' ? `1er étage ${fmtN(r2(S1))} m², 2e étage ${fmtN(r2(S2))} m²` : fmtN(r2(S1)) + ' m²'} · fouille ${fmtN(r2(fouille))} m³` };
  }
  if (k === 'bassin') {
    const Sb = (v.L + 2 * v.P + 1) * (v.l + 2 * v.P + 1); const vol = v.L * v.l * v.P * 0.55; const per = 2 * (v.L + v.l) * 0.9;
    lot('Installation', [['GEN-01', 1]]);
    lot('Terrassement', [o.decap && ['TER-01', q(v.L * v.l * 1.2)], ['TER-02', q(vol)], ['TER-03', q(vol * v.evac / 100)]]);
    lot('Étanchéité', [['BAS-01', q(Sb)], o.galets && ['BAS-03', q(per * 1)]]);
    lot('Plantations', [['BAS-02', q(per * v.zp * v.pc / 100)]]);
    return { lots: L, info: `Bâche calepinée ≈ ${fmtN(r2(Sb))} m² (débord et ancrage compris) · volume ${fmtN(r2(vol))} m³ · périmètre ${fmtN(r2(per))} ml` };
  }
  if (k === 'berge') {
    const rangs = Math.max(1, Math.round(v.H / 0.6));
    lot('Installation', [['GEN-01', 1], ['GEN-02', 1]]);
    lot('Protection de berge', [o.tress && ['BOI-03', q(v.L * rangs)], o.fasc && ['BOI-02', q(v.L)], o.enrb && ['AME-02', q(v.L * v.enr)]]);
    lot('Revégétalisation', [o.helo && ['BAS-02', q(v.L * 1)], o.ens && ['AME-03', q(v.L * v.H * 1.4)], o.ens && ['AME-04', q(v.L * v.H * 1.4)]]);
    return { lots: L, info: `${rangs} rang(s) de tressage · talus ${fmtN(r2(v.L * v.H * 1.4))} m² développés` };
  }
  if (k === 'ponton') { lot('Installation', [['GEN-01', 1], o.impl && ['GEN-02', 1]]); lot('Structure et platelage', [['BOI-01', q(v.S)]]); return { lots: L, info: '' }; }
  if (k === 'gabion') { const m3 = v.L * v.H * v.e; lot('Installation', [['GEN-01', 1]]); lot('Terrassement', [o.fond && ['TER-02', q(v.L * (v.e + 0.5) * 0.4)], o.fond && ['TER-03', q(v.L * (v.e + 0.5) * 0.4)]]); lot('Gabions', [['AME-01', q(m3)]]); return { lots: L, info: `${fmtN(r2(m3))} m³ de gabions` }; }
  return { lots: [], info: '' };
}
function devisGuide(affaireId) {
  if (lectureSeule()) return;
  const st = { etape: 1, k: 'phyto', v: {}, o: {}, affaireId: affaireId || '' };
  const init = k => { st.k = k; st.v = Object.fromEntries(GUIDES[k].p.map(x => [x[0], x[2]])); st.o = Object.fromEntries(GUIDES[k].o.map(x => [x[0], x[2]])); };
  init('phyto');
  const m = modal({ titre: 'Devis guidé', taille: 'xwide', corps: '<div id="dg"></div>' }); const el = m.el.querySelector('#dg');
  const draw = () => {
    const G = GUIDES[st.k]; const res = calculGuide(st.k, st.v, st.o);
    const manquants = res.lots.flatMap(l => l.lignes).filter(([c]) => !DB.d.ouvrages.find(o => o.code === c)).map(x => x[0]);
    const nb = res.lots.reduce((n, l) => n + l.lignes.length, 0);
    let ht = 0; res.lots.forEach(l => l.lignes.forEach(([c, qq]) => { const o = DB.d.ouvrages.find(x => x.code === c); if (o) ht += debourse(o.composants).total * coefDefaut() * qq; }));
    el.innerHTML = `<div class="steps"><span class="${st.etape === 1 ? 'on' : ''}">1. Type de chantier</span><span class="${st.etape === 2 ? 'on' : ''}">2. Dimensions</span><span class="${st.etape === 3 ? 'on' : ''}">3. Options et création</span></div>
${st.etape === 1 ? `<div class="tiles">${Object.entries(GUIDES).map(([k, g]) => `<div class="tile ${k === st.k ? 'on' : ''}" data-gk="${k}"><b>${esc(g.nom)}</b><span class="small mut">${esc(g.desc)}</span></div>`).join('')}</div>` : ''}
${st.etape === 2 ? `<div class="grid g2" style="align-items:start"><div class="form" style="align-content:start">${G.p.map(([k, l]) => `<div class="fld w6"><label>${esc(l)}</label><input class="num" data-gv="${k}" value="${fmtN(st.v[k])}"></div>`).join('')}</div><div class="card"><h3>Ce que le calcul donne</h3><p class="small">${esc(res.info)}</p>${res.lots.map(l => `<div class="small" style="margin-top:6px"><b>${esc(l.titre)}</b></div>${l.lignes.map(([c, qq]) => { const o = DB.d.ouvrages.find(x => x.code === c); return `<div class="sum-row small"><span>${esc(o?.designation || c)}</span><span>${fmtN(qq)} ${esc(o?.unite || '')}</span></div>`; }).join('')}`).join('')}</div></div>` : ''}
${st.etape === 3 ? `<div class="grid g2" style="align-items:start"><div><h3>Options</h3>${G.o.map(([k, l]) => `<div class="setrow"><div class="tx"><b>${esc(l)}</b></div><button class="switch ${st.o[k] ? 'on' : ''}" role="switch" aria-checked="${!!st.o[k]}" aria-label="${esc(l)}" data-go="${k}"></button></div>`).join('')}
<div class="fld w12 mt"><label>Affaire</label><select id="dgAff"><option value="">— Créer une nouvelle affaire —</option>${optsAffaires(a => !['Clôturé', 'Perdu'].includes(a.statut)).map(([v, t]) => `<option value="${v}" ${v === st.affaireId ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
<div id="dgNew" class="${st.affaireId ? 'hidden' : ''}"><div class="fld w12 mt"><label>Nom de la nouvelle affaire</label><input id="dgNom" value="${esc(G.nom)}"></div><div class="fld w12 mt"><label>Client</label><select id="dgCli"><option value="">—</option>${optsClients().map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></div></div></div>
<div class="card"><h3>Résumé</h3><div class="sum-row"><span>Lignes créées</span><b>${nb}</b></div><div class="sum-row"><span>Montant indicatif HT</span><b>${fmtE0(ht)}</b></div><p class="small mut">Au coefficient par défaut ; le profil de calcul du client s'applique à la création. Toutes les quantités restent modifiables dans le devis.</p>${manquants.length ? `<div class="alert warn">Codes absents de votre bibliothèque, lignes ignorées : ${esc(manquants.join(', '))}</div>` : ''}</div></div>` : ''}
<div class="actions mt" style="justify-content:flex-end">${st.etape > 1 ? '<button class="btn" id="dgPrev">← Retour</button>' : ''}${st.etape < 3 ? '<button class="btn pri" id="dgNext">Suivant →</button>' : '<button class="btn pri" id="dgGo">Créer le devis</button>'}</div>`;
    el.querySelectorAll('[data-gk]').forEach(t => { t.onclick = () => { init(t.dataset.gk); draw(); }; t.ondblclick = () => { init(t.dataset.gk); st.etape = 2; draw(); }; });
    el.querySelectorAll('[data-gv]').forEach(i => i.onchange = () => { st.v[i.dataset.gv] = num(i.value); draw(); });
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { st.o[b.dataset.go] = !st.o[b.dataset.go]; draw(); });
    const sa = el.querySelector('#dgAff'); if (sa) sa.onchange = () => { st.affaireId = sa.value; el.querySelector('#dgNew').classList.toggle('hidden', !!sa.value); };
    const p = el.querySelector('#dgPrev'); if (p) p.onclick = () => { st.etape--; draw(); };
    const n = el.querySelector('#dgNext'); if (n) n.onclick = () => { st.etape++; draw(); };
    const g = el.querySelector('#dgGo'); if (g) g.onclick = () => {
      let aid = st.affaireId;
      if (!aid) { const cli = el.querySelector('#dgCli').value; if (!cli) return toast('Choisissez le client de la nouvelle affaire', 'bad'); const a = { numero: prochainNumero('Affaire'), nom: el.querySelector('#dgNom').value || G.nom, clientId: cli, type: G.type, statut: 'Étude', conducteur: DB.user?.nom || '', probabilite: 50, retenue: false, ao: {}, documents: [] }; DB.add('affaires', a, 'affaire'); aid = a.id; }
      const d = nouveauDevis(aid); d.guide = { type: G.nom, params: clone(st.v), options: clone(st.o) };
      d.intro = `${G.nom} — ${G.p.map(([k, l]) => l.replace(/ \(.+\)/, '') + ' : ' + fmtN(st.v[k]) + (l.match(/\((.+)\)/)?.[1] ? ' ' + l.match(/\((.+)\)/)[1] : '')).join(' · ')}`;
      d.lots = res.lots.map(l => ({ id: uid(), titre: l.titre, lignes: l.lignes.map(([c, qq]) => { const o = DB.d.ouvrages.find(x => x.code === c); return o ? ligneDepuisOuvrage(o, qq) : null; }).filter(Boolean) })).filter(l => l.lignes.length);
      DB.add('devis', d, 'devis guidé'); m.close(); location.hash = '#/devis/' + d.id; toast('Devis créé : vérifiez les quantités puis ajustez les prix', 'ok');
    };
  };
  draw();
}

/* ================= Import des métrés ================= */
function analyserMetres(txt, nomFichier) {
  txt = String(txt).replace(/^﻿/, '').trim(); let lignes = []; let source = nomFichier || 'Import';
  if (/^[\[{]/.test(txt)) {
    const j = JSON.parse(txt); source = j.source || j.logiciel || source;
    const push = (l, lot) => lignes.push({ code: l.code || l.ref || '', designation: l.designation || l.libelle || l.nom || '', unite: l.unite || l.u || '', qte: num(l.qte ?? l.quantite ?? l.quantity), lot: lot || l.lot || '', achat: num(l.achat ?? l.prixAchat ?? (l.pu == null && l.pv == null ? l.prix : 0)), pu: num(l.pu ?? l.pv ?? 0), tva: l.tva });
    if (Array.isArray(j)) j.forEach(l => push(l)); else if (j.lots) j.lots.forEach(lot => (lot.lignes || []).forEach(l => push(l, lot.titre || lot.nom))); else (j.lignes || j.metres || j.items || []).forEach(l => push(l));
  } else {
    const rows = txt.split(/\r?\n/).filter(l => l.trim()); const sep = rows[0].includes('\t') ? '\t' : (rows[0].match(/;/g) || []).length >= (rows[0].match(/,/g) || []).length ? ';' : ',';
    let cells = rows.map(r => r.split(sep).map(c => c.replace(/^"|"$/g, '').trim()));
    const ent = cells[0].map(norm); const aEntete = ent.some(e => /design|libell|quantit|qte|unite|code/.test(e));
    const col = re => ent.findIndex(e => re.test(e));
    let cC = aEntete ? col(/^code|^ref/) : -1, cD = aEntete ? col(/design|libell|ouvrage|nom/) : -1, cU = aEntete ? col(/^unit|^u$/) : -1, cQ = aEntete ? col(/quantit|qte|^q$/) : -1, cL = aEntete ? col(/^lot|chapitre/) : -1;
    if (aEntete) cells = cells.slice(1);
    if (!aEntete || cQ < 0) { // Sans en-tête : code ; désignation ; unité ; quantité, ou désignation ; unité ; quantité
      const n = cells[0]?.length || 0; if (n >= 4) { cC = 0; cD = 1; cU = 2; cQ = 3; } else { cD = 0; cU = 1; cQ = 2; }
    }
    cells.forEach(c => { if (!c.some(Boolean)) return; lignes.push({ code: cC >= 0 ? c[cC] : '', designation: cD >= 0 ? c[cD] : '', unite: cU >= 0 ? c[cU] : '', qte: num(c[cQ]), lot: cL >= 0 ? c[cL] : '' }); });
  }
  const mots = s => norm(s).split(/[^a-z0-9]+/).filter(w => w.length > 2);
  lignes = lignes.filter(l => l.qte || l.designation).map(l => {
    let o = l.code ? DB.d.ouvrages.find(x => norm(x.code) === norm(l.code)) : null; let score = o ? 1 : 0;
    if (!o && l.designation) { const m1 = mots(l.designation); DB.d.ouvrages.forEach(x => { const m2 = mots(x.designation); const com = m1.filter(w => m2.includes(w)).length; const sc = com / Math.max(1, Math.min(m1.length, m2.length)) - (l.unite && norm(l.unite) !== norm(x.unite) ? 0.25 : 0); if (sc > score) { score = sc; o = x; } }); if (score < 0.5) o = null; }
    return { ...l, ouvrageId: o?.id || '', score };
  });
  return { source, lignes };
}
async function importerMetres(devisId, texteRecu, sourceRecue) {
  if (lectureSeule()) return;
  const m = modal({ titre: 'Importer des métrés', taille: 'xwide', corps: `<p>Fichier exporté par <b>PhytoQuant, Bassin Métré Pro, Berge & Bois, Gabion Calepin Pro</b> (CSV ou JSON), ou tableau copié depuis Excel. Colonnes reconnues : code ; désignation ; unité ; quantité ; lot (facultatif).</p>
<div class="actions mb"><button class="btn pri" id="imFile">Choisir un fichier</button><span class="mut small">ou collez ci-dessous :</span></div><textarea id="imTxt" style="min-height:90px;font-family:var(--mono);font-size:12px" placeholder="PHY-02	Géomembrane EPDM	m²	412&#10;Gabions 1×1	m³	18"></textarea><div class="actions mt"><button class="btn" id="imAn">Analyser le texte collé</button></div><div id="imRes" class="mt"></div>` });
  const el = m.el; let res = null;
  const montrer = () => {
    const ok = res.lignes.filter(l => l.ouvrageId).length;
    el.querySelector('#imRes').innerHTML = `<div class="split mb"><b>${esc(res.source)}</b><span class="mut small">${res.lignes.length} ligne(s) · ${ok} reliée(s) à la bibliothèque · ${res.lignes.length - ok} à chiffrer</span></div>
<div class="tw" style="max-height:44vh"><table class="t"><thead><tr><th>Lu dans le fichier</th><th class="num">Quantité</th><th>Ouvrage de la bibliothèque</th></tr></thead><tbody>${res.lignes.map((l, i) => `<tr><td>${l.code ? `<span class="mono small">${esc(l.code)}</span> ` : ''}${esc(l.designation)}${l.lot ? `<div class="small mut">${esc(l.lot)}</div>` : ''}</td><td class="num">${fmtN(l.qte)} ${esc(l.unite)}</td><td><select data-im="${i}"><option value="">— Ligne libre, à chiffrer —</option>${DB.d.ouvrages.map(o => `<option value="${o.id}" ${o.id === l.ouvrageId ? 'selected' : ''}>${esc(o.code + ' — ' + o.designation)}</option>`).join('')}</select>${l.ouvrageId && l.score < 1 ? '<div class="small warn-t">Rapprochement par la désignation : à vérifier</div>' : ''}</td></tr>`).join('')}</tbody></table></div>
<div class="form mt">${devisId ? '' : `<div class="fld w8"><label>Affaire</label><select id="imAff">${optsAffaires(a => !['Clôturé', 'Perdu'].includes(a.statut)).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></div>`}<div class="fld w4"><label>Titre du lot (si le fichier n'en donne pas)</label><input id="imLot" value="${esc(res.source.replace(/\.(csv|json|txt)$/i, ''))}"></div></div>
<div class="actions mt" style="justify-content:flex-end"><button class="btn pri" id="imGo">${devisId ? 'Ajouter au devis' : 'Créer le devis'}</button></div>`;
    el.querySelectorAll('[data-im]').forEach(s => s.onchange = () => { res.lignes[+s.dataset.im].ouvrageId = s.value; res.lignes[+s.dataset.im].score = 1; });
    el.querySelector('#imGo').onclick = () => {
      let d = devisId ? byId('devis', devisId) : null;
      if (!d) { const aid = el.querySelector('#imAff')?.value; if (!aid) return toast('Choisissez une affaire', 'bad'); d = nouveauDevis(aid); DB.add('devis', d, 'devis'); }
      const parLot = {}; res.lignes.forEach(l => { const k = l.lot || el.querySelector('#imLot').value || 'Import'; (parLot[k] = parLot[k] || []).push(l); });
      Object.entries(parLot).forEach(([titre, L]) => d.lots.push({ id: uid(), titre, lignes: L.map(l => { const o = byId('ouvrages', l.ouvrageId); if (o) { const li = ligneDepuisOuvrage(o, r2(l.qte)); li.source = res.source; return li; } return { id: uid(), type: 'ouvrage', designation: l.designation || l.code, unite: UNITES.includes(l.unite) ? l.unite : (l.unite === 'm2' ? 'm²' : l.unite === 'm3' ? 'm³' : 'u'), qte: r2(l.qte), tva: l.tva != null && l.tva !== '' && TVA_TAUX.includes(num(l.tva)) ? num(l.tva) : DB.d.reglages.tvaDefaut, composants: num(l.achat) ? [{ id: uid(), type: 'article', refId: '', libelle: l.designation || l.code, qte: 1, perte: 0, pu: num(l.achat), puFixe: true }] : [], prixManuel: !!num(l.pu), puHT: num(l.pu) || undefined, source: res.source }; }) }));
      DB.upd('devis', d, 'import métrés ' + res.source); m.close(); location.hash = '#/devis/' + d.id; App.render(); toast(res.lignes.length + ' ligne(s) importée(s)', 'ok');
    };
  };
  /* envoi reçu d'un autre logiciel (Carrefour du socle) : déjà analysé, il n'y a plus qu'à vérifier et choisir l'affaire */
  if (texteRecu) { try { res = analyserMetres(texteRecu, sourceRecue || 'Envoi reçu'); montrer(); } catch (e) { toast('Envoi illisible : ' + e.message, 'bad'); } }
  el.querySelector('#imFile').onclick = async () => { const f = await Platform.openFile('.csv,.json,.txt,text/csv,application/json'); if (!f) return; try { res = analyserMetres(await readFileText(f), f.name); montrer(); } catch (e) { toast('Fichier illisible : ' + e.message, 'bad'); } };
  el.querySelector('#imAn').onclick = () => { try { res = analyserMetres(el.querySelector('#imTxt').value, 'Métrés collés'); if (!res.lignes.length) return toast('Aucune ligne reconnue', 'bad'); montrer(); } catch (e) { toast('Texte illisible : ' + e.message, 'bad'); } };
}

/* ================= Rendements réels ================= */
function ratioAffaire(a) { const b = bilanAffaire(a); if (!b.prevu.heures || !b.reel.heures || b.avancement < 50) return null; return b.reel.heures / (b.prevu.heures * b.avancement / 100); }
function rendementsReels(affaireId) {
  const a = byId('affaires', affaireId); const d = devisAccepte(affaireId); if (!a || !d) return toast('Il faut un devis accepté et des heures saisies', 'bad');
  const r = ratioAffaire(a); if (!r) return toast('Pas assez de données : il faut des heures saisies et au moins 50 % d\'avancement', 'bad');
  const hist = DB.d.affaires.filter(x => x.id !== a.id && x.rendementsFaits?.ratio && devisAccepte(x.id));
  const usages = {}; d.lots.forEach(l => l.lignes.forEach(x => { if (x.type === 'ouvrage' && x.ouvrageId) usages[x.ouvrageId] = (usages[x.ouvrageId] || 0) + debourse(x.composants).heures * num(x.qte); }));
  const rows = Object.keys(usages).map(id => { const o = byId('ouvrages', id); if (!o) return null; const hu = debourse(o.composants).heures; if (!hu) return null; const autres = hist.filter(x => devisAccepte(x.id).lots.some(l => l.lignes.some(y => y.ouvrageId === id))).map(x => x.rendementsFaits.ratio); const all = [r, ...autres]; const moy = Math.min(1.5, Math.max(0.67, all.reduce((s, v) => s + v, 0) / all.length)); return { o, hu, n: all.length, moy, prop: r2(hu * moy * 1000) / 1000, poids: usages[id] }; }).filter(Boolean).sort((x, y) => y.poids - x.poids);
  const sel = new Set(rows.filter(x => Math.abs(x.moy - 1) > 0.05).map(x => x.o.id));
  modal({ titre: 'Rendements réels — ' + a.nom, taille: 'wide', corps: `<p>Heures réelles ${fmtN(r2(bilanAffaire(a).reel.heures))} h pour ${fmtN(r2(bilanAffaire(a).prevu.heures))} h prévues à ${fmtP(bilanAffaire(a).avancement, 0)} d'avancement : la main-d'œuvre a demandé <b>${fmtP(r * 100, 0)}</b> du temps prévu.</p>
<p class="small mut">Les heures sont saisies par chantier, pas par ouvrage : l'écart est réparti sur tous les ouvrages du devis, en moyenne avec les autres chantiers déjà analysés. Cochez seulement les ouvrages à corriger. La correction est plafonnée à ±50 % par passage.</p>
<div class="tw"><table class="t"><thead><tr><th></th><th>Ouvrage</th><th class="num">Chantiers</th><th class="num">Écart moyen</th><th class="num">M.O. actuelle /u</th><th class="num">Proposée /u</th></tr></thead><tbody>${rows.map(x => `<tr><td><input type="checkbox" data-rd="${x.o.id}" ${sel.has(x.o.id) ? 'checked' : ''}></td><td><span class="mono small">${esc(x.o.code)}</span> ${esc(x.o.designation)}</td><td class="num">${x.n}</td><td class="num ${x.moy > 1 ? 'bad-t' : 'ok-t'}">${x.moy > 1 ? '+' : ''}${fmtP((x.moy - 1) * 100, 0)}</td><td class="num">${fmtN(r2(x.hu * 1000) / 1000)} h</td><td class="num"><b>${fmtN(x.prop)} h</b></td></tr>`).join('')}</tbody></table></div>`,
    onOpen: el => el.querySelectorAll('[data-rd]').forEach(c => c.onchange = () => c.checked ? sel.add(c.dataset.rd) : sel.delete(c.dataset.rd)),
    boutons: [{ t: 'Fermer' }, { t: 'Noter seulement (sans corriger)', f: () => { a.rendementsFaits = { date: today(), ratio: r2(r * 1000) / 1000, corriges: 0 }; DB.upd('affaires', a, 'rendements notés'); App.render(); } }, { t: 'Corriger la bibliothèque', cls: 'pri', f: () => { let n = 0; rows.filter(x => sel.has(x.o.id)).forEach(x => { const k = x.moy; x.o.composants.forEach(c => { if (c.type === 'mo') c.qte = r2(num(c.qte) * k * 10000) / 10000; }); x.o.historiqueRendement = [...(x.o.historiqueRendement || []), { date: today(), affaire: a.numero, k: r2(k * 1000) / 1000 }]; n++; }); a.rendementsFaits = { date: today(), ratio: r2(r * 1000) / 1000, corriges: n }; DB.commit('Rendements réels appliqués', a.numero + ' : ' + n + ' ouvrages'); toast(n + ' ouvrage(s) corrigé(s) dans la bibliothèque', 'ok'); App.render(); } }] });
}

/* ================= Comparateur d'indices ================= */
function comparerDevis(devisId) {
  const A0 = byId('devis', devisId); const autres = DB.d.devis.filter(d => d.id !== A0.id && (d.affaireId === A0.affaireId || d.numero === A0.numero));
  if (!autres.length) return toast('Aucun autre devis ou indice sur cette affaire', 'bad');
  const m = modal({ titre: 'Comparer ' + A0.numero + ' ind. ' + (A0.indice || 'A') + ' à une autre version', taille: 'xwide', corps: `<div class="split mb"><label class="small">Version de référence</label><select id="cmpB" style="width:auto">${autres.map(d => `<option value="${d.id}">${esc(d.numero + ' ind. ' + (d.indice || 'A') + ' — ' + d.statut + ' — ' + fmtD(d.date))}</option>`).join('')}</select></div><div id="cmpR"></div>` });
  const el = m.el;
  const draw = () => {
    const A = byId('devis', el.querySelector('#cmpB').value); const B = A0; const ta = totauxDevis(A), tb = totauxDevis(B);
    const cle = l => l.ouvrageId || norm(l.code || l.designation);
    const LA = A.lots.flatMap(lot => lot.lignes.filter(l => l.type === 'ouvrage').map(l => ({ l, lot: lot.titre, t: ta.lignes[l.id] }))); const LB = B.lots.flatMap(lot => lot.lignes.filter(l => l.type === 'ouvrage').map(l => ({ l, lot: lot.titre, t: tb.lignes[l.id] })));
    const vues = new Set(); const rows = [];
    LB.forEach(b => { const a = LA.find(x => cle(x.l) === cle(b.l) && !vues.has(x.l.id)); if (a) { vues.add(a.l.id); const mod = Math.abs(num(a.l.qte) - num(b.l.qte)) > 1e-6 || Math.abs(a.t.pu - b.t.pu) > 0.005; rows.push({ k: mod ? 'mod' : 'eq', a, b }); } else rows.push({ k: 'add', b }); });
    LA.filter(a => !vues.has(a.l.id)).forEach(a => rows.push({ k: 'del', a }));
    const n = k => rows.filter(r => r.k === k).length;
    el.querySelector('#cmpR').innerHTML = `<div class="grid g4 mb">${kpi('Écart HT', (tb.ht - ta.ht >= 0 ? '+ ' : '− ') + fmtE0(Math.abs(tb.ht - ta.ht)), fmtE0(ta.ht) + ' → ' + fmtE0(tb.ht))}${kpi('Écart déboursé', (tb.ds.total - ta.ds.total >= 0 ? '+ ' : '− ') + fmtE0(Math.abs(tb.ds.total - ta.ds.total)))}${kpi('Marge', fmtP(ta.tauxMarge) + ' → ' + fmtP(tb.tauxMarge), '', tb.tauxMarge < ta.tauxMarge ? 'warn-t' : 'ok-t')}${kpi('Lignes', n('mod') + ' modifiée(s)', n('add') + ' ajoutée(s), ' + n('del') + ' retirée(s)')}</div>
<div class="toolbar"><span class="small mut">De ${esc(A.numero + ' ind. ' + (A.indice || 'A'))} vers ${esc(B.numero + ' ind. ' + (B.indice || 'A'))}</span><label class="small right"><input type="checkbox" id="cmpTout"> afficher aussi les lignes identiques</label></div>
<div class="tw" style="max-height:48vh"><table class="t"><thead><tr><th>Changement</th><th>Désignation</th><th class="num">Quantité</th><th class="num">P.U. HT</th><th class="num">Montant</th><th class="num">Écart</th></tr></thead><tbody>${rows.map(r => { const x = r.a || r.b; const ma = r.a?.t.montant || 0, mb = r.b?.t.montant || 0; const lab = { add: 'Ajoutée', del: 'Retirée', mod: 'Modifiée', eq: 'Identique' }[r.k]; return `<tr class="diff-${r.k} ${r.k === 'eq' ? 'cmp-eq hidden' : ''}"><td>${pill(lab, { add: 'ok', del: 'bad', mod: 'warn', eq: '' }[r.k])}</td><td>${esc(x.l.designation)}<div class="small mut">${esc(x.lot)}</div></td><td class="num">${r.a ? fmtN(r.a.l.qte) : '—'} → ${r.b ? fmtN(r.b.l.qte) : '—'}</td><td class="num">${r.a ? fmtE(r.a.t.pu) : '—'} → ${r.b ? fmtE(r.b.t.pu) : '—'}</td><td class="num">${fmtE(ma)} → ${fmtE(mb)}</td><td class="num"><b>${mb - ma >= 0 ? '+' : '−'} ${fmtE(Math.abs(mb - ma))}</b></td></tr>`; }).join('')}</tbody></table></div>`;
    el.querySelector('#cmpTout').onchange = e => el.querySelectorAll('.cmp-eq').forEach(t => t.classList.toggle('hidden', !e.target.checked));
  };
  el.querySelector('#cmpB').onchange = draw; draw();
}

/* ================= Envoi par e-mail suivi ================= */
function envoyerParMail(kind, id) {
  const obj = kind === 'devis' ? byId('devis', id) : byId('factures', id); if (!obj) return;
  const c = byId('clients', obj.clientId); const R = DB.d.reglages; const E = DB.d.entreprise;
  const docNom = kind === 'devis' ? 'le devis' : (obj.type === 'situation' ? 'la situation de travaux' : obj.type === 'avoir' ? 'l\'avoir' : obj.type === 'acompte' ? 'la facture d\'acompte' : 'la facture');
  const numero = obj.numero || 'brouillon'; const objet = kind === 'devis' ? obj.objet : (obj.objet || nomDe('affaires', obj.affaireId));
  const corps = (R.emailModele || '').replace('{document}', docNom).replace('{numero}', numero).replace('{objet}', objet).replace('{signature}', R.signatureMail || (DB.user?.nom || '') + '\n' + E.nom + (E.tel ? '\n' + E.tel : ''));
  const F = [{ k: 'a', l: 'Destinataire', w: 6 }, { k: 'cc', l: 'Copie', w: 6 }, { k: 'objet', l: 'Objet', w: 12 }, { k: 'corps', l: 'Message', t: 'textarea', w: 12 }, ...(kind === 'devis' ? [{ k: 'relance', l: 'Me rappeler de relancer dans 15 jours (Ma journée)', t: 'check', w: 12 }] : [])];
  const nomPdf = (kind === 'devis' ? 'Devis-' + numero + '-' + (obj.indice || 'A') : numero) + '.pdf';
  const html = kind === 'devis' ? Docs.devis(obj) : Docs.facture(obj);
  if (kind === 'facture' && obj.statut === 'Brouillon') return toast('Émettez la facture avant de l\'envoyer', 'bad');
  modal({ titre: 'Envoyer ' + docNom + ' ' + numero, taille: 'wide', corps: formHTML(F, { a: c?.email || '', objet: `${kind === 'devis' ? 'Devis' : TYPES_FAC[obj.type]} n° ${numero} — ${objet}`, corps, relance: true }) + `<p class="small mut mt">${Platform.bureau ? 'Le PDF est enregistré dans Documents › Roseau Gestion › Envois, votre logiciel de messagerie s\'ouvre avec le message prêt, et le dossier du PDF s\'ouvre pour le glisser en pièce jointe.' : 'Sur la page Claude : copiez le message, téléchargez le document, puis envoyez-le depuis votre messagerie.'} L'envoi est noté sur le document.</p>`,
    boutons: [{ t: 'Annuler' }, ...(!Platform.bureau ? [{ t: 'Copier le message', f: el => { const r = lireForm(el, F); navigator.clipboard?.writeText(r.objet + '\n\n' + r.corps).then(() => toast('Message copié', 'ok'), () => toast('Copie refusée par le navigateur', 'bad')); return false; } }] : []), { t: Platform.bureau ? 'Préparer l\'e-mail' : 'Télécharger et noter l\'envoi', cls: 'pri', f: async el => {
      const r = lireForm(el, F);
      if (Platform.bureau) { const res = await window.roseau.preparerEmail({ html, nomPdf, a: r.a, cc: r.cc, objet: r.objet, corps: r.corps }); if (res?.erreur) { toast(res.erreur, 'bad'); return false; } }
      else Platform.pdf(html, nomPdf);
      const env = { date: today(), heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), a: r.a, objet: r.objet };
      obj.envois = [...(obj.envois || []), env]; obj.envoi = env;
      if (kind === 'devis' && obj.statut === 'Brouillon') { obj.statut = 'Envoyé'; obj.dateEnvoi = today(); const af = byId('affaires', obj.affaireId); if (af && ['Prospection', 'Étude'].includes(af.statut)) af.statut = 'Devis envoyé'; }
      if (kind === 'devis') obj.pasDeRelance = !r.relance;
      DB.commit('Envoi ' + docNom, numero + ' à ' + r.a); toast('Envoi noté le ' + fmtD(env.date) + ' à ' + env.heure, 'ok'); App.render();
    } }] });
}

/* ================= Signature du client à l'écran ================= */
function accepterDevis(d) {
  DB.d.devis.filter(o => o.affaireId === d.affaireId && o.id !== d.id && o.statut === 'Envoyé').forEach(o => o.statut = 'Remplacé');
  const a = byId('affaires', d.affaireId); if (a && ['Prospection', 'Étude', 'Devis envoyé'].includes(a.statut)) a.statut = 'Signé';
  const c = byId('clients', d.clientId); if (c) c.statut = 'Client';
  d.statut = 'Accepté'; d.dateAcceptation = today();
}
function signerDevis(devisId) {
  const d = byId('devis', devisId); const c = byId('clients', d.clientId); let traits = 0;
  modal({ titre: 'Signature du client — ' + d.numero, taille: 'wide', corps: `<p>Le client signe ci-dessous avec la souris, le doigt ou un stylet. Le devis passe en « Accepté », la signature et l'heure sont imprimées dans le cadre « Bon pour accord ».</p>
<div class="form mb">${champ({ k: 'nom', l: 'Nom du signataire', w: 8 }, c?.contact || c?.nom || '')}${champ({ k: 'qualite', l: 'Qualité', w: 4, ph: 'Maire, gérant, propriétaire…' }, '')}</div>
<div class="sum-row mb"><span>Montant accepté</span><b>${fmtE(totauxDevis(d).ttc)} TTC</b></div>
<canvas class="sigpad" id="sig" width="900" height="260" aria-label="Zone de signature"></canvas><div class="actions mt"><button class="btn sm" id="sigClr">Effacer</button><span class="small mut">Signature simple : elle vaut accord écrit, mais n'est pas une signature électronique certifiée.</span></div>`,
    onOpen: el => { const cv = el.querySelector('#sig'); const ctx = cv.getContext('2d'); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.strokeStyle = '#13201a'; let on = false;
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
      cv.addEventListener('pointerdown', e => { on = true; cv.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...pos(e)); traits++; });
      cv.addEventListener('pointermove', e => { if (!on) return; ctx.lineTo(...pos(e)); ctx.stroke(); });
      ['pointerup', 'pointerleave'].forEach(ev => cv.addEventListener(ev, () => { on = false; }));
      el.querySelector('#sigClr').onclick = () => { ctx.clearRect(0, 0, cv.width, cv.height); traits = 0; }; },
    boutons: [{ t: 'Annuler' }, { t: 'Valider la signature', cls: 'pri', f: el => { if (!traits) { toast('Le client n\'a pas encore signé', 'bad'); return false; } const nom = el.querySelector('[name=nom]').value.trim(); if (!nom) { toast('Indiquez le nom du signataire', 'bad'); return false; } d.signature = el.querySelector('#sig').toDataURL('image/png'); d.signataire = nom + (el.querySelector('[name=qualite]').value ? ', ' + el.querySelector('[name=qualite]').value : ''); d.signeLe = new Date().toISOString(); accepterDevis(d); DB.upd('devis', d, 'signature client'); toast('Devis signé et accepté', 'ok'); App.render(); } }] });
}

/* ================= Passerelle Everwin ================= */
const codeClient = c => c.code || ('C' + String(DB.d.clients.indexOf(c) + 1).padStart(5, '0'));
function exportEverwin(quoi) {
  const t = today();
  if (quoi === 'articles') exportCSV('Everwin-articles-' + t, ['Code', 'Libellé', 'Unité', 'Famille', 'Prix d\'achat HT', 'Fournisseur', 'Code-barres'], DB.d.articles.map(a => [a.ref, a.designation, a.unite, a.famille, num(a.prixAchat), nomDe('fournisseurs', a.fournisseurId), a.codeBarre || '']));
  if (quoi === 'clients') exportCSV('Everwin-clients-' + t, ['Code', 'Raison sociale', 'Type', 'Contact', 'Adresse', 'Code postal', 'Ville', 'Téléphone', 'E-mail', 'SIRET', 'TVA intracom.'], DB.d.clients.map(c => [codeClient(c), c.nom, c.type, c.contact, c.adresse, c.cp, c.ville, c.tel, c.email, c.siret, c.tvaIntra]));
  if (quoi === 'affaires') exportCSV('Everwin-affaires-' + t, ['Code affaire', 'Libellé', 'Code client', 'Client', 'Type', 'Statut', 'Montant HT', 'Début', 'Fin'], DB.d.affaires.map(a => { const c = byId('clients', a.clientId); return [a.numero, a.nom, c ? codeClient(c) : '', c?.nom || '', a.type, a.statut, r2(bilanAffaire(a).vendu), fmtD(a.dateDebut), fmtD(a.dateFin)]; }));
  if (quoi === 'factures') exportCSV('Everwin-factures-' + t, ['Numéro', 'Type', 'Date', 'Échéance', 'Code client', 'Client', 'Code affaire', 'HT', 'TVA', 'TTC', 'Retenue de garantie', 'Net à payer', 'Payé'], DB.d.factures.filter(f => f.statut !== 'Brouillon').map(f => { const x = totauxFacture(f); const s = f.type === 'avoir' ? -1 : 1; const c = byId('clients', f.clientId); return [f.numero, TYPES_FAC[f.type], fmtD(f.date), fmtD(f.echeance), c ? codeClient(c) : '', c?.nom || '', byId('affaires', f.affaireId)?.numero || '', s * x.ht, s * x.totalTVA, s * x.ttc, x.retenue, s * x.net, payeFacture(f)]; }));
  DB.d.reglages.dernierExportEverwin = { ...(DB.d.reglages.dernierExportEverwin || {}), [quoi]: today() }; DB.commit('Export Everwin', quoi);
}
async function importEverwin(quoi) {
  const f = await Platform.openFile('.csv,.txt'); if (!f) return;
  const txt = (await readFileText(f)).replace(/^﻿/, ''); const L = txt.split(/\r?\n/).filter(l => l.trim()); if (L.length < 2) return toast('Fichier vide', 'bad');
  const sep = (L[0].match(/;/g) || []).length >= (L[0].match(/,/g) || []).length ? ';' : ','; const ent = L[0].split(sep).map(x => norm(x.replace(/"/g, '')));
  const col = re => ent.findIndex(e => re.test(e)); const rows = L.slice(1).map(l => l.split(sep).map(c => c.replace(/^"|"$/g, '').trim()));
  let crees = 0, maj = 0;
  if (quoi === 'articles') { const cC = col(/^code|^ref/), cL = col(/libell|design/), cU = col(/^unit/), cP = col(/prix/), cF = col(/famille/); if (cC < 0 || cL < 0) return toast('Colonnes « Code » et « Libellé » introuvables', 'bad');
    rows.forEach(r => { if (!r[cC]) return; const ex = DB.d.articles.find(a => a.ref === r[cC]); const prix = cP >= 0 ? num(r[cP]) : 0; if (ex) { ex.designation = r[cL] || ex.designation; if (cP >= 0 && num(ex.prixAchat) !== prix) { ex.prixAchat = prix; (ex.historique = ex.historique || []).push({ date: today(), prix }); } maj++; } else { DB.d.articles.push({ id: uid(), ref: r[cC], designation: r[cL], unite: cU >= 0 && r[cU] ? r[cU] : 'u', famille: cF >= 0 ? r[cF] : '', prixAchat: prix, fournisseurId: '', stocke: false, seuil: 0, codeBarre: '', historique: [{ date: today(), prix }] }); crees++; } }); }
  if (quoi === 'clients') { const cC = col(/^code/), cN = col(/raison|^nom|client/), cA = col(/adresse/), cP = col(/postal|^cp/), cV = col(/ville/), cT = col(/tel/), cM = col(/mail/), cS = col(/siret/); if (cN < 0) return toast('Colonne « Raison sociale » introuvable', 'bad');
    rows.forEach(r => { if (!r[cN]) return; const ex = DB.d.clients.find(c => (cC >= 0 && c.code && c.code === r[cC]) || norm(c.nom) === norm(r[cN])); const v = { nom: r[cN], adresse: cA >= 0 ? r[cA] : '', cp: cP >= 0 ? r[cP] : '', ville: cV >= 0 ? r[cV] : '', tel: cT >= 0 ? r[cT] : '', email: cM >= 0 ? r[cM] : '', siret: cS >= 0 ? r[cS] : '' }; if (ex) { Object.entries(v).forEach(([k, x]) => { if (x) ex[k] = x; }); if (cC >= 0) ex.code = r[cC]; maj++; } else { DB.d.clients.push({ id: uid(), type: 'Entreprise', statut: 'Client', contact: '', tvaIntra: '', notes: '', echanges: [], code: cC >= 0 ? r[cC] : '', ...v }); crees++; } }); }
  DB.commit('Import Everwin ' + quoi, f.name); toast(`${crees} créé(s), ${maj} mis à jour`, 'ok'); App.render();
}

/* ================= Réglages 1.1 ================= */
const SECTIONS_REG = [['entreprise', 'Entreprise', 'Coordonnées, logo, assurances'], ['apparence', 'Apparence', 'Accent, thème, densité'], ['calcul', 'Calcul des prix', 'Frais, profils par client'], ['documents', 'Documents et e-mails', 'Message d\'envoi, signature'], ['numerotation', 'Numérotation', 'Devis, factures, avoirs'], ['automatismes', 'Automatismes', 'Relances, situations, alertes'], ['index', 'Index BT / TP', 'Révision des prix'], ['utilisateurs', 'Utilisateurs', 'Rôles, mots de passe, verrouillage'], ['ia', 'Intelligence artificielle', 'Gemini, usages'], ['pointage', 'Pointage', 'Fiches des chefs, dossiers surveillés'], ['donnees', 'Sauvegarde et données', 'Local, NAS, export'], ['connexions', 'Connexions', 'Everwin, comptabilité, Relais'], ['journal', 'Journal', 'Historique des modifications'], ['apropos', 'À propos', 'Version et mises à jour']];
const reglagesV1 = V.reglages;
V.reglages = p => {
  if (!peut('reglages')) return { titre: 'Réglages', html: '<div class="empty">Accès réservé à l\'administrateur.</div>' };
  const s = p[0] || 'entreprise'; const R = DB.d.reglages; let corps = '';
  const sw = (cle, on) => `<button class="switch ${on ? 'on' : ''}" role="switch" aria-checked="${!!on}" data-sw="${cle}"></button>`;
  if (s === 'apparence') {
    corps = `<div class="card"><h2>Apparence</h2><p class="mut small">Couleur d'accent de la suite Chantier, thème et densité des tableaux. Appliqué immédiatement.</p>
<div class="grid g3 mt"><div><h3>Couleur d'accent</h3><div class="split">${Object.entries(ACCENTS).map(([k, a]) => `<button class="swatch ${R.accent === k ? 'on' : ''}" style="background:${a.c[0]}" data-acc="${k}" aria-label="${a.nom}" title="${a.nom}"></button>`).join('')}</div><div class="small mut mt">${esc(ACCENTS[R.accent]?.nom || '')}</div></div>
<div><h3>Thème</h3><div class="seg">${[['clair', 'Clair'], ['sombre', 'Sombre'], ['auto', 'Auto']].map(([k, l]) => `<button data-th="${k}" class="${R.theme === k ? 'on' : ''}">${l}</button>`).join('')}</div><div class="small mut mt">« Auto » suit le réglage de l'ordinateur.</div></div>
<div><h3>Densité des tableaux</h3><div class="seg">${[['aeree', 'Aérée'], ['normale', 'Normale'], ['compacte', 'Compacte']].map(([k, l]) => `<button data-de="${k}" class="${R.densite === k ? 'on' : ''}">${l}</button>`).join('')}</div></div></div>
<div class="mini mt split"><span class="small mut">Aperçu</span><button class="btn pri">+ Nouveau devis</button>${pill('Accepté', 'acc')}<div style="flex:1">${bar(63)}</div></div></div>`;
    App.apres(() => { $$('[data-acc]').forEach(b => b.onclick = () => { R.accent = b.dataset.acc; appliquerTheme(); DB.commit('Apparence'); App.render(); }); $$('[data-th]').forEach(b => b.onclick = () => { R.theme = b.dataset.th; appliquerTheme(); DB.commit('Apparence'); App.render(); }); $$('[data-de]').forEach(b => b.onclick = () => { R.densite = b.dataset.de; appliquerTheme(); DB.commit('Apparence'); App.render(); }); });
  } else if (s === 'calcul') {
    const v1 = reglagesV1(['calcul']).corps;
    corps = v1 + `<div class="card"><h2>Profils de calcul par type de client</h2><p class="mut small">Appliqués automatiquement à la création d'un devis selon le type du client (modifiables ensuite dans le devis).</p>
<div class="tw"><table class="t"><thead><tr><th>Profil</th><th>Types de clients</th><th class="num">Frais chantier %</th><th class="num">Frais généraux %</th><th class="num">Bénéfice %</th><th class="num">Coefficient</th><th></th></tr></thead><tbody>${R.profils.map((pr, i) => `<tr><td><input data-pf="${i}" data-pk="nom" value="${esc(pr.nom)}"></td><td><div class="chips">${TYPES_CLI.map(t => `<span class="chip ${pr.types.includes(t) ? 'on' : ''}" data-pt="${i}" data-t="${esc(t)}">${esc(t)}</span>`).join('')}</div></td>${['fc', 'fg', 'benef'].map(k => `<td><input class="num" style="width:80px" data-pf="${i}" data-pk="${k}" value="${fmtN(pr[k])}"></td>`).join('')}<td class="num"><b>× ${fmtN(r2((1 + num(pr.fc) / 100) * (1 + num(pr.fg) / 100) * (1 + num(pr.benef) / 100)))}</b></td><td><span class="dv-ico" data-pdel="${i}">×</span></td></tr>`).join('')}</tbody></table></div><button class="btn sm mt" id="pfAdd">+ Profil</button></div>`;
    App.apres(() => { $$('[data-pf]').forEach(i => i.onchange = () => { const pr = R.profils[+i.dataset.pf]; pr[i.dataset.pk] = i.dataset.pk === 'nom' ? i.value : num(i.value); DB.commit('Profils de calcul'); App.render(); }); $$('[data-pt]').forEach(c => c.onclick = () => { const pr = R.profils[+c.dataset.pt]; const t = c.dataset.t; R.profils.forEach(o => { o.types = o.types.filter(x => x !== t); }); if (!c.classList.contains('on')) pr.types.push(t); DB.commit('Profils de calcul'); App.render(); }); $$('[data-pdel]').forEach(x => x.onclick = () => { R.profils.splice(+x.dataset.pdel, 1); DB.commit('Profils de calcul'); App.render(); }); $('#pfAdd').onclick = () => { R.profils.push({ id: uid(), nom: 'Nouveau profil', types: [], fc: R.fraisChantier, fg: R.fraisGeneraux, benef: R.benefice }); DB.commit('Profils de calcul'); App.render(); }; });
  } else if (s === 'documents') {
    const F = [{ k: 'emailModele', l: 'Message d\'envoi par défaut', t: 'textarea', w: 12, hint: 'Mots remplacés : {document} {numero} {objet} {signature}' }, { k: 'signatureMail', l: 'Signature des e-mails', t: 'textarea', w: 12, hint: 'Vide : votre nom, la raison sociale et le téléphone' }];
    corps = `<div class="card"><h2>Documents et e-mails</h2><div id="fDoc">${formHTML(F, R)}</div><div class="actions mt"><button class="btn pri" id="saveDoc">Enregistrer</button><button class="btn" onclick="apercuDoc()">Aperçu d'un devis</button></div></div>`;
    App.apres(() => $('#saveDoc').onclick = () => { lireForm($('#fDoc'), F, R); DB.commit('Modèle d\'e-mail'); toast('Enregistré', 'ok'); });
  } else if (s === 'automatismes') {
    const A = [['relances', 'Relances automatiques', `Prépare la relance ${R.relancesJours.join(', ')} jours après l'échéance dans « Ma journée »`], ['situationMois', 'Situation de fin de mois', `Rappel à partir du ${R.jourSituation} pour chaque chantier en cours`], ['revision', 'Révision de prix BT / TP', 'Actualise les situations des marchés révisables avec les index'], ['alerteMarge', 'Alerte marge', `Prévient si un devis passe sous ${fmtP(R.seuilMarge, 0)}`], ['echeances', 'Contrôle des échéances', 'CACES, VGP, attestations URSSAF des sous-traitants']];
    corps = `<div class="card"><h2>Automatismes</h2><p class="mut small">Ce que le logiciel fait pour vous, sans y penser.</p>${A.map(([k, l, d]) => `<div class="setrow"><div class="tx"><b>${esc(l)}</b><span>${esc(d)}</span></div>${sw('auto.' + k, R.auto[k])}</div>`).join('')}
<div class="form mt" id="fAuto">${champ({ k: 'relancesJours', l: 'Jours de relance après échéance (séparés par des virgules)', w: 6 }, R.relancesJours.join(', '))}${champ({ k: 'jourSituation', l: 'Rappel de situation à partir du jour', t: 'number', w: 3 }, R.jourSituation)}${champ({ k: 'seuilMarge', l: 'Seuil d\'alerte de marge (%)', t: 'number', w: 3 }, R.seuilMarge)}</div><div class="actions mt"><button class="btn pri" id="saveAuto">Enregistrer</button></div></div>`;
    App.apres(() => { $('#saveAuto').onclick = () => { R.relancesJours = $('[name=relancesJours]').value.split(/[,; ]+/).map(Number).filter(n => n > 0).sort((a, b) => a - b); R.jourSituation = num($('[name=jourSituation]').value) || 25; R.seuilMarge = num($('[name=seuilMarge]').value); DB.commit('Automatismes'); toast('Enregistré', 'ok'); App.render(); }; });
  } else if (s === 'index') {
    const ks = Object.keys(R.index); const cur = V.reglages.idx && ks.includes(V.reglages.idx) ? V.reglages.idx : ks[0];
    const serie = (R.index[cur] || []).slice().sort((a, b) => b.mois.localeCompare(a.mois));
    corps = `<div class="card"><h2>Index de révision BT / TP</h2><p class="mut small">Saisissez les valeurs publiées chaque mois (INSEE, Le Moniteur) ou importez un CSV « mois ; valeur ». Formule appliquée aux situations : P = P0 × (a + (1 − a) × In / I0), avec a = partie fixe (0,125 en général).</p>
<div class="toolbar"><div class="chips">${ks.map(k => `<span class="chip ${k === cur ? 'on' : ''}" data-ix="${esc(k)}">${esc(k)}</span>`).join('')}</div><button class="btn sm" id="ixAdd">+ Index</button><span class="right"></span><button class="btn sm" id="ixImp">Importer un CSV</button></div>
${cur ? `<div class="split mb"><input type="month" id="ixM" style="width:180px" value="${today().slice(0, 7)}"><input id="ixV" class="num" style="width:140px" placeholder="Valeur"><button class="btn pri sm" id="ixSave">Ajouter / remplacer</button></div>${tableau({ id: 'tbIx', rows: serie, cols: [{ l: 'Mois', v: x => x.mois }, { l: 'Valeur', num: 1, v: x => num(x.v), h: x => fmtN(x.v) }, { l: '', v: () => '', h: x => `<span class="dv-ico" data-ixdel="${x.mois}">×</span>` }], vide: 'Aucune valeur saisie' })}` : ''}
<p class="small mut mt">Un marché est révisable quand l'affaire a la case « Révision de prix » cochée, avec son index et son mois zéro.</p></div>`;
    App.apres(() => { $$('[data-ix]').forEach(c => c.onclick = () => { V.reglages.idx = c.dataset.ix; App.render(); }); $('#ixAdd').onclick = async () => { const n = await demanderTexte('Nouvel index', 'Code de l\'index (ex. TP02, BT45)'); if (n && !R.index[n.toUpperCase()]) { R.index[n.toUpperCase()] = []; V.reglages.idx = n.toUpperCase(); DB.commit('Index ajouté', n); App.render(); } };
      const sv = $('#ixSave'); if (sv) sv.onclick = () => { const m = $('#ixM').value, v = num($('#ixV').value); if (!m || !v) return toast('Mois et valeur obligatoires', 'bad'); R.index[cur] = (R.index[cur] || []).filter(x => x.mois !== m).concat({ mois: m, v }); DB.commit('Index ' + cur, m); App.render(); };
      $$('[data-ixdel]').forEach(x => x.onclick = () => { R.index[cur] = R.index[cur].filter(y => y.mois !== x.dataset.ixdel); DB.commit('Index ' + cur); App.render(); });
      $('#ixImp').onclick = async () => { const f = await Platform.openFile('.csv,.txt'); if (!f) return; let n = 0; (await readFileText(f)).split(/\r?\n/).forEach(l => { const c = l.split(/[;\t,]/); const m = (c[0] || '').trim(); let mm = /^\d{4}-\d{2}/.test(m) ? m.slice(0, 7) : /^\d{2}\/\d{4}/.test(m) ? m.slice(3, 7) + '-' + m.slice(0, 2) : ''; const v = num(c[1]); if (mm && v) { R.index[cur] = (R.index[cur] || []).filter(x => x.mois !== mm).concat({ mois: mm, v }); n++; } }); DB.commit('Import index ' + cur, n + ' valeurs'); toast(n + ' valeur(s) importée(s)', 'ok'); App.render(); }; });
  } else if (s === 'utilisateurs') {
    corps = reglagesV1(['utilisateurs']).corps + `<div class="card"><h2>Verrouillage</h2><div class="setrow"><div class="tx"><b>Verrouiller après inactivité</b><span>Demande le mot de passe après ce délai (seulement si un mot de passe existe)</span></div><select id="vMin" style="width:auto">${[[0, 'Jamais'], [5, '5 min'], [15, '15 min'], [30, '30 min'], [60, '1 heure']].map(([v, l]) => `<option value="${v}" ${num(R.verrouMin) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>`;
    App.apres(() => $('#vMin').onchange = e => { R.verrouMin = +e.target.value; DB.commit('Verrouillage'); toast('Enregistré', 'ok'); });
  } else if (s === 'donnees') {
    const I = Statut.info || {};
    corps = `<div class="card"><h2>Sauvegarde et sécurité</h2><div class="grid g3 mt"><div class="mini"><div class="l">Dernière copie quotidienne</div><div class="v">${Platform.bureau ? (I.derniereSauvegarde ? fmtD(I.derniereSauvegarde) : 'à la prochaine modification') : 'Page Claude : exporter'}</div></div><div class="mini"><div class="l">Copie NAS (hebdomadaire)</div><div class="v">${R.dossierNAS ? (I.derniereNAS ? fmtD(I.derniereNAS) : 'en attente') : 'non configurée'}</div></div><div class="mini"><div class="l">Verrouillage</div><div class="v">${num(R.verrouMin) && DB.d.users.some(u => u.pw) ? 'après ' + R.verrouMin + ' min' : 'désactivé'}</div></div></div>
${Platform.bureau ? `<div class="setrow mt"><div class="tx"><b>Dossier du NAS</b><span>${R.dossierNAS ? esc(R.dossierNAS) : 'Choisissez un dossier partagé du NAS (ou un disque externe) : une copie y est déposée chaque semaine, les 12 dernières sont gardées.'}</span></div><button class="btn" id="nasDir">${R.dossierNAS ? 'Changer' : 'Choisir le dossier'}</button>${R.dossierNAS ? '<button class="btn" id="nasNow">Copier maintenant</button><button class="btn danger" id="nasOff">Retirer</button>' : ''}</div>` : ''}</div>` + reglagesV1(['donnees']).corps;
    App.apres(() => { const d = $('#nasDir'); if (d) d.onclick = async () => { const p = await window.roseau.choisirDossier(); if (p) { R.dossierNAS = p; DB.commit('Dossier NAS', p); App.render(); } }; const n = $('#nasNow'); if (n) n.onclick = async () => { const r = await window.roseau.copieNAS(R.dossierNAS, JSON.stringify(DB.d)); if (r?.erreur) toast(r.erreur, 'bad'); else { Statut.info.derniereNAS = today(); toast('Copie déposée sur le NAS', 'ok'); App.render(); } }; const o = $('#nasOff'); if (o) o.onclick = () => { R.dossierNAS = ''; DB.commit('Dossier NAS retiré'); App.render(); }; });
  } else if (s === 'pointage') {
    corps = reglagesPointage(R);
  } else if (s === 'connexions') {
    const E = R.dernierExportEverwin || {};
    corps = `<div class="card"><h2>Passerelle Everwin</h2><p class="mut small">Échange par fichiers CSV (séparateur point-virgule) avec l'ERP du groupe : Everwin › Imports/Exports › Import manuel. Les codes clients sont créés automatiquement s'ils manquent.</p>
<div class="grid g2 mt"><div><h3>Exporter vers Everwin</h3>${[['articles', 'Articles (' + DB.d.articles.length + ')'], ['clients', 'Clients (' + DB.d.clients.length + ')'], ['affaires', 'Affaires (' + DB.d.affaires.length + ')'], ['factures', 'Factures émises (' + DB.d.factures.filter(f => f.statut !== 'Brouillon').length + ')']].map(([k, l]) => `<div class="setrow"><div class="tx"><b>${l}</b><span>${E[k] ? 'Dernier export le ' + fmtD(E[k]) : 'Jamais exporté'}</span></div><button class="btn" data-exe="${k}">Exporter</button></div>`).join('')}</div>
<div><h3>Importer depuis Everwin</h3>${[['articles', 'Articles', 'Colonnes : Code ; Libellé ; Unité ; Prix ; Famille'], ['clients', 'Clients', 'Colonnes : Code ; Raison sociale ; Adresse ; CP ; Ville ; Téléphone ; E-mail ; SIRET']].map(([k, l, d]) => `<div class="setrow"><div class="tx"><b>${l}</b><span>${d}</span></div><button class="btn" data-ime="${k}">Importer</button></div>`).join('')}</div></div></div>
<div class="card"><h2>Comptabilité</h2><div class="setrow"><div class="tx"><b>Journal des ventes</b><span>Écritures par facture : client, ventes par taux, TVA collectée</span></div><button class="btn" onclick="exportJournalVentes()">Exporter</button></div><div class="setrow"><div class="tx"><b>Journal des achats</b><span>Factures fournisseurs par catégorie et affaire</span></div><button class="btn" onclick="exportJournalAchats()">Exporter</button></div></div>
<div class="card"><h2>Relais</h2><p class="small">Roseau Gestion est déclaré dans le fichier <span class="mono">relais.json</span> du dépôt <span class="mono">github.com/${APP.depot}</span> : Relais détecte et distribue ses mises à jour. Version installée : <b>${APP.version}</b>.</p></div>`;
    App.apres(() => { $$('[data-exe]').forEach(b => b.onclick = () => { exportEverwin(b.dataset.exe); App.render(); }); $$('[data-ime]').forEach(b => b.onclick = () => importEverwin(b.dataset.ime)); });
  } else corps = reglagesV1([s]).corps || '';
  App.apres(() => $$('[data-sw]').forEach(b => b.onclick = () => { const k = b.dataset.sw; setPath(R, k, !getPath(R, k)); DB.commit('Réglage ' + k); App.render(); }));
  return { titre: 'Réglages', html: `<div class="head"><div><h1>Réglages</h1></div><div class="actions"><input type="search" id="regQ" placeholder="Chercher un réglage (TVA, logo, retenue…)" style="width:300px"></div></div>
<div class="grid" style="grid-template-columns:230px minmax(0,1fr);gap:20px;align-items:start"><nav class="set-nav" aria-label="Rubriques des réglages">${SECTIONS_REG.map(([k, l, d]) => `<a href="#/reglages/${k}" class="${k === s ? 'on' : ''}" data-regs="${esc(norm(l + ' ' + d))}">${esc(l)}<small>${esc(d)}</small></a>`).join('')}</nav><div>${corps}</div></div>`,
    apres: () => { const q = $('#regQ'); q.oninput = () => { const v = norm(q.value); const mots = { tva: 'calcul', logo: 'entreprise', retenue: 'calcul', siret: 'entreprise', iban: 'entreprise', gemini: 'ia', mot: 'utilisateurs', nas: 'donnees', everwin: 'connexions', index: 'index', relance: 'automatismes', couleur: 'apparence', theme: 'apparence', sombre: 'apparence', numero: 'numerotation', email: 'documents', 'e-mail': 'documents' }; $$('[data-regs]').forEach(a => { const k = a.getAttribute('href').split('/').pop(); const ok = !v || a.dataset.regs.includes(v) || Object.entries(mots).some(([m, s2]) => s2 === k && m.startsWith(v)); a.style.display = ok ? '' : 'none'; }); }; q.onkeydown = e => { if (e.key === 'Enter') { const a = $$('[data-regs]').find(x => x.style.display !== 'none'); if (a) location.hash = a.getAttribute('href'); } }; }
  };
};
