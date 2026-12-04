/* Roseau Gestion — facturation : acomptes, situations, factures, avoirs, paiements, relances */
'use strict';
const TYPES_FAC = { facture: 'Facture', acompte: 'Acompte', situation: 'Situation', avoir: 'Avoir' };
function tableauFactures(rows, id) {
  return tableau({ id, rows, onRow: f => Panneau.ouvrir('facture', f.id), onDbl: f => location.hash = '#/factures/' + f.id, cols: [
    { l: 'N°', v: f => f.numero || '', h: f => f.numero ? `<span class="mono">${esc(f.numero)}</span>` : '<span class="mut">Brouillon</span>' },
    { l: 'Type', v: f => f.type, h: f => esc(TYPES_FAC[f.type]) + (f.type === 'situation' ? ' n° ' + f.situationN : '') },
    { l: 'Date', v: f => f.date, h: f => fmtD(f.date) }, { l: 'Client', v: f => nomDe('clients', f.clientId), h: f => `${esc(nomDe('clients', f.clientId))}<div class="mut small">${esc(byId('affaires', f.affaireId)?.nom || f.objet || '')}</div>` },
    { l: 'HT', num: 1, v: f => totauxFacture(f).ht, h: f => (f.type === 'avoir' ? '− ' : '') + fmtE(totauxFacture(f).ht) },
    { l: 'Net à payer', num: 1, v: f => totauxFacture(f).net, h: f => '<b>' + (f.type === 'avoir' ? '− ' : '') + fmtE(totauxFacture(f).net) + '</b>' },
    { l: 'Reste dû', num: 1, v: f => f.type === 'avoir' ? 0 : resteFacture(f), h: f => f.type === 'avoir' || f.statut === 'Brouillon' ? '' : fmtE(resteFacture(f)) },
    { l: 'Échéance', v: f => f.echeance || '', h: f => fmtD(f.echeance) }, { l: 'État', v: f => etatPaiement(f), h: f => pillPaiement(etatPaiement(f)) }
  ], vide: 'Aucune facture' });
}
function nouvelleFacture(type, affaireId) {
  const a = byId('affaires', affaireId); const dv = devisAccepte(affaireId); const R = DB.d.reglages; const c = byId('clients', a?.clientId);
  const delai = num(c?.delaiPaiement || R.delaiPaiement);
  const f = { id: uid(), type, affaireId: affaireId || '', devisId: dv?.id || '', clientId: a?.clientId || '', date: today(), echeance: addDays(today(), delai), statut: 'Brouillon', objet: a?.nom || '', lignes: [], paiements: [], relances: [], retenue: !!a?.retenue, tauxRetenue: R.tauxRetenue, autoliquidation: a?.autoliquidation };
  if (type === 'situation') {
    if (!dv) return toast('Il faut un devis accepté pour établir une situation', 'bad');
    const sits = DB.d.factures.filter(x => x.type === 'situation' && x.devisId === dv.id && x.statut !== 'Annulée');
    f.situationN = sits.length + 1; const der = sits.sort((x, y) => y.situationN - x.situationN)[0];
    f.avancements = clone(der?.avancements || {}); f.periode = new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    f.objet = (a?.nom || '') + ' — situation n° ' + f.situationN;
  }
  if (type === 'acompte') { const ht = dv ? totauxDevis(dv).ht : 0; const pc = num(dv?.acompte || R.acompteDefaut); f.objet = 'Acompte à la commande'; f.lignes = [{ id: uid(), type: 'ligne', designation: `Acompte de ${fmtN(pc)} % ${dv ? 'sur devis ' + dv.numero + ' du ' + fmtD(dv.date) : ''}`, unite: 'ft', qte: 1, pu: r2(ht * pc / 100), tva: dv ? (Object.keys(totauxDevis(dv).tva)[0] ?? R.tvaDefaut) : R.tvaDefaut }]; f.echeance = today(); }
  if (type === 'facture') { const dejaSit = DB.d.factures.some(x => x.type === 'situation' && x.affaireId === affaireId && x.statut !== 'Annulée'); if (dv && !dejaSit) { f.lignes = lignesFactureDepuisDevis(dv); f.deduireAcompte = DB.d.factures.some(x => x.type === 'acompte' && x.affaireId === affaireId && x.statut !== 'Brouillon'); f.objet = 'Facture de fin de travaux — ' + (a?.nom || ''); } else f.lignes = [{ id: uid(), type: 'ligne', designation: '', unite: 'u', qte: 1, pu: 0, tva: R.tvaDefaut }]; }
  if (type === 'avoir') { f.lignes = [{ id: uid(), type: 'ligne', designation: '', unite: 'u', qte: 1, pu: 0, tva: R.tvaDefaut }]; f.retenue = false; }
  DB.add('factures', f, TYPES_FAC[type].toLowerCase()); location.hash = '#/factures/' + f.id;
}
function nouvelleFactureLibre() {
  const fl = [{ k: 'type', l: 'Type', t: 'select', vide: false, opts: Object.entries(TYPES_FAC).map(([k, v]) => [k, v]), w: 4 }, { k: 'affaireId', l: 'Affaire', t: 'select', opts: () => optsAffaires(), w: 8 }, { k: 'clientId', l: 'Ou client seul (facture hors affaire)', t: 'select', opts: optsClients, w: 12 }];
  modal({ titre: 'Nouvelle facture', corps: formHTML(fl, { type: 'facture' }), boutons: [{ t: 'Annuler' }, { t: 'Créer', cls: 'pri', f: el => { const r = lireForm(el, fl); if (!r.affaireId && !r.clientId) { toast('Choisissez une affaire ou un client', 'bad'); return false; } if (r.affaireId) nouvelleFacture(r.type, r.affaireId); else { nouvelleFacture(r.type, ''); const f = DB.d.factures.at(-1); f.clientId = r.clientId; f.echeance = addDays(today(), num(byId('clients', r.clientId)?.delaiPaiement || DB.d.reglages.delaiPaiement)); DB.upd('factures', f); App.render(); } } }] });
}

V.factures = p => {
  if (p[0]) return editeurFacture(byId('factures', p[0]));
  const st = V.factures.f || (V.factures.f = { q: '', e: '', t: '', an: today().slice(0, 4) });
  const rows = DB.d.factures.filter(f => (!st.t || f.type === st.t) && (!st.e || etatPaiement(f) === st.e) && (!st.an || (f.date || '').startsWith(st.an)) && (!st.q || norm([f.numero, f.objet, nomDe('clients', f.clientId), nomDe('affaires', f.affaireId)].join(' ')).includes(norm(st.q)))).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.numero || '').localeCompare(a.numero || ''));
  const ans = [...new Set(DB.d.factures.map(f => (f.date || '').slice(0, 4)))].sort().reverse();
  App.apres(() => { $('#fq').oninput = debounce(e => { st.q = e.target.value; App.render(); setTimeout(() => { const i = $('#fq'); i.focus(); i.setSelectionRange(99, 99); }); }, 250); ['ft', 'fe', 'fa'].forEach((k, i) => $('#' + k).onchange = e => { st[['t', 'e', 'an'][i]] = e.target.value; App.render(); }); $('#exp').onclick = () => exportExcel('Factures-' + today(), [{ nom: 'Factures', entetes: ['Numéro', 'Type', 'Date', 'Échéance', 'Client', 'Affaire', 'HT', 'TVA', 'TTC', 'Retenue', 'Net', 'Payé', 'Reste', 'État'], lignes: rows.map(f => { const t = totauxFacture(f); const s = f.type === 'avoir' ? -1 : 1; return [f.numero || 'Brouillon', TYPES_FAC[f.type], fmtD(f.date), fmtD(f.echeance), nomDe('clients', f.clientId), byId('affaires', f.affaireId)?.numero || '', s * t.ht, s * t.totalTVA, s * t.ttc, t.retenue, s * t.net, payeFacture(f), f.type === 'avoir' ? 0 : resteFacture(f), etatPaiement(f)]; }) }]); });
  const em = rows.filter(f => f.statut !== 'Brouillon');
  return { titre: 'Factures', html: `<div class="head"><div><h1>Factures</h1><div class="sub">${em.length} émise(s) · ${fmtE0(sum(em.filter(f => f.type !== 'acompte'), f => (f.type === 'avoir' ? -1 : 1) * totauxFacture(f).ht))} HT facturés (hors acomptes)</div></div><div class="actions"><button class="btn" id="exp">Exporter Excel</button>${lectureSeule() ? '' : '<button class="btn pri" onclick="nouvelleFactureLibre()">+ Nouvelle facture</button>'}</div></div>
<div class="toolbar"><input type="search" id="fq" placeholder="Filtrer…" value="${esc(st.q)}"><select id="ft"><option value="">Tous types</option>${Object.entries(TYPES_FAC).map(([k, v]) => `<option value="${k}" ${st.t === k ? 'selected' : ''}>${v}</option>`).join('')}</select><select id="fe"><option value="">Tous états</option>${['Brouillon', 'Émise', 'Payée partiellement', 'En retard', 'Payée', 'Avoir'].map(s => `<option ${st.e === s ? 'selected' : ''}>${s}</option>`).join('')}</select><select id="fa"><option value="">Toutes années</option>${ans.map(a => `<option ${st.an === a ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
${tableauFactures(rows, 'tbFac')}` };
};

function editeurFacture(f) {
  if (!f) return { titre: 'Introuvable', html: '<div class="empty">Facture introuvable.</div>' };
  const brouillon = f.statut === 'Brouillon' && !lectureSeule(); const t = totauxFacture(f); const a = byId('affaires', f.affaireId);
  const titre = TYPES_FAC[f.type] + (f.type === 'situation' ? ' n° ' + f.situationN : '');
  const F = [{ k: 'objet', l: 'Objet', w: 6 }, { k: 'date', l: 'Date', t: 'date', w: 2 }, { k: 'echeance', l: 'Échéance', t: 'date', w: 2 }, { k: 'periode', l: 'Période', w: 2 },
    ...(f.type !== 'acompte' && f.type !== 'avoir' ? [{ k: 'retenue', l: 'Retenue de garantie', t: 'check', w: 3 }, { k: 'tauxRetenue', l: 'Taux retenue (%)', t: 'number', w: 2 }] : []),
    ...(f.type === 'facture' ? [{ k: 'deduireAcompte', l: 'Déduire les acomptes versés', t: 'check', w: 3 }] : []), ...(f.type === 'situation' ? [{ k: 'deduireAcompte', l: 'Déduire l\'acompte au prorata', t: 'check', w: 3, def: true }] : []),
    { k: 'autoliquidation', l: 'Autoliquidation TVA', t: 'check', w: 3 }, ...(f.type === 'situation' && a?.revision?.actif ? [{ k: 'moisIndex', l: 'Mois d\'index de révision', t: 'month', w: 3 }] : []), ...(f.type === 'avoir' ? [{ k: 'factureOrigineId', l: 'Facture d\'origine', t: 'select', opts: () => DB.d.factures.filter(x => x.clientId === f.clientId && x.type !== 'avoir' && x.statut !== 'Brouillon').map(x => [x.id, x.numero]), w: 4 }] : []),
    { k: 'notes', l: 'Mention complémentaire', t: 'textarea', w: 12 }];
  if (f.type === 'situation' && f.deduireAcompte === undefined) f.deduireAcompte = true;
  let corpsLignes = '';
  if (f.type === 'situation') {
    const d = byId('devis', f.devisId); const prec = cumulsPrecedents(f); const n = numerosDevis(d);
    corpsLignes = `<div class="toolbar">${brouillon ? '<span>Appliquer à tout :</span><input id="pcAll" class="num" style="width:80px" placeholder="%"><button class="btn sm" id="pcGo">Appliquer</button><span class="mut small">Saisissez le pourcentage CUMULÉ réalisé à ce jour pour chaque ligne.</span>' : ''}</div>
<div class="tw"><table class="t"><thead><tr><th>N°</th><th>Désignation</th><th class="num">Marché HT</th><th class="num">Précédent</th><th class="num" style="width:110px">% cumulé</th><th class="num">Cumul HT</th><th class="num">Période HT</th></tr></thead><tbody>
${d.lots.map(lot => `<tr><td colspan="7" style="background:var(--accbg);font-weight:600">${n[lot.id]} ${esc(lot.titre)} ${brouillon ? `<span class="right small" style="float:right">lot à <input data-lotpc="${lot.id}" class="num" style="width:60px;padding:2px 4px" placeholder="%"> %</span>` : ''}</td></tr>${lot.lignes.filter(l => l.type === 'ouvrage').map(l => { const L = t.lignes.find(x => x.id === l.id); return `<tr><td class="mono small">${n[l.id]}</td><td>${esc(l.designation)}</td><td class="num">${fmtE(L.marche)}</td><td class="num mut">${fmtP(num(prec.avanc[l.id]), 0)}</td><td>${brouillon ? `<input class="num" data-pc="${l.id}" value="${fmtN(num(f.avancements[l.id]))}">` : `<div class="num">${fmtP(L.pc, 0)}</div>`}</td><td class="num">${fmtE(L.cumul)}</td><td class="num"><b>${fmtE(L.periode)}</b></td></tr>`; }).join('')}`).join('')}
</tbody><tfoot><tr><td></td><td>Total</td><td class="num">${fmtE(t.marcheHT)}</td><td></td><td class="num">${fmtP(t.avancementGlobal)}</td><td class="num">${fmtE(t.travauxCumul)}</td><td class="num">${fmtE(t.travauxPeriode)}</td></tr></tfoot></table></div>`;
  } else {
    corpsLignes = `<div class="tw"><table class="t"><thead><tr><th>Désignation</th><th style="width:70px">Unité</th><th class="num" style="width:90px">Quantité</th><th class="num" style="width:110px">P.U. HT</th><th style="width:76px">TVA</th><th class="num" style="width:120px">Montant HT</th><th style="width:30px"></th></tr></thead><tbody>
${f.lignes.map((l, i) => l.type === 'texte' ? `<tr><td colspan="6">${brouillon ? `<input data-fl="${i}" data-ff="designation" value="${esc(l.designation)}" style="font-weight:600">` : `<b>${esc(l.designation)}</b>`}</td><td>${brouillon ? `<span class="dv-ico" data-fdel="${i}">×</span>` : ''}</td></tr>` : `<tr><td>${brouillon ? `<input data-fl="${i}" data-ff="designation" value="${esc(l.designation)}">` : esc(l.designation)}</td><td>${brouillon ? `<select data-fl="${i}" data-ff="unite">${UNITES.map(u => `<option ${u === l.unite ? 'selected' : ''}>${u}</option>`).join('')}</select>` : esc(l.unite)}</td>
<td>${brouillon ? `<input class="num" data-fl="${i}" data-ff="qte" value="${fmtN(l.qte)}">` : `<div class="num">${fmtN(l.qte)}</div>`}</td><td>${brouillon ? `<input class="num" data-fl="${i}" data-ff="pu" value="${nf2.format(num(l.pu))}">` : `<div class="num">${fmtE(l.pu)}</div>`}</td>
<td>${brouillon ? `<select data-fl="${i}" data-ff="tva">${TVA_TAUX.map(x => `<option value="${x}" ${num(l.tva) === x ? 'selected' : ''}>${String(x).replace('.', ',')} %</option>`).join('')}</select>` : fmtP(l.tva, 1)}</td><td class="num"><b>${fmtE(num(l.qte) * num(l.pu))}</b></td><td>${brouillon ? `<span class="dv-ico" data-fdel="${i}">×</span>` : ''}</td></tr>`).join('')}
</tbody></table></div>${brouillon ? `<div class="actions mt"><button class="btn sm" id="addFL">+ Ligne</button><button class="btn sm ghost" id="addFT">+ Titre</button>${f.devisId && f.type !== 'acompte' ? '<button class="btn sm" id="fromDv">Reprendre les lignes du devis</button>' : ''}${f.type === 'acompte' && f.devisId ? '<span class="small mut">Acompte en % du devis : </span><input id="acPc" class="num" style="width:70px"><button class="btn sm" id="acGo">Calculer</button>' : ''}</div>` : ''}`;
  }
  const recap = `<div class="card dv-side"><h2>Montants</h2>${f.type === 'situation' ? `<div class="sum-row small"><span>Travaux cumulés</span><span>${fmtE(t.travauxCumul)}</span></div><div class="sum-row small"><span>Situations précédentes</span><span>− ${fmtE(t.travauxPrec)}</span></div><div class="sum-row small"><span>Avancement global</span><span>${fmtP(t.avancementGlobal)}</span></div>` : ''}
${t.revision ? `<div class="sum-row small"><span>Révision ${esc(t.revisionInfo.index)} (coef. ${fmtN(r2(t.revisionInfo.k * 10000) / 10000)})</span><span>${fmtE(t.revision)}</span></div>` : ''}<div class="sum-row"><span>Total HT</span><span>${fmtE(t.ht)}</span></div>${Object.entries(t.tva).map(([k, v]) => `<div class="sum-row small"><span>TVA ${String(k).replace('.', ',')} % sur ${fmtE(v.base)}</span><span>${fmtE(v.montant)}</span></div>`).join('')}<div class="sum-row"><span>Total TTC</span><span>${fmtE(t.ttc)}</span></div>
${t.deductionAcompteTTC ? `<div class="sum-row"><span>Déduction acompte</span><span>− ${fmtE(t.deductionAcompteTTC)}</span></div>` : ''}${t.retenue ? `<div class="sum-row"><span>Retenue de garantie</span><span>− ${fmtE(t.retenue)}</span></div>` : ''}
<div class="sum-row big"><span>${f.type === 'avoir' ? 'Avoir' : 'Net à payer'}</span><span>${fmtE(t.net)}</span></div>
${f.statut !== 'Brouillon' && f.type !== 'avoir' ? `<div class="sum-row mt"><span>Déjà payé</span><span>${fmtE(payeFacture(f))}</span></div><div class="sum-row"><span><b>Reste dû</b></span><span><b>${fmtE(resteFacture(f))}</b></span></div><div class="mt">${pillPaiement(etatPaiement(f))}</div>` : ''}
${f.statut !== 'Brouillon' ? `<p class="small mut mt">Émise le ${esc(new Date(f.emiseLe || f.date).toLocaleDateString('fr-FR'))}. Montants figés : toute correction passe par un avoir.</p>` : ''}</div>`;
  let suivi = '';
  if (f.statut !== 'Brouillon' && f.type !== 'avoir') {
    suivi = `<div class="grid g2 mt"><div class="card"><h2>Paiements</h2>${tableau({ id: 'tbPay', rows: f.paiements || [], cols: [{ l: 'Date', v: p => p.date, h: p => fmtD(p.date) }, { l: 'Mode', v: p => p.mode }, { l: 'Référence', v: p => p.ref || '' }, { l: 'Montant', num: 1, v: p => num(p.montant), h: p => fmtE(p.montant) }, { l: '', v: () => '', h: p => lectureSeule() ? '' : `<span class="dv-ico" data-pdel="${p.id}">×</span>` }], vide: 'Aucun paiement' })}${lectureSeule() || !peut('factures') ? '' : '<div class="actions mt"><button class="btn pri" id="addPay">+ Enregistrer un paiement</button></div>'}</div>
<div class="card"><h2>Relances</h2>${(f.relances || []).map(r => `<div class="sum-row small"><span>${fmtD(r.date)} — niveau ${r.niveau}${r.niveau === 3 ? ' (mise en demeure)' : ''}</span></div>`).join('') || '<p class="mut small">Aucune relance</p>'}${resteFacture(f) > 0 && !lectureSeule() ? `<div class="actions mt">${[1, 2, 3].map(n => `<button class="btn sm" data-rel="${n}">${n === 3 ? 'Mise en demeure' : 'Relance ' + n}</button>`).join('')}</div>` : ''}</div></div>`;
  }
  return {
    titre: f.numero || 'Brouillon', crumbs: [['#/factures', 'Factures'], a ? ['#/affaires/' + a.id + '/facturation', a.numero] : null, [null, f.numero || 'Brouillon']].filter(Boolean),
    html: `<div class="head"><div><h1>${esc(titre)} ${f.numero ? '<span class="mono">' + esc(f.numero) + '</span>' : '<span class="mut">(brouillon)</span>'}</h1><div class="sub">${esc(nomDe('clients', f.clientId))}${a ? ` · <a href="#/affaires/${a.id}">${esc(a.nom)}</a>` : ''} · ${pillPaiement(etatPaiement(f))}</div></div>
<div class="actions"><button class="btn" onclick="imprimer(Docs.facture(byId('factures','${f.id}')),'${esc(f.numero || 'Brouillon')}.pdf')">${f.statut === 'Brouillon' ? 'Aperçu PDF' : 'PDF'}</button>${brouillon ? `<button class="btn danger" id="delF">Supprimer le brouillon</button><button class="btn pri" id="emettre">Émettre la facture</button>` : ''}${f.statut !== 'Brouillon' && !lectureSeule() ? `<button class="btn" onclick="envoyerParMail('facture','${f.id}')">Envoyer${f.envoi ? ' (envoyée le ' + fmtD(f.envoi.date) + ')' : ''}</button>` : ''}${f.statut !== 'Brouillon' && f.type !== 'avoir' && !lectureSeule() ? `<button class="btn" id="mkAvoir">Créer un avoir</button>` : ''}</div></div>
${brouillon ? `<div class="card mb"><div id="fF">${formHTML(F, f)}</div></div>` : `<div class="card mb"><dl class="dl"><dt>Date / échéance</dt><dd>${fmtD(f.date)} → ${fmtD(f.echeance)}</dd><dt>Objet</dt><dd>${esc(f.objet || '')}</dd>${f.periode ? `<dt>Période</dt><dd>${esc(f.periode)}</dd>` : ''}</dl></div>`}
<div class="dv-wrap"><div>${corpsLignes}</div>${recap}</div>${suivi}`,
    apres: () => brancherFacture(f, brouillon, F)
  };
}
function brancherFacture(f, brouillon, F) {
  const save = (render = true) => { DB.upd('factures', f, 'facture'); if (render) setTimeout(() => { const y = $('#view').scrollTop; App.render(); $('#view').scrollTop = y; }, 0); };
  if (brouillon) {
    $('#fF').addEventListener('change', () => { lireForm($('#fF'), F, f); save(); });
    $$('[data-pc]').forEach(i => i.onchange = () => { f.avancements[i.dataset.pc] = Math.max(0, Math.min(100, num(i.value))); save(); });
    $$('[data-lotpc]').forEach(i => i.onchange = () => { const d = byId('devis', f.devisId); d.lots.find(l => l.id === i.dataset.lotpc).lignes.forEach(l => { if (l.type === 'ouvrage') f.avancements[l.id] = Math.max(0, Math.min(100, num(i.value))); }); save(); });
    const pg = $('#pcGo'); if (pg) pg.onclick = () => { const v = Math.max(0, Math.min(100, num($('#pcAll').value))); byId('devis', f.devisId).lots.forEach(lot => lot.lignes.forEach(l => { if (l.type === 'ouvrage') f.avancements[l.id] = v; })); save(); };
    $$('[data-fl]').forEach(i => i.onchange = () => { const l = f.lignes[+i.dataset.fl]; const k = i.dataset.ff; l[k] = ['qte', 'pu', 'tva'].includes(k) ? num(i.value) : i.value; save(['qte', 'pu', 'tva'].includes(k)); });
    $$('[data-fdel]').forEach(x => x.onclick = () => { f.lignes.splice(+x.dataset.fdel, 1); save(); });
    const al = $('#addFL'); if (al) al.onclick = () => { f.lignes.push({ id: uid(), type: 'ligne', designation: '', unite: 'u', qte: 1, pu: 0, tva: DB.d.reglages.tvaDefaut }); save(); };
    const at = $('#addFT'); if (at) at.onclick = () => { f.lignes.push({ id: uid(), type: 'texte', designation: '' }); save(); };
    const fd = $('#fromDv'); if (fd) fd.onclick = () => { f.lignes = lignesFactureDepuisDevis(byId('devis', f.devisId)); save(); };
    const ag = $('#acGo'); if (ag) ag.onclick = () => { const pc = num($('#acPc').value); const dv = byId('devis', f.devisId); f.lignes = [{ id: uid(), type: 'ligne', designation: `Acompte de ${fmtN(pc)} % sur devis ${dv.numero} du ${fmtD(dv.date)}`, unite: 'ft', qte: 1, pu: r2(totauxDevis(dv).ht * pc / 100), tva: num(Object.keys(totauxDevis(dv).tva)[0] ?? 20) }]; save(); };
    $('#delF').onclick = async () => { if (!(await confirmer('Supprimer ce brouillon ?'))) return; const c = DB.d.contrats.find(c => c.passages?.some(p => p.factureId === f.id)); if (c) c.passages.forEach(p => { if (p.factureId === f.id) p.factureId = ''; }); DB.del('factures', f.id, 'facture brouillon'); location.hash = '#/factures'; };
    $('#emettre').onclick = async () => {
      const t = totauxFacture(f);
      if (!f.clientId) return toast('Aucun client', 'bad');
      if (t.ht === 0 && f.type !== 'situation') return toast('Montant nul : rien à facturer', 'bad');
      if (f.type === 'situation' && t.travauxPeriode <= 0) return toast('Aucun avancement nouveau sur cette situation', 'bad');
      if (!(await confirmer(`Émettre ${TYPES_FAC[f.type].toLowerCase()} pour ${fmtE(t.net)} ? Un numéro définitif sera attribué et les montants ne pourront plus être modifiés (correction par avoir uniquement).`, 'Émettre la facture'))) return;
      emettreFacture(f); toast('Facture ' + f.numero + ' émise', 'ok'); App.render();
    };
  }
  const ap = $('#addPay'); if (ap) ap.onclick = () => { const fl = [{ k: 'date', l: 'Date', t: 'date', w: 4 }, { k: 'montant', l: 'Montant reçu (€)', t: 'number', w: 4 }, { k: 'mode', l: 'Mode', t: 'select', vide: false, opts: ['Virement', 'Chèque', 'Mandat administratif', 'Carte', 'Espèces', 'Prélèvement', 'Compensation'], w: 4 }, { k: 'ref', l: 'Référence (n° chèque, virement…)', w: 12 }]; modal({ titre: 'Paiement reçu', corps: formHTML(fl, { date: today(), montant: resteFacture(f), mode: 'Virement' }), boutons: [{ t: 'Annuler' }, { t: 'Enregistrer', cls: 'pri', f: el => { const r = lireForm(el, fl); if (!num(r.montant)) return false; (f.paiements = f.paiements || []).push({ id: uid(), ...r }); f.statut = etatPaiement(f) === 'Payée' ? 'Payée' : 'Émise'; DB.upd('factures', f, 'paiement'); App.render(); } }] }); };
  $$('[data-pdel]').forEach(x => x.onclick = async () => { if (!(await confirmer('Supprimer ce paiement ?'))) return; f.paiements = f.paiements.filter(p => p.id !== x.dataset.pdel); f.statut = 'Émise'; save(); });
  $$('[data-rel]').forEach(x => x.onclick = () => { const n = +x.dataset.rel; (f.relances = f.relances || []).push({ date: today(), niveau: n }); DB.upd('factures', f, 'relance niveau ' + n); imprimer(Docs.relance(f, n), `Relance-${n}-${f.numero}.pdf`); App.render(); });
  const ma = $('#mkAvoir'); if (ma) ma.onclick = () => { const av = { id: uid(), type: 'avoir', affaireId: f.affaireId, devisId: f.devisId, clientId: f.clientId, date: today(), echeance: today(), statut: 'Brouillon', objet: 'Avoir sur facture ' + f.numero, factureOrigineId: f.id, lignes: [{ id: uid(), type: 'ligne', designation: 'Avoir sur facture ' + f.numero, unite: 'ft', qte: 1, pu: totauxFacture(f).ht, tva: num(Object.keys(totauxFacture(f).tva)[0] ?? 20) }], paiements: [], relances: [], autoliquidation: f.autoliquidation }; DB.add('factures', av, 'avoir'); location.hash = '#/factures/' + av.id; };
}

/* ---------- Paiements et relances ---------- */
V.paiements = () => {
  const em = DB.d.factures.filter(f => f.statut !== 'Brouillon' && f.type !== 'avoir' && resteFacture(f) > 0.009);
  const t = today(); const tr = [['À échoir', f => f.echeance >= t], ['0 à 30 j', f => f.echeance < t && daysBetween(f.echeance, t) <= 30], ['31 à 60 j', f => daysBetween(f.echeance, t) > 30 && daysBetween(f.echeance, t) <= 60], ['Plus de 60 j', f => daysBetween(f.echeance, t) > 60]];
  const rg = DB.d.affaires.map(a => ({ a, rg: sum(facturesAffaire(a.id), f => totauxFacture(f).retenue) })).filter(x => x.rg > 0 && !x.a.rgLiberee);
  return { titre: 'Paiements et relances', html: `<div class="head"><div><h1>Paiements et relances</h1><div class="sub">Balance âgée des créances clients</div></div></div>
<div class="grid g4">${tr.map(([l, fn]) => { const x = em.filter(fn); return kpi(l, fmtE0(sum(x, resteFacture)), x.length + ' facture(s)', l === 'Plus de 60 j' && x.length ? 'bad-t' : ''); }).join('')}</div>
<div class="card mt"><h2>Factures à encaisser</h2>${tableau({ id: 'tbEnc', rows: em.sort((a, b) => (a.echeance || '').localeCompare(b.echeance || '')), onRow: f => location.hash = '#/factures/' + f.id, cols: [{ l: 'Échéance', v: f => f.echeance, h: f => fmtD(f.echeance) + (f.echeance < t ? ` <span class="bad-t small">+${daysBetween(f.echeance, t)} j</span>` : '') }, { l: 'N°', v: f => f.numero }, { l: 'Client', v: f => nomDe('clients', f.clientId) }, { l: 'Net', num: 1, v: f => totauxFacture(f).net, h: f => fmtE(totauxFacture(f).net) }, { l: 'Reste dû', num: 1, v: resteFacture, h: f => '<b>' + fmtE(resteFacture(f)) + '</b>' }, { l: 'Relances', v: f => (f.relances || []).length, h: f => (f.relances || []).length ? 'niv. ' + f.relances.at(-1).niveau + ' le ' + fmtD(f.relances.at(-1).date) : '—' }, { l: 'À faire', v: () => '', h: f => { if (f.echeance >= t) return ''; const n = Math.min(3, ((f.relances || []).at(-1)?.niveau || 0) + 1); const der = (f.relances || []).at(-1); if (der && daysBetween(der.date, t) < 10) return '<span class="mut small">attendre</span>'; return `<span class="pill ${n === 3 ? 'bad' : 'warn'}">${n === 3 ? 'Mise en demeure' : 'Relance ' + n}</span>`; } }], vide: 'Aucune créance en cours' })}</div>
<div class="card mt"><h2>Retenues de garantie à récupérer</h2>${tableau({ id: 'tbRG', rows: rg, onRow: x => location.hash = '#/affaires/' + x.a.id + '/garantie', cols: [{ l: 'Affaire', v: x => x.a.nom }, { l: 'Réception', v: x => x.a.dateReception || '', h: x => fmtD(x.a.dateReception) || '<span class="mut">non réceptionné</span>' }, { l: 'Libérable le', v: x => x.a.dateReception ? addMonths(x.a.dateReception, 12) : '', h: x => x.a.dateReception ? fmtD(addMonths(x.a.dateReception, 12)) : '—' }, { l: 'Montant', num: 1, v: x => x.rg, h: x => fmtE(x.rg) }], vide: 'Aucune retenue en attente' })}</div>` };
};
