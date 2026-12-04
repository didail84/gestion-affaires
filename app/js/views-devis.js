/* Roseau Gestion — devis (éditeur détaillé) et bibliothèque d'ouvrages */
'use strict';
const TYPES_COMP = [['article', 'Fourniture'], ['mo', 'Main-d\'œuvre'], ['materiel', 'Matériel'], ['st', 'Sous-traitance'], ['divers', 'Divers']];

/* ---------- Éditeur de sous-détail (composants d'un ouvrage) ---------- */
function htmlComposants(comps, pre) {
  return `<table class="det-t"><thead><tr><th style="width:120px">Type</th><th>Référence / libellé</th><th style="width:80px" class="num">Quantité</th><th style="width:62px" class="num">Perte %</th><th style="width:90px" class="num">P.U. déboursé</th><th style="width:96px" class="num">Montant</th><th style="width:24px"></th></tr></thead><tbody>
${comps.map((c, i) => `<tr><td><select data-${pre}="${i}" data-cf="type">${TYPES_COMP.map(([k, l]) => `<option value="${k}" ${c.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
<td class="ac"><input data-${pre}="${i}" data-cf="lib" value="${esc(libComposant(c))}" placeholder="Tapez pour chercher…"></td>
<td><input class="num" data-${pre}="${i}" data-cf="qte" value="${fmtN(c.qte)}"></td><td><input class="num" data-${pre}="${i}" data-cf="perte" value="${c.perte ? fmtN(c.perte) : ''}" ${c.type === 'article' ? '' : 'disabled'}></td>
<td><input class="num" data-${pre}="${i}" data-cf="pu" value="${nf2.format(puComposant(c))}" title="${c.refId && !c.puFixe ? 'Prix de la fiche (modifier pour fixer un prix propre à cette ligne)' : ''}"></td>
<td class="num" data-${pre}m="${i}">${fmtE(num(c.qte) * (1 + num(c.perte) / 100) * puComposant(c))}</td><td><span class="dv-ico" data-${pre}del="${i}" title="Retirer">×</span></td></tr>`).join('')}
</tbody></table><div class="actions" style="margin-top:6px">${TYPES_COMP.map(([k, l]) => `<button class="btn sm" data-${pre}add="${k}">+ ${l}</button>`).join('')}</div>`;
}
function sourceComposant(type) {
  return q => {
    if (type === 'article') return DB.d.articles.filter(a => !q || norm(a.ref + ' ' + a.designation + ' ' + a.famille).includes(q)).map(a => ({ id: a.id, html: `<b>${esc(a.designation)}</b> <small>${esc(a.ref)} · ${fmtE(a.prixAchat)}/${esc(a.unite)} · ${esc(nomDe('fournisseurs', a.fournisseurId))}</small>` }));
    if (type === 'materiel') return DB.d.materiel.filter(m => !q || norm(m.nom).includes(q)).map(m => ({ id: m.id, html: `<b>${esc(m.nom)}</b> <small>${fmtE(m.coutHoraire)}/h</small>` }));
    if (type === 'mo') return [{ id: '', html: `<b>Taux moyen</b> <small>${fmtE(DB.d.reglages.tauxMO)}/h</small>` }, ...DB.d.salaries.filter(s => !q || norm(s.nom + ' ' + s.poste).includes(q)).map(s => ({ id: s.id, html: `<b>${esc(s.nom)}</b> <small>${esc(s.poste)} · ${fmtE(s.tauxHoraire)}/h</small>` }))];
    return [];
  };
}
/* Branche les événements ; onChange(structurel) est appelé après chaque modification */
function brancherComposants(root, comps, pre, onChange) {
  const sel = a => root.querySelectorAll(`[data-${pre}${a}]`);
  root.querySelectorAll(`[data-${pre}][data-cf]`).forEach(inp => {
    const i = +inp.getAttribute('data-' + pre); const c = comps[i]; const f = inp.dataset.cf;
    if (f === 'lib') {
      if (['article', 'materiel', 'mo'].includes(c.type)) autocomplete(inp, sourceComposant(c.type), it => { c.refId = it.id; delete c.libelle; c.puFixe = false; inp.value = libComposant(c); onChange(true); });
      inp.addEventListener('change', () => { if (!inp.isConnected) return; const ref = c.refId ? libComposant({ ...c, libelle: '' }) : ''; if (inp.value !== ref) { c.libelle = inp.value; if (!['mo'].includes(c.type)) { c.refId = c.type === 'article' || c.type === 'materiel' ? c.refId : ''; } } onChange(false); });
      return;
    }
    inp.addEventListener('change', () => {
      if (f === 'type') { c.type = inp.value; c.refId = ''; c.puFixe = false; onChange(true); return; }
      if (f === 'pu') { c.pu = num(inp.value); c.puFixe = true; }
      else c[f] = num(inp.value);
      const m = root.querySelector(`[data-${pre}m="${i}"]`); if (m) m.textContent = fmtE(num(c.qte) * (1 + num(c.perte) / 100) * puComposant(c));
      onChange(false);
    });
  });
  sel('del').forEach(x => x.onclick = () => { comps.splice(+x.getAttribute(`data-${pre}del`), 1); onChange(true); });
  sel('add').forEach(x => x.onclick = () => { comps.push({ id: uid(), type: x.getAttribute(`data-${pre}add`), refId: '', qte: 1, perte: 0, pu: x.getAttribute(`data-${pre}add`) === 'mo' ? '' : 0 }); onChange(true); });
}

/* ---------- Liste des devis ---------- */
V.devis = p => {
  if (p[0]) return editeurDevis(byId('devis', p[0]));
  const st = V.devis.f || (V.devis.f = { q: '', s: '' });
  const rows = DB.d.devis.filter(d => (!st.s || d.statut === st.s) && (!st.q || norm([d.numero, d.objet, nomDe('affaires', d.affaireId), nomDe('clients', d.clientId)].join(' ')).includes(norm(st.q)))).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  App.apres(() => { $('#fq').oninput = debounce(e => { st.q = e.target.value; App.render(); setTimeout(() => { const i = $('#fq'); i.focus(); i.setSelectionRange(99, 99); }); }, 250); $('#fs').onchange = e => { st.s = e.target.value; App.render(); }; $('#exp').onclick = () => exportExcel('Devis-' + today(), [{ nom: 'Devis', entetes: ['Numéro', 'Indice', 'Date', 'Affaire', 'Client', 'Statut', 'Déboursé sec', 'HT', 'TTC', 'Marge %'], lignes: rows.map(d => { const t = totauxDevis(d); return [d.numero, d.indice, fmtD(d.date), nomDe('affaires', d.affaireId), nomDe('clients', d.clientId), d.statut, t.ds.total, t.ht, t.ttc, t.tauxMarge]; }) }]); });
  return { titre: 'Devis', html: `<div class="head"><div><h1>Devis</h1><div class="sub">${rows.length} devis · ${fmtE0(sum(rows, d => totauxDevis(d).ht))} HT</div></div><div class="actions"><button class="btn" id="exp">Exporter Excel</button>${lectureSeule() ? '' : '<button class="btn pri" onclick="nouveauDevisRapide()">+ Nouveau devis</button>'}</div></div>
<div class="toolbar"><input type="search" id="fq" placeholder="Filtrer…" value="${esc(st.q)}"><select id="fs"><option value="">Tous statuts</option>${['Brouillon', 'Envoyé', 'Accepté', 'Refusé', 'Remplacé'].map(s => `<option ${st.s === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
${tableau({ id: 'tbDv', rows, onRow: d => Panneau.ouvrir('devis', d.id), onDbl: d => location.hash = '#/devis/' + d.id, cols: [{ l: 'N°', v: d => d.numero, h: d => `<span class="mono">${esc(d.numero)}</span> <span class="mut small">ind. ${esc(d.indice || 'A')}</span>` }, { l: 'Date', v: d => d.date, h: d => fmtD(d.date) }, { l: 'Objet', v: d => d.objet, h: d => `<b>${esc(d.objet)}</b><div class="mut small">${esc(nomDe('clients', d.clientId))}</div>` }, { l: 'Statut', v: d => d.statut, h: d => pillStatutDevis(d.statut) }, { l: 'Déboursé', num: 1, v: d => totauxDevis(d).ds.total, h: d => fmtE0(totauxDevis(d).ds.total) }, { l: 'Total HT', num: 1, v: d => totauxDevis(d).ht, h: d => '<b>' + fmtE(totauxDevis(d).ht) + '</b>' }, { l: 'Marge', num: 1, v: d => totauxDevis(d).tauxMarge, h: d => { const m = totauxDevis(d).tauxMarge; return `<span class="${m < num(DB.d.reglages.seuilMarge) ? 'bad-t' : 'ok-t'}">${fmtP(m)}</span>`; } }] })}` };
};

function dupliquerDevis(d, nouvelIndice) {
  const n = clone(d); n.id = uid(); n.date = today(); n.statut = 'Brouillon'; n.relances = []; n.signature = '';
  n.lots.forEach(l => { l.id = uid(); l.lignes.forEach(x => x.id = uid()); });
  if (nouvelIndice) { const fr = DB.d.devis.filter(x => x.numero === d.numero); n.indice = String.fromCharCode(65 + fr.length); d.statut = d.statut === 'Accepté' ? d.statut : 'Remplacé'; }
  else { n.numero = prochainNumero('Devis'); n.indice = 'A'; }
  DB.add('devis', n, 'devis'); location.hash = '#/devis/' + n.id; toast(nouvelIndice ? 'Nouvel indice ' + n.indice + ' créé' : 'Devis dupliqué', 'ok');
}

/* ---------- Éditeur de devis ---------- */
const DEVIS_UI = { ouverts: new Set() };
function editeurDevis(d) {
  if (!d) return { titre: 'Introuvable', html: '<div class="empty">Devis introuvable.</div>' };
  const af = byId('affaires', d.affaireId); const fige = ['Accepté', 'Remplacé'].includes(d.statut) || lectureSeule();
  const t = totauxDevis(d); const n = numerosDevis(d); const R = DB.d.reglages;
  const ligneHTML = (lot, l, li) => {
    if (l.type === 'texte') return `<tr class="dv-txt" data-row="${l.id}"><td class="dv-num"></td><td colspan="8"><input data-l="${l.id}" data-f="designation" value="${esc(l.designation)}" placeholder="Texte libre, commentaire…" ${fige ? 'disabled' : ''}></td><td class="dv-act">${fige ? '' : actionsLigne(lot, l)}</td></tr>`;
    const tl = t.lignes[l.id]; const ouvert = DEVIS_UI.ouverts.has(l.id);
    const coef = tl.dsU ? tl.pu / tl.dsU : 0; const alerteCoef = tl.dsU && (coef < 1 || (l.prixManuel && Math.abs(coef - coefDevis(d)) / coefDevis(d) > 0.25));
    return `<tr data-row="${l.id}"><td class="dv-num"><span class="dv-ico" data-tog="${l.id}" title="Afficher le sous-détail">${ouvert ? '▾' : '▸'}</span>${n[l.id]}</td>
<td class="ac"><input data-l="${l.id}" data-f="designation" value="${esc(l.designation)}" placeholder="Tapez un code ou un mot : ouvrage de la bibliothèque…" ${fige ? 'disabled' : ''}>${l.ia ? '<span class="flag" title="' + esc(l.noteIA || '') + '">IA</span>' : ''}${!tl.dsU ? '<span class="flag">sans déboursé</span>' : ''}</td>
<td style="width:66px"><select data-l="${l.id}" data-f="unite" ${fige ? 'disabled' : ''}>${UNITES.map(u => `<option ${u === l.unite ? 'selected' : ''}>${u}</option>`).join('')}</select></td>
<td style="width:84px"><input class="num" data-l="${l.id}" data-f="qte" value="${fmtN(l.qte)}" ${fige ? 'disabled' : ''}></td>
<td style="width:92px" class="num mut" data-c="ds-${l.id}" style="padding-top:9px">${fmtE(tl.dsU)}</td>
<td style="width:58px" class="num ${alerteCoef ? 'bad-t' : 'mut'}" data-c="cf-${l.id}">${tl.dsU ? fmtN(r2(coef)) : '—'}</td>
<td style="width:100px"><input class="num" data-l="${l.id}" data-f="pu" value="${nf2.format(tl.pu)}" title="${l.prixManuel ? 'Prix saisi à la main (double-clic pour revenir au calcul)' : 'Prix calculé : déboursé × coefficient'}" style="${l.prixManuel ? 'font-weight:650;color:var(--warn)' : ''}" ${fige ? 'disabled' : ''}></td>
<td style="width:106px" class="num" data-c="mt-${l.id}"><b>${fmtE(tl.montant)}</b></td>
<td style="width:64px"><select data-l="${l.id}" data-f="tva" ${fige || t.autoliq ? 'disabled' : ''}>${TVA_TAUX.map(x => `<option value="${x}" ${num(l.tva) === x ? 'selected' : ''}>${String(x).replace('.', ',')}</option>`).join('')}</select></td>
<td class="dv-act" style="width:88px">${fige ? '' : actionsLigne(lot, l)}</td></tr>
${ouvert ? `<tr class="dv-det"><td colspan="10"><div class="grid" style="grid-template-columns:1fr 280px;gap:14px"><div data-det="${l.id}">${htmlComposants(l.composants || [], 'k' + l.id.replace(/\W/g, ''))}</div>
<div><label class="small mut">Description détaillée (imprimée sous la ligne)</label><textarea data-l="${l.id}" data-f="description" ${fige ? 'disabled' : ''}>${esc(l.description || '')}</textarea>${l.noteIA ? `<p class="small"><span class="badge-ia">IA</span> ${esc(l.noteIA)}</p>` : ''}
<div class="small mut mt">Déboursé : mat. ${fmtE(debourse(l.composants).mat)} · M.O. ${fmtE(debourse(l.composants).mo)} (${fmtN(debourse(l.composants).heures)} h) · matériel ${fmtE(debourse(l.composants).mt)}</div>
${fige ? '' : `<div class="actions mt"><button class="btn sm" data-savebib="${l.id}">Mettre à jour la bibliothèque</button>${l.prixManuel ? `<button class="btn sm" data-reprix="${l.id}">Revenir au prix calculé</button>` : ''}</div>`}</div></div></td></tr>` : ''}`;
  };
  const actionsLigne = (lot, l) => `<span class="dv-ico" data-up="${l.id}" title="Monter">↑</span><span class="dv-ico" data-down="${l.id}" title="Descendre">↓</span><span class="dv-ico" data-dup="${l.id}" title="Dupliquer">⧉</span><span class="dv-ico" data-del="${l.id}" title="Supprimer">×</span>`;
  const lotsHTML = d.lots.map((lot, i) => { const lt = t.lots.find(x => x.id === lot.id); return `<tr class="dv-lot"><td class="dv-num">${n[lot.id]}</td><td colspan="6"><input data-lot="${lot.id}" value="${esc(lot.titre)}" ${fige ? 'disabled' : ''}></td><td class="num" data-c="lot-${lot.id}">${fmtE(lt.ht)}</td><td class="small mut" data-c="lotm-${lot.id}" title="Marge du lot">${lt.ht ? fmtP(lt.marge / lt.ht * 100, 0) : ''}</td><td>${fige ? '' : `<span class="dv-ico" data-lup="${lot.id}" title="Monter le lot">↑</span><span class="dv-ico" data-ldel="${lot.id}" title="Supprimer le lot">×</span>`}</td></tr>
${lot.lignes.map((l, li) => ligneHTML(lot, l, li)).join('')}
${fige ? '' : `<tr><td></td><td colspan="9" style="padding:6px 4px 12px"><button class="btn sm" data-addl="${lot.id}">+ Ligne d'ouvrage</button> <button class="btn sm ghost" data-addt="${lot.id}">+ Texte</button></td></tr>`}`; }).join('');
  const F = [{ k: 'objet', l: 'Objet', w: 12 }, { k: 'date', l: 'Date', t: 'date', w: 3 }, { k: 'validite', l: 'Validité (jours)', t: 'number', w: 3 }, { k: 'delai', l: 'Délai d\'exécution', w: 3, ph: 'ex. 6 semaines' }, { k: 'acompte', l: 'Acompte (%)', t: 'number', w: 3 },
    { k: 'conditions', l: 'Conditions de règlement', w: 6 }, { k: 'remise', l: 'Remise globale (%)', t: 'number', w: 2 }, { k: 'fc', l: 'Frais chantier %', t: 'number', w: 2 }, { k: 'fg', l: 'Frais généraux %', t: 'number', w: 2 },
    { k: 'benef', l: 'Bénéfice et aléas %', t: 'number', w: 3 }, { k: 'autoliquidation', l: 'Autoliquidation TVA (sous-traitance)', t: 'check', w: 5 }, { k: 'intro', l: 'Texte de présentation (en tête du devis)', t: 'textarea', w: 6 }, { k: 'notes', l: 'Notes et réserves (en bas du devis)', t: 'textarea', w: 6 }];
  if (d.autoliquidation === undefined) d.autoliquidation = !!af?.autoliquidation;
  const warn = [];
  if (R.auto?.alerteMarge !== false && t.tauxMarge < num(R.seuilMarge) && t.ht) warn.push(['bad', `Marge ${fmtP(t.tauxMarge)} sous le seuil de ${fmtP(R.seuilMarge, 0)}`]);
  const nIA = d.lots.flatMap(l => l.lignes).filter(l => l.ia).length; if (nIA) warn.push(['warn', nIA + ' ligne(s) proposée(s) par l\'IA à vérifier']);
  const nSans = d.lots.flatMap(l => l.lignes).filter(l => l.type === 'ouvrage' && !t.lignes[l.id]?.dsU).length; if (nSans) warn.push(['warn', nSans + ' ligne(s) sans déboursé (marge inconnue)']);
  const nZero = d.lots.flatMap(l => l.lignes).filter(l => l.type === 'ouvrage' && !num(l.qte)).length; if (nZero) warn.push(['warn', nZero + ' ligne(s) à quantité nulle']);
  const side = `<div class="grid g3 mt"><div class="card"><h2>Déboursé sec</h2><div data-c="side">${recapDevis(d, t)}</div></div>
<div class="card"><h2>Contrôles</h2><div class="alerts">${warn.map(([c, m]) => `<div class="alert ${c}">${esc(m)}</div>`).join('') || '<div class="alert">Aucune anomalie détectée.</div>'}</div></div>
<div class="card"><h2>Par lot</h2>${t.lots.map(l => `<div class="sum-row small"><span>${esc(l.titre)}</span><span>${fmtE0(l.ht)} · ${l.ht ? fmtP(l.marge / l.ht * 100, 0) : '—'}</span></div>`).join('') || '<span class="mut small">—</span>'}</div></div>
<div class="dv-bar" data-c="bar">${barreDevis(t)}</div>`;
  const statutBtns = fige && !lectureSeule() ? `<button class="btn" onclick="dupliquerDevis(byId('devis','${d.id}'),true)">Nouvel indice</button>` : lectureSeule() ? '' : `${d.statut === 'Brouillon' ? `<button class="btn" data-st="Envoyé">Marquer envoyé</button>` : ''}${d.statut === 'Envoyé' ? `<button class="btn" id="relDv">Noter une relance</button><button class="btn danger" data-st="Refusé">Refusé</button><button class="btn pri" data-st="Accepté">Accepté ✓</button>` : ''}${d.statut === 'Refusé' ? `<button class="btn" data-st="Brouillon">Rouvrir</button>` : ''}`;
  return {
    titre: d.numero, crumbs: [['#/devis', 'Devis'], af ? ['#/affaires/' + af.id, af.numero] : null, [null, d.numero]].filter(Boolean),
    html: `<div class="head"><div><h1>Devis ${esc(d.numero)} <span class="mut" style="font-weight:400">indice ${esc(d.indice || 'A')}</span></h1><div class="sub">${af ? `<a href="#/affaires/${af.id}">${esc(af.nom)}</a> · ` : ''}${esc(nomDe('clients', d.clientId))} · ${pillStatutDevis(d.statut)}${(d.relances || []).length ? ' · relancé ' + d.relances.length + ' fois' : ''}${d.envoi ? ' · envoyé le ' + fmtD(d.envoi.date) + (d.envoi.a ? ' à ' + esc(d.envoi.a) : '') : ''}${d.signature ? ' · signé par ' + esc(d.signataire || '') : ''}${d.profil ? ' · profil ' + esc(d.profil) : ''}</div></div>
<div class="actions">${fige || lectureSeule() ? '' : `<button class="btn" id="btnIAdv">✦ Préparer avec l'IA</button><button class="btn" id="btnModele">Insérer un modèle</button>`}${fige || lectureSeule() ? '' : `<button class="btn" onclick="importerMetres('${d.id}')">Importer des métrés</button>`}<button class="btn" onclick="comparerDevis('${d.id}')">Comparer</button><button class="btn" onclick="imprimer(Docs.etude(byId('devis','${d.id}')),'Etude-${esc(d.numero)}.pdf')">Étude de prix</button>${lectureSeule() ? '' : `<button class="btn" onclick="envoyerParMail('devis','${d.id}')">Envoyer</button>`}${!lectureSeule() && ['Brouillon', 'Envoyé'].includes(d.statut) ? `<button class="btn" onclick="signerDevis('${d.id}')">Faire signer</button>` : ''}<button class="btn" onclick="imprimer(Docs.devis(byId('devis','${d.id}')),'Devis-${esc(d.numero)}-${esc(d.indice || 'A')}.pdf')">PDF client</button>${lectureSeule() ? '' : `<button class="btn" onclick="dupliquerDevis(byId('devis','${d.id}'))">Dupliquer</button>`}${statutBtns}</div></div>
${fige ? `<div class="alert info mb">Ce devis est ${d.statut.toLowerCase()} : il n'est plus modifiable. Créez un nouvel indice pour le faire évoluer${d.statut === 'Accepté' ? ', ou passez par un avoir / une facture complémentaire' : ''}.</div>` : ''}
<details class="card mb" ${d.lots.length ? '' : 'open'}><summary style="cursor:pointer;font-weight:600">Paramètres du devis — coefficient ${fmtN(coefDevis(d))}, remise ${fmtP(d.remise || 0, 0)}, acompte ${fmtP(d.acompte || 0, 0)}</summary><div class="mt" id="fDv">${formHTML(F, d)}</div></details>
<div><div><div class="tw"><table class="dv-table"><thead><tr><th style="width:66px">N°</th><th>Désignation</th><th style="width:72px">Unité</th><th class="num" style="width:86px">Quantité</th><th class="num" style="width:96px">Déb. sec u.</th><th class="num" style="width:56px">Coef.</th><th class="num" style="width:104px">P.U. HT</th><th class="num" style="width:112px">Montant HT</th><th style="width:70px">TVA</th><th style="width:90px"></th></tr></thead>
<tbody>${lotsHTML || '<tr><td colspan="10" class="empty">Aucune ligne. Ajoutez un lot, insérez un modèle ou laissez l\'IA préparer le devis.</td></tr>'}</tbody></table></div>
${fige ? '' : '<div class="actions mt"><button class="btn" id="addLot">+ Nouveau lot</button><span class="mut small">Astuce : dans « Désignation », tapez un code (PHY, BAS…) ou un mot ; ↑ ↓ puis Entrée pour choisir. Cliquez ▸ pour le sous-détail.</span></div>'}</div>${side}</div>`,
    apres: () => brancherDevis(d, fige)
  };
}
function barreDevis(t) {
  const it = (l, v, c = '') => `<div class="it"><small>${l}</small><b class="${c}">${v}</b></div>`;
  return it('Déboursé sec', fmtE(t.ds.total)) + it('Heures M.O.', fmtN(Math.round(t.ds.heures)) + ' h') + it('Total HT', fmtE(t.ht)) + it('TTC', fmtE(t.ttc)) + it('Marge brute', fmtE(t.marge), t.tauxMarge < num(DB.d.reglages.seuilMarge) ? 'bad-t' : 'ok-t') + it('Taux de marge', fmtP(t.tauxMarge), t.tauxMarge < num(DB.d.reglages.seuilMarge) ? 'bad-t' : 'ok-t') + it('Coef. réel', fmtN(r2(t.coefReel)));
}
function recapDevis(d, t) {
  return `${Object.entries(CATS).map(([k, l]) => `<div class="sum-row small"><span>${l}</span><span>${fmtE(t.ds[k])}</span></div>`).join('')}
<div class="sum-row"><span><b>Déboursé sec</b></span><span><b>${fmtE(t.ds.total)}</b></span></div><div class="sum-row small mut"><span>Heures de main-d'œuvre</span><span>${fmtN(t.ds.heures)} h</span></div>
<div class="sum-row" style="margin-top:8px"><span>Total HT</span><span>${fmtE(t.brutHT)}</span></div>${t.remise ? `<div class="sum-row"><span>Remise</span><span>− ${fmtE(t.remise)}</span></div><div class="sum-row"><span>Net HT</span><span>${fmtE(t.ht)}</span></div>` : ''}
${Object.entries(t.tva).map(([k, v]) => `<div class="sum-row small"><span>TVA ${String(k).replace('.', ',')} %</span><span>${fmtE(v.montant)}</span></div>`).join('')}${t.autoliq ? '<div class="sum-row small"><span>Autoliquidation</span><span>TVA 0</span></div>' : ''}
<div class="sum-row big"><span>Total TTC</span><span>${fmtE(t.ttc)}</span></div>
<div class="sum-row mt"><span>Marge brute</span><span class="${t.tauxMarge < num(DB.d.reglages.seuilMarge) ? 'bad-t' : 'ok-t'}"><b>${fmtE(t.marge)}</b></span></div><div class="sum-row small"><span>Taux de marge / coef. réel</span><span>${fmtP(t.tauxMarge)} · ${fmtN(r2(t.coefReel))}</span></div>`;
}
function brancherDevis(d, fige) {
  const save = (structurel) => { DB.upd('devis', d, 'devis'); if (structurel) { const y = $('#view').scrollTop; App.render(); $('#view').scrollTop = y; } else majCalculs(d); };
  const trouver = id => { for (const lot of d.lots) { const i = lot.lignes.findIndex(l => l.id === id); if (i >= 0) return { lot, i, l: lot.lignes[i] }; } return {}; };
  $$('[data-tog]').forEach(x => x.onclick = () => { const id = x.dataset.tog; DEVIS_UI.ouverts.has(id) ? DEVIS_UI.ouverts.delete(id) : DEVIS_UI.ouverts.add(id); const y = $('#view').scrollTop; App.render(); $('#view').scrollTop = y; });
  if (fige) return;
  const fF = $('#fDv'); if (fF) fF.addEventListener('change', () => { const F = [{ k: 'objet' }, { k: 'date' }, { k: 'validite', t: 'number' }, { k: 'delai' }, { k: 'acompte', t: 'number' }, { k: 'conditions' }, { k: 'remise', t: 'number' }, { k: 'fc', t: 'number' }, { k: 'fg', t: 'number' }, { k: 'benef', t: 'number' }, { k: 'autoliquidation', t: 'check' }, { k: 'intro' }, { k: 'notes' }]; lireForm(fF, F, d); save(true); });
  $$('[data-lot]').forEach(i => i.onchange = () => { d.lots.find(l => l.id === i.dataset.lot).titre = i.value; save(false); });
  $$('[data-l]').forEach(inp => {
    const { l } = trouver(inp.dataset.l); if (!l) return; const f = inp.dataset.f;
    if (f === 'designation' && l.type === 'ouvrage') autocomplete(inp, q => DB.d.ouvrages.filter(o => !q || norm(o.code + ' ' + o.designation + ' ' + o.famille).includes(q)).map(o => ({ o, html: `<span class="mono">${esc(o.code)}</span> <b>${esc(o.designation)}</b> <small>${esc(o.unite)} · déb. ${fmtE(debourse(o.composants).total)} · PV ≈ ${fmtE(debourse(o.composants).total * coefDevis(d))}</small>` })), it => {
      const nl = ligneDepuisOuvrage(it.o, num(l.qte) || 1); nl.id = l.id; inp.value = nl.designation; Object.keys(l).forEach(k => delete l[k]); Object.assign(l, nl); save(true);
      setTimeout(() => { const q = document.querySelector(`[data-l="${l.id}"][data-f="qte"]`); q?.focus(); q?.select(); }, 30);
    });
    inp.addEventListener('change', () => {
      if (!inp.isConnected) return;
      if (f === 'qte') l.qte = num(inp.value);
      else if (f === 'pu') { l.puHT = num(inp.value); l.prixManuel = true; }
      else if (f === 'tva') l.tva = num(inp.value);
      else l[f] = inp.value;
      if (f === 'unite' || f === 'tva') return save(false);
      save(false);
    });
    if (f === 'pu') inp.addEventListener('dblclick', () => { l.prixManuel = false; delete l.puHT; save(true); });
  });
  $$('[data-det]').forEach(el => { const { l } = trouver(el.dataset.det); brancherComposants(el, l.composants, 'k' + l.id.replace(/\W/g, ''), s => { if (l.ia) l.ia = false; save(s); }); });
  $$('[data-up],[data-down]').forEach(x => x.onclick = () => { const id = x.dataset.up || x.dataset.down; const { lot, i } = trouver(id); const j = i + (x.dataset.up ? -1 : 1); if (j < 0 || j >= lot.lignes.length) return; [lot.lignes[i], lot.lignes[j]] = [lot.lignes[j], lot.lignes[i]]; save(true); });
  $$('[data-dup]').forEach(x => x.onclick = () => { const { lot, i, l } = trouver(x.dataset.dup); const c = clone(l); c.id = uid(); lot.lignes.splice(i + 1, 0, c); save(true); });
  $$('[data-del]').forEach(x => x.onclick = () => { const { lot, i } = trouver(x.dataset.del); lot.lignes.splice(i, 1); save(true); });
  $$('[data-addl]').forEach(x => x.onclick = () => { const lot = d.lots.find(l => l.id === x.dataset.addl); const nl = { id: uid(), type: 'ouvrage', designation: '', unite: 'u', qte: 1, tva: DB.d.reglages.tvaDefaut, composants: [], prixManuel: false }; lot.lignes.push(nl); save(true); setTimeout(() => document.querySelector(`[data-l="${nl.id}"][data-f="designation"]`)?.focus(), 30); });
  $$('[data-addt]').forEach(x => x.onclick = () => { d.lots.find(l => l.id === x.dataset.addt).lignes.push({ id: uid(), type: 'texte', designation: '' }); save(true); });
  $$('[data-ldel]').forEach(x => x.onclick = async () => { const lot = d.lots.find(l => l.id === x.dataset.ldel); if (lot.lignes.length && !(await confirmer('Supprimer le lot « ' + lot.titre + ' » et ses ' + lot.lignes.length + ' lignes ?'))) return; d.lots = d.lots.filter(l => l !== lot); save(true); });
  $$('[data-lup]').forEach(x => x.onclick = () => { const i = d.lots.findIndex(l => l.id === x.dataset.lup); if (i > 0) { [d.lots[i - 1], d.lots[i]] = [d.lots[i], d.lots[i - 1]]; save(true); } });
  $$('[data-savebib]').forEach(x => x.onclick = () => { const { l } = trouver(x.dataset.savebib); let o = byId('ouvrages', l.ouvrageId); const neuf = !o; if (neuf) { o = { id: uid(), code: 'NV-' + String(DB.d.ouvrages.length + 1).padStart(3, '0'), famille: 'Divers', tva: l.tva }; DB.d.ouvrages.push(o); l.ouvrageId = o.id; l.code = o.code; } Object.assign(o, { designation: l.designation, unite: l.unite, description: l.description || '', composants: clone(l.composants) }); DB.commit('Bibliothèque mise à jour depuis devis', o.code); toast(neuf ? 'Nouvel ouvrage ' + o.code + ' ajouté à la bibliothèque' : 'Ouvrage ' + o.code + ' mis à jour', 'ok'); });
  $$('[data-reprix]').forEach(x => x.onclick = () => { const { l } = trouver(x.dataset.reprix); l.prixManuel = false; delete l.puHT; save(true); });
  const al = $('#addLot'); if (al) al.onclick = () => { d.lots.push({ id: uid(), titre: 'Lot ' + (d.lots.length + 1), lignes: [] }); save(true); };
  const bi = $('#btnIAdv'); if (bi) bi.onclick = () => devisAssiste(d, () => App.render());
  const bm = $('#btnModele'); if (bm) bm.onclick = () => { const f = [{ k: 'm', l: 'Modèle', t: 'select', opts: DB.d.modeles.map(m => [m.id, m.nom + ' (' + m.typeChantier + ')']), req: 1, w: 12 }]; modal({ titre: 'Insérer un modèle', corps: formHTML(f, {}), boutons: [{ t: 'Annuler' }, { t: 'Insérer', cls: 'pri', f: el => { const m = byId('modeles', lireForm(el, f).m); if (!m) return false; d.lots.push(...devisDepuisModele(m, d.affaireId).lots); save(true); } }] }); };
  $$('[data-st]').forEach(x => x.onclick = async () => {
    const s = x.dataset.st;
    if (s === 'Accepté') { if (!(await confirmer('Marquer ce devis comme accepté ? Il deviendra le budget de référence du chantier et ne sera plus modifiable.'))) return; accepterDevis(d); }
    if (s === 'Envoyé') { const a = byId('affaires', d.affaireId); if (a && ['Prospection', 'Étude'].includes(a.statut)) a.statut = 'Devis envoyé'; d.dateEnvoi = today(); }
    if (s === 'Refusé') { const motif = await demanderTexte('Devis refusé', 'Motif du refus (prix, délai, concurrent…)'); if (motif === null) return; d.motifRefus = motif; }
    d.statut = s; DB.upd('devis', d, 'statut devis ' + s); App.render();
  });
  const rl = $('#relDv'); if (rl) rl.onclick = () => { (d.relances = d.relances || []).push({ date: today() }); DB.upd('devis', d, 'relance devis'); toast('Relance notée', 'ok'); App.render(); };
}
function majCalculs(d) {
  const t = totauxDevis(d);
  for (const id in t.lignes) { const tl = t.lignes[id]; const s = (k, v) => { const e = document.querySelector(`[data-c="${k}-${id}"]`); if (e) e.innerHTML = v; }; s('ds', fmtE(tl.dsU)); s('cf', tl.dsU ? fmtN(r2(tl.pu / tl.dsU)) : '—'); s('mt', '<b>' + fmtE(tl.montant) + '</b>'); const pu = document.querySelector(`[data-l="${id}"][data-f="pu"]`); if (pu && document.activeElement !== pu) pu.value = nf2.format(tl.pu); }
  for (const l of t.lots) { const e = document.querySelector(`[data-c="lot-${l.id}"]`); if (e) e.textContent = fmtE(l.ht); const m = document.querySelector(`[data-c="lotm-${l.id}"]`); if (m) m.textContent = l.ht ? fmtP(l.marge / l.ht * 100, 0) : ''; }
  const sd = document.querySelector('[data-c="side"]'); if (sd) sd.innerHTML = recapDevis(d, t);
  const sb = document.querySelector('[data-c="bar"]'); if (sb) sb.innerHTML = barreDevis(t);
}

/* ---------- Bibliothèque ---------- */
const FAMILLES_OUV = () => [...new Set(DB.d.ouvrages.map(o => o.famille).filter(Boolean))].sort();
V.bibliotheque = p => {
  const onglet = p[0] || 'ouvrages'; const L = lectureSeule();
  const tabs = [['ouvrages', 'Ouvrages (' + DB.d.ouvrages.length + ')'], ['articles', 'Fournitures (' + DB.d.articles.length + ')'], ['modeles', 'Modèles de devis (' + DB.d.modeles.length + ')']];
  const st = V.bibliotheque.f || (V.bibliotheque.f = { q: '', fam: '' });
  let corps = '';
  if (onglet === 'ouvrages') {
    const rows = DB.d.ouvrages.filter(o => (!st.fam || o.famille === st.fam) && (!st.q || norm(o.code + ' ' + o.designation).includes(norm(st.q))));
    corps = `<div class="toolbar"><input type="search" id="fq" placeholder="Filtrer…" value="${esc(st.q)}"><select id="ffam"><option value="">Toutes familles</option>${FAMILLES_OUV().map(f => `<option ${st.fam === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select><span class="right"></span>${L ? '' : '<button class="btn pri" onclick="editerOuvrage()">+ Ouvrage</button>'}</div>
${tableau({ id: 'tbOuv', rows, onRow: o => editerOuvrage(o), cols: [{ l: 'Code', v: o => o.code, h: o => `<span class="mono">${esc(o.code)}</span>` }, { l: 'Désignation', v: o => o.designation, h: o => `<b>${esc(o.designation)}</b><div class="mut small">${(o.composants || []).map(c => esc(libComposant(c))).join(' · ')}</div>` }, { l: 'Famille', v: o => o.famille }, { l: 'Unité', v: o => o.unite }, { l: 'Heures /u', num: 1, v: o => debourse(o.composants).heures, h: o => fmtN(r2(debourse(o.composants).heures)) }, { l: 'Déboursé /u', num: 1, v: o => debourse(o.composants).total, h: o => fmtE(debourse(o.composants).total) }, { l: 'Prix de vente /u', num: 1, v: o => debourse(o.composants).total * coefDefaut(), h: o => '<b>' + fmtE(debourse(o.composants).total * coefDefaut()) + '</b>' }] })}`;
  }
  if (onglet === 'articles') {
    const rows = DB.d.articles.filter(a => !st.q || norm(a.ref + ' ' + a.designation + ' ' + a.famille + ' ' + a.codeBarre).includes(norm(st.q)));
    corps = `<div class="toolbar"><input type="search" id="fq" placeholder="Filtrer, ou scannez un code-barres…" value="${esc(st.q)}"><span class="right"></span><button class="btn" id="impTarif">Importer un tarif fournisseur (CSV)</button><button class="btn" id="expArt">Exporter Excel</button>${L ? '' : '<button class="btn pri" onclick="editerArticle()">+ Fourniture</button>'}</div>
<p class="small mut">Modifier un prix d'achat met à jour tous les ouvrages et les devis en brouillon qui l'utilisent. L'historique des prix est conservé.</p>
${tableau({ id: 'tbArt', rows, onRow: a => editerArticle(a), cols: [{ l: 'Référence', v: a => a.ref, h: a => `<span class="mono">${esc(a.ref)}</span>` }, { l: 'Désignation', v: a => a.designation, h: a => `<b>${esc(a.designation)}</b>` }, { l: 'Famille', v: a => a.famille }, { l: 'Fournisseur', v: a => nomDe('fournisseurs', a.fournisseurId) }, { l: 'Unité', v: a => a.unite }, { l: 'Prix achat HT', num: 1, v: a => num(a.prixAchat), h: a => { const h = a.historique || []; const prev = h.length > 1 ? h[h.length - 2].prix : null; const ev = prev ? (num(a.prixAchat) - prev) / prev * 100 : 0; return fmtE(a.prixAchat) + (prev ? ` <span class="small ${ev > 0 ? 'bad-t' : 'ok-t'}">${ev > 0 ? '+' : ''}${fmtP(ev, 1)}</span>` : ''); } }, { l: 'Stock', num: 1, v: a => a.stocke ? stockArticle(a.id) : -1, h: a => a.stocke ? fmtN(stockArticle(a.id)) : '<span class="mut">—</span>' }] })}`;
    App.apres(() => { $('#expArt').onclick = () => exportExcel('Fournitures-' + today(), [{ nom: 'Fournitures', entetes: ['Référence', 'Désignation', 'Famille', 'Fournisseur', 'Unité', 'Prix achat HT', 'Code-barres', 'Stock'], lignes: rows.map(a => [a.ref, a.designation, a.famille, nomDe('fournisseurs', a.fournisseurId), a.unite, num(a.prixAchat), a.codeBarre, a.stocke ? stockArticle(a.id) : '']) }]); $('#impTarif').onclick = importerTarif; });
  }
  if (onglet === 'modeles') {
    corps = `<div class="toolbar"><span class="right"></span>${L ? '' : '<button class="btn pri" id="mdFromDv">+ Créer un modèle depuis un devis</button>'}</div>
${tableau({ id: 'tbMd', rows: DB.d.modeles, onRow: m => editerModele(m), cols: [{ l: 'Modèle', v: m => m.nom, h: m => `<b>${esc(m.nom)}</b><div class="mut small">${m.lots.map(l => esc(l.titre)).join(' · ')}</div>` }, { l: 'Type', v: m => m.typeChantier }, { l: 'Lignes', num: 1, v: m => sum(m.lots, l => l.lignes.length) }, { l: 'Montant indicatif HT', num: 1, v: m => sum(m.lots.flatMap(l => l.lignes), x => debourse(byId('ouvrages', x.ouvrageId)?.composants).total * num(x.qte)) * coefDefaut(), h: m => fmtE0(sum(m.lots.flatMap(l => l.lignes), x => debourse(byId('ouvrages', x.ouvrageId)?.composants).total * num(x.qte)) * coefDefaut()) }] })}`;
    App.apres(() => { const b = $('#mdFromDv'); if (b) b.onclick = () => { const f = [{ k: 'dv', l: 'Devis source', t: 'select', opts: DB.d.devis.map(d => [d.id, d.numero + ' — ' + d.objet]), req: 1, w: 12 }, { k: 'nom', l: 'Nom du modèle', req: 1, w: 8 }, { k: 'type', l: 'Type de chantier', t: 'select', opts: TYPES_AFF, w: 4 }]; modal({ titre: 'Nouveau modèle', corps: formHTML(f, {}), boutons: [{ t: 'Annuler' }, { t: 'Créer', cls: 'pri', f: el => { if (!verifier(el, f)) return false; const r = lireForm(el, f); const d = byId('devis', r.dv); DB.add('modeles', { nom: r.nom, typeChantier: r.type, lots: d.lots.map(l => ({ titre: l.titre, lignes: l.lignes.filter(x => x.type === 'ouvrage' && x.ouvrageId).map(x => ({ ouvrageId: x.ouvrageId, qte: x.qte })) })) }, 'modèle'); } }] }); }; });
  }
  App.apres(() => { const q = $('#fq'); if (q) q.oninput = debounce(e => { st.q = e.target.value; App.render(); setTimeout(() => { const i = $('#fq'); i.focus(); i.setSelectionRange(99, 99); }); }, 250); const ff = $('#ffam'); if (ff) ff.onchange = e => { st.fam = e.target.value; App.render(); }; });
  return { titre: 'Bibliothèque', html: `<div class="head"><div><h1>Bibliothèque de prix</h1><div class="sub">Ouvrages avec sous-détail (fournitures, main-d'œuvre, matériel), base de tous les devis</div></div></div><div class="tabs">${tabs.map(([k, l]) => `<div class="tab ${k === onglet ? 'on' : ''}" onclick="location.hash='#/bibliotheque/${k}'">${l}</div>`).join('')}</div>${corps}` };
};
function editerOuvrage(o) {
  const neuf = !o; const r = o ? clone(o) : { code: '', famille: '', designation: '', unite: 'u', composants: [], tva: DB.d.reglages.tvaDefaut };
  const F = [{ k: 'code', l: 'Code', req: 1, w: 2 }, { k: 'designation', l: 'Désignation', req: 1, w: 7 }, { k: 'unite', l: 'Unité', t: 'select', opts: UNITES, vide: false, w: 1 }, { k: 'famille', l: 'Famille', w: 2, list: 'dlFam' }, { k: 'tva', l: 'TVA %', t: 'select', opts: TVA_TAUX, vide: false, w: 2 }, { k: 'description', l: 'Description (reprise dans le devis)', t: 'textarea', w: 10 }];
  const m = modal({ titre: neuf ? 'Nouvel ouvrage' : 'Ouvrage ' + o.code, taille: 'xwide', corps: `<datalist id="dlFam">${FAMILLES_OUV().map(f => `<option value="${esc(f)}">`).join('')}</datalist><div id="fO">${formHTML(F, r)}</div><h3 class="mt">Sous-détail pour 1 ${esc(r.unite)}</h3><div id="cO"></div><div class="mt" id="tO"></div>`,
    onOpen: el => { const draw = () => { el.querySelector('#cO').innerHTML = htmlComposants(r.composants, 'oc'); const ds = debourse(r.composants); el.querySelector('#tO').innerHTML = `<div class="split"><span>Déboursé sec : <b>${fmtE(ds.total)}</b> (mat. ${fmtE(ds.mat)} · M.O. ${fmtE(ds.mo)} pour ${fmtN(r2(ds.heures))} h · matériel ${fmtE(ds.mt)} · s.-t. ${fmtE(ds.st)} · divers ${fmtE(ds.dv)})</span><span class="right">Prix de vente au coefficient ${fmtN(coefDefaut())} : <b>${fmtE(ds.total * coefDefaut())}</b></span></div>`; brancherComposants(el.querySelector('#cO'), r.composants, 'oc', s => s ? draw() : (() => { const ds = debourse(r.composants); el.querySelector('#tO b').textContent = fmtE(ds.total); })()); }; draw(); },
    boutons: [...(!neuf && !lectureSeule() ? [{ t: 'Supprimer', cls: 'danger', f: async () => { if (!(await confirmer('Supprimer cet ouvrage ? Les devis existants gardent leurs lignes.'))) return false; DB.del('ouvrages', o.id, 'ouvrage'); App.render(); } }, { t: 'Dupliquer', f: () => { const c = clone(r); c.id = uid(); c.code += '-B'; DB.add('ouvrages', c, 'ouvrage'); App.render(); } }] : []), { t: 'Annuler' }, ...(lectureSeule() ? [] : [{ t: 'Enregistrer', cls: 'pri', f: el => { const fo = el.querySelector('#fO'); if (!verifier(fo, F)) return false; lireForm(fo, F, r); r.tva = num(r.tva); if (neuf) DB.add('ouvrages', r, 'ouvrage'); else { Object.assign(o, r); DB.upd('ouvrages', o, 'ouvrage'); } App.render(); } }])] });
  void m;
}
const CHAMPS_ART = [{ k: 'ref', l: 'Référence', req: 1, w: 3 }, { k: 'designation', l: 'Désignation', req: 1, w: 9 }, { k: 'famille', l: 'Famille', w: 4 }, { k: 'fournisseurId', l: 'Fournisseur habituel', t: 'select', opts: () => DB.d.fournisseurs.map(f => [f.id, f.nom]), w: 4 }, { k: 'unite', l: 'Unité', t: 'select', opts: UNITES, vide: false, w: 2 }, { k: 'prixAchat', l: 'Prix d\'achat HT', t: 'number', w: 2 }, { k: 'codeBarre', l: 'Code-barres / EAN', w: 4 }, { k: 'stocke', l: 'Article géré en stock', t: 'check', w: 4 }, { k: 'seuil', l: 'Seuil d\'alerte de stock', t: 'number', w: 4 }];
function editerArticle(a) {
  const prev = a ? num(a.prixAchat) : null;
  editer({ coll: 'articles', rec: a, fields: CHAMPS_ART, titre: a ? 'Fourniture ' + a.ref : 'Nouvelle fourniture', label: 'fourniture', taille: 'wide', apres: r => { if (!r) return; r.historique = r.historique || []; if (prev === null || prev !== num(r.prixAchat)) r.historique.push({ date: today(), prix: num(r.prixAchat) }); } });
}
async function importerTarif() {
  const f = await Platform.openFile('.csv,text/csv'); if (!f) return;
  const txt = await readFileText(f); const lignes = txt.split(/\r?\n/).filter(l => l.trim()); const sep = (lignes[0].match(/;/g) || []).length >= (lignes[0].match(/,/g) || []).length ? ';' : ',';
  const fourn = [{ k: 'fo', l: 'Fournisseur de ce tarif', t: 'select', opts: DB.d.fournisseurs.map(x => [x.id, x.nom]), w: 12 }];
  modal({ titre: 'Importer un tarif', corps: `<p>${lignes.length - 1} ligne(s) détectée(s). Colonnes attendues : <b>référence ; désignation ; unité ; prix HT</b> (ligne d'en-tête ignorée). Les références existantes voient leur prix mis à jour, les autres sont créées.</p>${formHTML(fourn, {})}<pre class="mono small">${esc(lignes.slice(0, 4).join('\n'))}</pre>`, boutons: [{ t: 'Annuler' }, { t: 'Importer', cls: 'pri', f: el => {
    const fo = lireForm(el, fourn).fo; let maj = 0, crees = 0;
    lignes.slice(1).forEach(l => { const c = l.split(sep).map(x => x.replace(/^"|"$/g, '').trim()); if (!c[0]) return; const prix = num(c[3]); const ex = DB.d.articles.find(a => a.ref === c[0]); if (ex) { if (num(ex.prixAchat) !== prix) { ex.prixAchat = prix; (ex.historique = ex.historique || []).push({ date: today(), prix }); maj++; } } else { DB.d.articles.push({ id: uid(), ref: c[0], designation: c[1] || c[0], unite: c[2] || 'u', famille: '', prixAchat: prix, fournisseurId: fo, stocke: false, seuil: 0, codeBarre: '', historique: [{ date: today(), prix }] }); crees++; } });
    DB.commit('Import tarif', f.name); toast(`${maj} prix mis à jour, ${crees} fourniture(s) créée(s)`, 'ok'); App.render();
  } }] });
}
function editerModele(m) {
  const r = clone(m);
  modal({ titre: 'Modèle : ' + m.nom, taille: 'wide', corps: `<div class="form">${champ({ k: 'nom', l: 'Nom', w: 8 }, r.nom)}${champ({ k: 'typeChantier', l: 'Type', t: 'select', opts: TYPES_AFF, w: 4 }, r.typeChantier)}</div>${r.lots.map(l => `<h3 class="mt">${esc(l.titre)}</h3><table class="t">${l.lignes.map(x => { const o = byId('ouvrages', x.ouvrageId); return `<tr><td class="mono">${esc(o?.code || '?')}</td><td>${esc(o?.designation || 'Ouvrage supprimé')}</td><td class="num">${fmtN(x.qte)} ${esc(o?.unite || '')}</td></tr>`; }).join('')}</table>`).join('')}<p class="small mut mt">Pour modifier le contenu : créez un devis depuis ce modèle, ajustez-le, puis « Créer un modèle depuis un devis ».</p>`,
    boutons: [{ t: 'Supprimer', cls: 'danger', f: async () => { if (!(await confirmer('Supprimer ce modèle ?'))) return false; DB.del('modeles', m.id, 'modèle'); App.render(); } }, { t: 'Annuler' }, { t: 'Enregistrer', cls: 'pri', f: el => { lireForm(el, [{ k: 'nom' }, { k: 'typeChantier' }], m); DB.upd('modeles', m, 'modèle'); App.render(); } }] });
}
