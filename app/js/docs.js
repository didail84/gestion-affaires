/* Roseau Gestion — documents imprimables (PDF A4) */
'use strict';
const Docs = {
  css(coul) {
    return `@page{size:A4;margin:14mm 13mm 18mm 13mm;@bottom-right{content:"Page " counter(page) " / " counter(pages);font:8pt Arial,sans-serif;color:#777}@bottom-left{content:element(pied)}}
*{box-sizing:border-box}body{font:9.3pt/1.38 "Helvetica Neue",Arial,sans-serif;color:#1c1f1d;margin:0}
.hd{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-bottom:9mm}
.ent{max-width:52%}.ent .nm{font-size:15pt;font-weight:700;color:${coul};letter-spacing:.2px}.ent .sv{font-size:9pt;color:#555;margin-bottom:4px}.ent div{font-size:8.6pt;color:#333}
.logo{max-height:22mm;max-width:60mm;margin-bottom:3mm}
.doc{text-align:right}.doc .ty{font-size:19pt;font-weight:700;letter-spacing:.5px;color:#1c1f1d}.doc .no{font-size:11pt;font-weight:600;color:${coul}}
.meta{border-collapse:collapse;margin-top:3mm;margin-left:auto;font-size:8.6pt}.meta td{padding:1.4px 0 1.4px 10px}.meta td:first-child{color:#666}
.blocs{display:flex;justify-content:space-between;gap:10mm;margin-bottom:7mm}
.obj{flex:1;font-size:9pt}.obj b{display:block;font-size:8pt;text-transform:uppercase;color:#777;letter-spacing:.06em;margin-bottom:2px;font-weight:600}
.cli{width:78mm;border:1px solid #cfd5d1;border-radius:2mm;padding:4mm 5mm;font-size:9.5pt}.cli .n{font-weight:700;font-size:10.5pt}
table.l{width:100%;border-collapse:collapse;font-size:8.7pt}
.l th{background:${coul};color:#fff;font-weight:600;text-align:left;padding:5px 6px;font-size:8pt;text-transform:uppercase;letter-spacing:.03em}
.l td{padding:4.5px 6px;border-bottom:.6px solid #dfe3e0;vertical-align:top}
.l .r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.l .c{text-align:center}
.l tr.lot td{background:#eef3f0;font-weight:700;border-bottom:1px solid #c9d5ce;padding-top:6px}
.l tr.st td{font-weight:600;background:#f7f8f7;border-bottom:1px solid #c9d5ce}
.l tr.tx td{font-style:italic;color:#555}
.l .ds{font-size:7.9pt;color:#555;margin-top:1px}
.l thead{display:table-header-group}.l tr{page-break-inside:avoid}
.bas{display:flex;justify-content:space-between;gap:8mm;margin-top:6mm;page-break-inside:avoid}
.tva{border-collapse:collapse;font-size:8.3pt;align-self:flex-start}.tva th{font-weight:600;color:#666;text-align:right;padding:2px 7px;border-bottom:.6px solid #ccc}.tva td{text-align:right;padding:2px 7px}
.tot{width:82mm;border-collapse:collapse;font-size:9.3pt}.tot td{padding:3px 7px}.tot td:last-child{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.tot tr.g td{background:${coul};color:#fff;font-weight:700;font-size:11pt;padding:6px 7px}.tot tr.s td{border-top:.6px solid #ccc;font-weight:600}
.cond{margin-top:7mm;font-size:8.2pt;color:#333;page-break-inside:avoid}.cond h4{font-size:8.4pt;margin:0 0 2px;text-transform:uppercase;letter-spacing:.05em;color:#555}
.cond p{margin:0 0 4px}
.sign{display:flex;gap:8mm;margin-top:6mm;page-break-inside:avoid}.sign>div{flex:1;border:1px solid #cfd5d1;border-radius:2mm;padding:3mm 4mm;min-height:32mm;font-size:8.4pt}
.sign b{display:block;margin-bottom:2mm}
.pied{margin-top:9mm;border-top:.6px solid #cfd5d1;padding-top:2mm;font-size:7.2pt;color:#777;page-break-inside:avoid}
.note{background:#f4f7f5;border-left:3px solid ${coul};padding:3mm 4mm;font-size:8.6pt;margin-top:5mm}
.k{color:#666}.big{font-size:11pt;font-weight:700}`;
  },
  coquille(titre, corps) {
    const E = DB.d.entreprise;
    return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(titre)}</title><style>${this.css(E.couleur || '#2f6b4f')}</style></head><body>${corps}${this.pied()}</body></html>`;
  },
  pied() {
    const E = DB.d.entreprise;
    const p = [E.nom + (E.forme ? ' ' + E.forme : '') + (E.capital ? ' au capital de ' + E.capital + ' €' : ''), E.siret && 'SIRET ' + E.siret, E.rcs && 'RCS ' + E.rcs, E.ape && 'APE ' + E.ape, E.tvaIntra && 'TVA ' + E.tvaIntra].filter(Boolean).join(' — ');
    const a = E.assureur ? `Assurance décennale : ${E.assureur}${E.police ? ', police n° ' + E.police : ''}${E.zoneCouverture ? ', couverture : ' + E.zoneCouverture : ''}.` : '';
    return `<div class="pied">${esc(p)}${a ? '<br>' + esc(a) : ''}</div>`;
  },
  entete(type, numero, meta) {
    const E = DB.d.entreprise;
    return `<div class="hd"><div class="ent">${E.logo ? `<img class="logo" src="${E.logo}">` : ''}<div class="nm">${esc(E.nom)}</div>${E.service ? `<div class="sv">${esc(E.service)}</div>` : ''}
<div>${esc(E.adresse)}</div><div>${esc([E.cp, E.ville].filter(Boolean).join(' '))}</div><div>${esc([E.tel && 'Tél. ' + E.tel, E.email].filter(Boolean).join(' — '))}</div>${E.web ? `<div>${esc(E.web)}</div>` : ''}</div>
<div class="doc"><div class="ty">${esc(type)}</div><div class="no">${esc(numero || 'BROUILLON')}</div><table class="meta">${meta.filter(m => m && m[1]).map(m => `<tr><td>${esc(m[0])}</td><td><b>${esc(m[1])}</b></td></tr>`).join('')}</table></div></div>`;
  },
  blocClient(c, objet, extra = '') {
    return `<div class="blocs"><div class="obj">${objet ? `<b>Objet</b>${esc(objet)}` : ''}${extra}</div><div class="cli"><div class="n">${esc(c?.nom || '')}</div>${c?.contact ? `<div>${esc(c.contact)}</div>` : ''}<div>${esc(c?.adresse || '')}</div><div>${esc([c?.cp, c?.ville].filter(Boolean).join(' '))}</div>${c?.siret ? `<div class="k">SIRET ${esc(c.siret)}</div>` : ''}${c?.tvaIntra ? `<div class="k">TVA ${esc(c.tvaIntra)}</div>` : ''}</div></div>`;
  },
  tableTVA(t) {
    const rows = Object.entries(t.tva).filter(([, v]) => v.base);
    if (!rows.length) return '<div></div>';
    return `<table class="tva"><tr><th>Taux TVA</th><th>Base HT</th><th>Montant TVA</th></tr>${rows.map(([k, v]) => `<tr><td>${fmtP(k, k % 1 ? 1 : 0)}</td><td>${fmtE(v.base)}</td><td>${fmtE(v.montant)}</td></tr>`).join('')}</table>`;
  },
  mentionsTVA(autoliq, client) {
    let m = '';
    if (autoliq) m += '<p><b>Autoliquidation :</b> TVA due par le preneur assujetti en application de l\'article 283-2 nonies du CGI.</p>';
    if (client?.type === 'Particulier') m += '<p>Les taux réduits de TVA (10 % ou 5,5 %) supposent la remise de l\'attestation simplifiée par le client pour les travaux dans un logement achevé depuis plus de deux ans.</p>';
    return m;
  },
  mentionsPaiement(echeance) {
    const E = DB.d.entreprise;
    return `<p>${echeance ? 'Date d\'échéance : <b>' + fmtD(echeance) + '</b>. ' : ''}Conditions de paiement : ${esc(E.conditionsPaiement)}. ${esc(E.escompte)}</p>
<p>En cas de retard de paiement, des pénalités au taux de trois fois le taux d'intérêt légal sont exigibles (art. L441-10 du Code de commerce), ainsi qu'une indemnité forfaitaire pour frais de recouvrement de 40 € pour les clients professionnels (art. D441-5).</p>
${E.iban ? `<p>Règlement par virement : ${esc(E.banque || '')} — IBAN <b>${esc(E.iban)}</b>${E.bic ? ' — BIC ' + esc(E.bic) : ''}</p>` : ''}`;
  },

  /* ----- Devis ----- */
  devis(d, { detail = false } = {}) {
    const c = byId('clients', d.clientId) || byId('clients', byId('affaires', d.affaireId)?.clientId);
    const af = byId('affaires', d.affaireId); const t = totauxDevis(d); const n = numerosDevis(d);
    let rows = '';
    for (const lot of d.lots) {
      rows += `<tr class="lot"><td>${n[lot.id]}</td><td colspan="5">${esc(lot.titre)}</td></tr>`;
      for (const l of lot.lignes) {
        if (l.type === 'texte') { rows += `<tr class="tx"><td></td><td colspan="5">${esc(l.designation)}</td></tr>`; continue; }
        const tl = t.lignes[l.id];
        rows += `<tr><td>${n[l.id]}</td><td>${esc(l.designation)}${l.description ? `<div class="ds">${esc(l.description).replace(/\n/g, '<br>')}</div>` : ''}${detail ? `<div class="ds">Déboursé unitaire ${fmtE(tl.dsU)}</div>` : ''}</td><td class="c">${esc(l.unite)}</td><td class="r">${fmtN(l.qte)}</td><td class="r">${fmtE(tl.pu)}</td><td class="r">${fmtE(tl.montant)}</td></tr>`;
      }
      const lt = t.lots.find(x => x.id === lot.id);
      rows += `<tr class="st"><td></td><td colspan="4">Sous-total ${esc(lot.titre)}</td><td class="r">${fmtE(lt.ht)}</td></tr>`;
    }
    const acompte = num(d.acompte) ? r2(t.ttc * num(d.acompte) / 100) : 0;
    const corps = this.entete('DEVIS', d.numero + (d.indice ? ' — indice ' + d.indice : ''), [['Date', fmtD(d.date)], ['Validité', d.validite + ' jours (' + fmtD(addDays(d.date, num(d.validite))) + ')'], ['Affaire', af?.numero], ['Votre contact', af?.conducteur]])
      + this.blocClient(c, d.objet, af?.ville ? `<div style="margin-top:3mm"><b>Lieu des travaux</b>${esc([af.adresse, af.ville].filter(Boolean).join(', '))}</div>` : '')
      + (d.intro ? `<div class="note" style="margin:0 0 5mm">${esc(d.intro).replace(/\n/g, '<br>')}</div>` : '')
      + `<table class="l"><thead><tr><th style="width:9mm">N°</th><th>Désignation</th><th class="c" style="width:12mm">Unité</th><th class="r" style="width:18mm">Quantité</th><th class="r" style="width:24mm">P.U. HT</th><th class="r" style="width:27mm">Montant HT</th></tr></thead><tbody>${rows}</tbody></table>`
      + `<div class="bas">${this.tableTVA(t)}<table class="tot"><tr><td>Total HT</td><td>${fmtE(t.brutHT)}</td></tr>${t.remise ? `<tr><td>Remise ${fmtP(d.remise)}</td><td>− ${fmtE(t.remise)}</td></tr><tr class="s"><td>Net HT</td><td>${fmtE(t.ht)}</td></tr>` : ''}<tr><td>TVA</td><td>${fmtE(t.totalTVA)}</td></tr><tr class="g"><td>Total TTC</td><td>${fmtE(t.ttc)}</td></tr>${acompte ? `<tr><td>Acompte à la commande (${fmtP(d.acompte, 0)})</td><td>${fmtE(acompte)}</td></tr>` : ''}</table></div>`
      + `<div class="cond"><h4>Conditions</h4>${d.delai ? `<p>Délai d'exécution : ${esc(d.delai)}.</p>` : ''}<p>Conditions de règlement : ${esc(d.conditions || DB.d.entreprise.conditionsPaiement)}.</p>${this.mentionsTVA(t.autoliq, c)}<p>${esc(DB.d.entreprise.piedDevis)}</p>${d.notes ? `<p>${esc(d.notes).replace(/\n/g, '<br>')}</p>` : ''}${DB.d.entreprise.mentionsLibres ? `<p>${esc(DB.d.entreprise.mentionsLibres)}</p>` : ''}</div>`
      + `<div class="sign"><div><b>Pour l'entreprise</b>${esc(af?.conducteur || '')}</div><div><b>Bon pour accord du client</b>Date, signature et cachet précédés de la mention « Bon pour accord »${d.signature ? `<br><img src="${d.signature}" style="max-height:22mm"><br><span class="k">Bon pour accord — signé par ${esc(d.signataire || '')} le ${esc(new Date(d.signeLe).toLocaleString('fr-FR'))}</span>` : ''}</div></div>`;
    return this.coquille('Devis ' + d.numero, corps);
  },
  /* Étude de prix interne (déboursés détaillés, ne pas transmettre au client) */
  etude(d) {
    const t = totauxDevis(d); const n = numerosDevis(d);
    let rows = '';
    for (const lot of d.lots) {
      rows += `<tr class="lot"><td>${n[lot.id]}</td><td colspan="8">${esc(lot.titre)}</td></tr>`;
      for (const l of lot.lignes) {
        if (l.type !== 'ouvrage') continue; const ds = debourse(l.composants); const tl = t.lignes[l.id];
        rows += `<tr><td>${n[l.id]}</td><td>${esc(l.designation)}<div class="ds">${(l.composants || []).map(c => esc(libComposant(c)) + ' : ' + fmtN(c.qte) + (c.perte ? ' (+' + c.perte + ' %)' : '') + ' × ' + fmtE(puComposant(c))).join(' · ')}</div></td><td class="r">${fmtN(l.qte)} ${esc(l.unite)}</td><td class="r">${fmtE(ds.mat)}</td><td class="r">${fmtE(ds.mo)}</td><td class="r">${fmtE(ds.mt + ds.st + ds.dv)}</td><td class="r">${fmtE(ds.total)}</td><td class="r">${fmtE(tl.pu)}</td><td class="r">${tl.dsU ? fmtN(tl.pu / tl.dsU) : '—'}</td></tr>`;
      }
    }
    const corps = this.entete('ÉTUDE DE PRIX', d.numero, [['Document interne', 'Ne pas transmettre'], ['Date', fmtD(d.date)]])
      + `<p><b>${esc(d.objet)}</b> — Coefficient de vente : ${fmtN(coefDevis(d))} (frais de chantier ${fmtP(d.fc)}, frais généraux ${fmtP(d.fg)}, bénéfice et aléas ${fmtP(d.benef)})</p>`
      + `<table class="l"><thead><tr><th>N°</th><th>Ouvrage et sous-détail</th><th class="r">Quantité</th><th class="r">Mat. /u</th><th class="r">M.O. /u</th><th class="r">Autres /u</th><th class="r">Déboursé /u</th><th class="r">P.V. /u</th><th class="r">Coef.</th></tr></thead><tbody>${rows}</tbody></table>`
      + `<div class="bas"><table class="tva"><tr><th>Poste</th><th>Déboursé</th><th>Part</th></tr>${Object.entries(CATS).map(([k, l]) => `<tr><td>${l}</td><td>${fmtE(t.ds[k])}</td><td>${fmtP(t.ds.total ? t.ds[k] / t.ds.total * 100 : 0)}</td></tr>`).join('')}<tr><td>Heures de main-d'œuvre</td><td>${fmtN(t.ds.heures)} h</td><td></td></tr></table>
<table class="tot"><tr><td>Déboursé sec total</td><td>${fmtE(t.ds.total)}</td></tr><tr><td>Prix de vente HT</td><td>${fmtE(t.ht)}</td></tr><tr class="s"><td>Marge brute</td><td>${fmtE(t.marge)}</td></tr><tr><td>Taux de marge</td><td>${fmtP(t.tauxMarge)}</td></tr><tr class="g"><td>Coefficient réel</td><td>${fmtN(t.coefReel)}</td></tr></table></div>`;
    return this.coquille('Étude ' + d.numero, corps);
  },

  /* ----- Factures, acomptes, situations, avoirs ----- */
  facture(f) {
    const t = totauxFacture(f); const af = byId('affaires', f.affaireId);
    const c = f.clientFige || byId('clients', f.clientId);
    const titre = { facture: 'FACTURE', acompte: 'FACTURE D\'ACOMPTE', situation: 'SITUATION DE TRAVAUX N° ' + (f.situationN || ''), avoir: 'AVOIR' }[f.type];
    const dv = byId('devis', f.devisId); const fo = f.factureOrigineId ? byId('factures', f.factureOrigineId) : null;
    let tableau;
    if (f.type === 'situation') {
      let lotCour = null, rows = '';
      for (const l of t.lignes) {
        if (l.lot !== lotCour) { lotCour = l.lot; rows += `<tr class="lot"><td colspan="7">${esc(l.lot)}</td></tr>`; }
        rows += `<tr><td>${esc(l.no)}</td><td>${esc(l.designation)}</td><td class="r">${fmtE(l.marche)}</td><td class="r">${fmtP(l.pc, 0)}</td><td class="r">${fmtE(l.cumul)}</td><td class="r">${fmtE(l.prec)}</td><td class="r">${fmtE(l.periode)}</td></tr>`;
      }
      tableau = `<table class="l"><thead><tr><th style="width:9mm">N°</th><th>Désignation</th><th class="r">Marché HT</th><th class="r">% cumulé</th><th class="r">Cumul HT</th><th class="r">Précédent</th><th class="r">Période HT</th></tr></thead><tbody>${rows}</tbody>
<tfoot><tr class="st"><td></td><td>Totaux</td><td class="r">${fmtE(t.marcheHT)}</td><td class="r">${fmtP(t.avancementGlobal)}</td><td class="r">${fmtE(t.travauxCumul)}</td><td class="r">${fmtE(t.travauxPrec)}</td><td class="r">${fmtE(t.travauxPeriode)}</td></tr></tfoot></table>`;
    } else {
      tableau = `<table class="l"><thead><tr><th style="width:11mm">N°</th><th>Désignation</th><th class="c" style="width:12mm">Unité</th><th class="r" style="width:18mm">Quantité</th><th class="r" style="width:24mm">P.U. HT</th><th class="r" style="width:13mm">TVA</th><th class="r" style="width:27mm">Montant HT</th></tr></thead><tbody>${t.lignes.map(l => l.type === 'texte' ? `<tr class="lot"><td colspan="7">${esc(l.designation)}</td></tr>` : `<tr><td>${esc(l.no || '')}</td><td>${esc(l.designation)}</td><td class="c">${esc(l.unite || '')}</td><td class="r">${fmtN(l.qte)}</td><td class="r">${fmtE(l.pu)}</td><td class="r">${t.autoliq ? '—' : fmtP(l.tva, l.tva % 1 ? 1 : 0)}</td><td class="r">${fmtE(l.montant)}</td></tr>`).join('')}</tbody></table>`;
    }
    const sg = f.type === 'avoir' ? '− ' : '';
    const tot = `<table class="tot">${f.type === 'situation' ? `<tr><td>Travaux cumulés HT</td><td>${fmtE(t.travauxCumul)}</td></tr><tr><td>Situations précédentes HT</td><td>− ${fmtE(t.travauxPrec)}</td></tr>` : ''}
${t.revision ? `<tr><td>Travaux de la période HT</td><td>${fmtE(t.travauxPeriode)}</td></tr><tr><td>Révision de prix (${esc(t.revisionInfo.index)} ${esc(t.revisionInfo.mois)} : ${fmtN(t.revisionInfo.In)} / ${fmtN(t.revisionInfo.I0)})</td><td>${t.revision < 0 ? '− ' : ''}${fmtE(Math.abs(t.revision))}</td></tr>` : ''}
<tr class="s"><td>Total HT${f.type === 'situation' ? ' de la période' : ''}</td><td>${sg}${fmtE(t.ht)}</td></tr><tr><td>TVA</td><td>${sg}${fmtE(t.totalTVA)}</td></tr><tr class="s"><td>Total TTC</td><td>${sg}${fmtE(t.ttc)}</td></tr>
${t.deductionAcompteTTC ? `<tr><td>Déduction acompte (TTC)</td><td>− ${fmtE(t.deductionAcompteTTC)}</td></tr>` : ''}${t.retenue ? `<tr><td>Retenue de garantie ${fmtP(f.tauxRetenue ?? DB.d.reglages.tauxRetenue, 0)}</td><td>− ${fmtE(t.retenue)}</td></tr>` : ''}
<tr class="g"><td>${f.type === 'avoir' ? 'Montant de l\'avoir' : 'Net à payer'}</td><td>${sg}${fmtE(t.net)}</td></tr></table>`;
    const corps = this.entete(titre, f.numero, [['Date', fmtD(f.date)], f.type !== 'avoir' && ['Échéance', fmtD(f.echeance)], ['Affaire', af?.numero], dv && ['Marché / devis', dv.numero], fo && ['Facture d\'origine', fo.numero], f.periode && ['Période', f.periode], c?.refClient && ['Votre référence', c.refClient]])
      + this.blocClient(c, f.objet || af?.nom, af?.ville ? `<div style="margin-top:3mm"><b>Chantier</b>${esc([af.nom, af.ville].filter(Boolean).join(' — '))}</div>` : '')
      + tableau + `<div class="bas">${this.tableTVA(t)}${tot}</div>`
      + `<div class="cond">${f.type !== 'avoir' ? this.mentionsPaiement(f.echeance) : '<p>Cet avoir vient en déduction des sommes dues ou fera l\'objet d\'un remboursement.</p>'}${this.mentionsTVA(t.autoliq, byId('clients', f.clientId))}${t.retenue ? '<p>Retenue de garantie de 5 % conformément à la loi n° 71-584 du 16 juillet 1971, libérable un an après la réception des travaux, sauf réserves.</p>' : ''}${f.notes ? `<p>${esc(f.notes)}</p>` : ''}</div>`;
    return this.coquille(titre + ' ' + (f.numero || ''), corps);
  },
  commande(c) {
    const fo = byId('fournisseurs', c.fournisseurId); const af = byId('affaires', c.affaireId);
    const ht = sum(c.lignes, l => num(l.qte) * num(l.pu));
    const corps = this.entete('BON DE COMMANDE', c.numero, [['Date', fmtD(c.date)], ['Livraison souhaitée', fmtD(c.dateLivraison)], ['Affaire', af?.numero]])
      + this.blocClient(fo ? { nom: fo.nom, adresse: fo.adresse, cp: fo.cp, ville: fo.ville } : null, af ? 'Chantier : ' + af.nom : 'Réapprovisionnement du stock', c.lieuLivraison ? `<div style="margin-top:3mm"><b>Lieu de livraison</b>${esc(c.lieuLivraison)}</div>` : '')
      + `<table class="l"><thead><tr><th>Référence</th><th>Désignation</th><th class="c">Unité</th><th class="r">Quantité</th><th class="r">P.U. HT</th><th class="r">Montant HT</th></tr></thead><tbody>${c.lignes.map(l => { const a = byId('articles', l.articleId); return `<tr><td>${esc(a?.ref || '')}</td><td>${esc(l.designation)}</td><td class="c">${esc(l.unite || a?.unite || '')}</td><td class="r">${fmtN(l.qte)}</td><td class="r">${fmtE(l.pu)}</td><td class="r">${fmtE(num(l.qte) * num(l.pu))}</td></tr>`; }).join('')}</tbody></table>`
      + `<div class="bas"><div></div><table class="tot"><tr class="g"><td>Total HT</td><td>${fmtE(ht)}</td></tr></table></div>${c.notes ? `<div class="note">${esc(c.notes)}</div>` : ''}<div class="cond"><p>Merci de rappeler le numéro de commande sur le bon de livraison et la facture.</p></div>`;
    return this.coquille('Commande ' + c.numero, corps);
  },
  relance(f, niveau) {
    const c = f.clientFige || byId('clients', f.clientId); const reste = resteFacture(f); const E = DB.d.entreprise;
    const txt = {
      1: `Sauf erreur de notre part, la facture n° ${f.numero} du ${fmtD(f.date)}, arrivée à échéance le ${fmtD(f.echeance)}, reste impayée pour un montant de ${fmtE(reste)}.\n\nNous vous remercions de bien vouloir procéder à son règlement dans les meilleurs délais. Si votre paiement a été effectué entre-temps, nous vous prions de ne pas tenir compte de ce courrier.`,
      2: `Malgré notre précédent rappel, la facture n° ${f.numero} du ${fmtD(f.date)}, échue depuis le ${fmtD(f.echeance)}, reste impayée pour un montant de ${fmtE(reste)}.\n\nNous vous demandons de régulariser cette situation sous huit jours. À défaut, des pénalités de retard et l'indemnité forfaitaire de recouvrement prévues par la loi pourront être appliquées.`,
      3: `MISE EN DEMEURE\n\nPar la présente, nous vous mettons en demeure de régler sous quinze jours la somme de ${fmtE(reste)} correspondant à la facture n° ${f.numero} du ${fmtD(f.date)}, échue le ${fmtD(f.echeance)}.\n\nÀ défaut de règlement dans ce délai, nous engagerons sans autre avis une procédure de recouvrement, les frais restant à votre charge, majorés des pénalités prévues à l'article L441-10 du Code de commerce.`
    }[niveau];
    const corps = this.entete(niveau === 3 ? 'MISE EN DEMEURE' : 'RELANCE', f.numero, [['Date', fmtD(today())], ['Niveau', niveau + ' / 3']]) + this.blocClient(c, 'Facture n° ' + f.numero)
      + `<p>Madame, Monsieur,</p><p>${esc(txt).replace(/\n/g, '<br>')}</p><p>Nous vous prions d'agréer, Madame, Monsieur, nos salutations distinguées.</p><p style="margin-top:12mm"><b>${esc(E.nom)}</b><br>Service comptabilité</p>`;
    return this.coquille('Relance ' + f.numero, corps);
  },
  contrat(ct) {
    const c = byId('clients', ct.clientId); const total = sum(ct.prestations, p => num(p.montantHT) * (p.mois || []).length);
    const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    const corps = this.entete('CONTRAT D\'ENTRETIEN', ct.numero, [['Début', fmtD(ct.debut)], ['Fin', fmtD(ct.fin)], ['Reconduction', ct.reconduction ? 'Tacite, annuelle' : 'Non']]) + this.blocClient(c, ct.objet)
      + `<table class="l"><thead><tr><th>Prestation</th><th>Périodicité</th><th class="r">Prix unitaire HT</th><th class="r">Montant annuel HT</th></tr></thead><tbody>${ct.prestations.map(p => `<tr><td>${esc(p.libelle)}</td><td>${(p.mois || []).map(m => MOIS[m - 1]).join(', ')}</td><td class="r">${fmtE(p.montantHT)}</td><td class="r">${fmtE(num(p.montantHT) * (p.mois || []).length)}</td></tr>`).join('')}</tbody></table>
<div class="bas"><div></div><table class="tot"><tr class="g"><td>Total annuel HT</td><td>${fmtE(total)}</td></tr></table></div>
<div class="cond"><p>Les prix sont révisables à chaque date anniversaire${ct.revision ? ' de ' + fmtP(ct.revision) : ''}. Chaque passage fait l'objet d'une facture.</p>${ct.notes ? `<p>${esc(ct.notes)}</p>` : ''}</div><div class="sign"><div><b>Pour l'entreprise</b></div><div><b>Le client</b>Date et signature</div></div>`;
    return this.coquille('Contrat ' + ct.numero, corps);
  },
  bilan(a) {
    const b = bilanAffaire(a); const c = byId('clients', a.clientId);
    const ligne = k => { const e = b.reel[k] - b.prevu[k]; return `<tr><td>${CATS[k]}</td><td class="r">${fmtE(b.prevu[k])}</td><td class="r">${fmtE(b.reel[k])}</td><td class="r">${e > 0 ? '+' : ''}${fmtE(e)}</td><td class="r">${b.prevu[k] ? fmtP(b.reel[k] / b.prevu[k] * 100, 0) : '—'}</td></tr>`; };
    const H = {}; DB.d.heures.filter(h => h.affaireId === a.id && estTravail(h)).forEach(h => { const k = h.salarieId ? nomDe('salaries', h.salarieId) : nomDe('materiel', h.materielId) + ' (engin)'; H[k] = (H[k] || 0) + num(h.h); });
    const photos = (a.documents || []).filter(d => /^data:image\//.test(d.data || '')).slice(0, 6);
    const ratio = b.prevu.heures ? b.reel.heures / (b.prevu.heures * Math.max(0.05, b.avancement / 100)) : 0;
    const verdict = !b.vendu ? 'Pas de marché accepté sur cette affaire.' : b.tauxProjete >= b.tauxPrevu - 1 ? `Chantier conforme à l'étude : marge ${fmtP(b.tauxProjete)} pour ${fmtP(b.tauxPrevu)} prévus.` : `Marge en retrait de ${fmtN(r2(b.tauxPrevu - b.tauxProjete))} points : ${fmtP(b.tauxProjete)} au lieu de ${fmtP(b.tauxPrevu)}.`;
    const ecarts = Object.keys(CATS).map(k => [k, b.reel[k] - b.prevu[k] * Math.max(0.05, b.avancement / 100)]).sort((x, y) => y[1] - x[1]);
    const corps = this.entete('BILAN DE CHANTIER', a.numero, [['Date', fmtD(today())], ['Réception', fmtD(a.dateReception)], ['Statut', a.statut], ['Document interne', 'Confidentiel']]) + this.blocClient(c, a.nom, a.ville ? `<div style="margin-top:3mm"><b>Lieu</b>${esc(a.ville)}</div>` : '')
      + `<div class="note" style="margin:0 0 5mm"><b>${esc(verdict)}</b>${ecarts[0][1] > 0 && b.vendu ? ` Principal écart : ${esc(CATS[ecarts[0][0]].toLowerCase())} (${fmtE0(ecarts[0][1])} au-delà du prévu à cet avancement).` : ''}${b.sansCouts ? ' Aucun coût réel saisi : la projection reprend le budget de l\'étude.' : ''}</div>`
      + `<table class="l"><thead><tr><th>Poste</th><th class="r">Prévu (étude)</th><th class="r">Réalisé</th><th class="r">Écart</th><th class="r">Consommé</th></tr></thead><tbody>${Object.keys(CATS).map(ligne).join('')}<tr class="st"><td>Total déboursés</td><td class="r">${fmtE(b.prevu.total)}</td><td class="r">${fmtE(b.reel.total)}</td><td class="r">${fmtE(b.reel.total - b.prevu.total)}</td><td class="r">${b.prevu.total ? fmtP(b.reel.total / b.prevu.total * 100, 0) : '—'}</td></tr><tr><td>Heures de main-d'œuvre</td><td class="r">${fmtN(r2(b.prevu.heures))} h</td><td class="r">${fmtN(r2(b.reel.heures))} h</td><td class="r">${fmtN(r2(b.reel.heures - b.prevu.heures))} h</td><td class="r">${ratio ? 'rendement ' + fmtP(100 / ratio, 0) : '—'}</td></tr></tbody></table>
<div class="bas"><table class="tva"><tr><th>Facturation</th><th>Montant</th></tr><tr><td>Engagé non facturé</td><td>${fmtE(b.engage)}</td></tr><tr><td>Facturé HT</td><td>${fmtE(b.facture)}</td></tr><tr><td>Encaissé TTC</td><td>${fmtE(b.encaisse)}</td></tr><tr><td>Reste à facturer HT</td><td>${fmtE(b.resteAFacturer)}</td></tr></table>
<table class="tot"><tr><td>Marché HT</td><td>${fmtE(b.vendu)}</td></tr><tr><td>Avancement</td><td>${fmtP(b.avancement, 0)}</td></tr><tr><td>Marge prévue</td><td>${fmtE(b.margePrevue)} (${fmtP(b.tauxPrevu)})</td></tr><tr class="g"><td>Marge finale estimée</td><td>${fmtE(b.margeProjetee)} (${fmtP(b.tauxProjete)})</td></tr></table></div>
<h4 style="margin:7mm 0 2mm;font-size:9pt;text-transform:uppercase;color:#555">Temps passés</h4><table class="l"><tbody>${Object.entries(H).sort((x, y) => y[1] - x[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r">${fmtN(r2(v))} h</td></tr>`).join('') || '<tr><td>Aucune heure saisie</td><td></td></tr>'}</tbody></table>
${photos.length ? `<div style="page-break-before:always"></div><h4 style="margin:0 0 3mm;font-size:9pt;text-transform:uppercase;color:#555">Photos du chantier</h4><div style="display:grid;grid-template-columns:1fr 1fr;gap:4mm">${photos.map(p => `<figure style="margin:0"><img src="${p.data}" style="width:100%;height:62mm;object-fit:cover;border-radius:1.5mm"><figcaption class="k" style="font-size:7.5pt;margin-top:1mm">${esc(p.nom)}</figcaption></figure>`).join('')}</div>` : ''}
<div class="cond"><h4>Leçons pour les prochains devis</h4><p>${esc(a.lecons || 'À compléter dans l\'onglet « Réception et garantie » de l\'affaire.').replace(/\n/g, '<br>')}</p>${a.reservesTexte ? `<h4>Réserves</h4><p>${esc(a.reservesTexte)}</p>` : ''}</div>`;
    return this.coquille('Bilan ' + a.numero, corps);
  }
};
const libComposant = c => {
  if (c.libelle) return c.libelle;
  if (c.type === 'article') return byId('articles', c.refId)?.designation || 'Fourniture';
  if (c.type === 'materiel') return byId('materiel', c.refId)?.nom || 'Matériel';
  if (c.type === 'mo') return byId('salaries', c.refId)?.nom || 'Main-d\'œuvre (taux moyen)';
  return c.type === 'st' ? 'Sous-traitance' : 'Divers';
};
async function imprimer(html, nom) { const ok = await Platform.pdf(html, nom); if (ok && Platform.bureau) toast('PDF enregistré', 'ok'); }
