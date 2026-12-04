/* Roseau Gestion — moteur de calcul : déboursé sec, prix de vente, devis, situations, rentabilité */
'use strict';
const CATS = { mat: 'Matériaux', mo: 'Main-d\'œuvre', mt: 'Matériel', st: 'Sous-traitance', dv: 'Divers' };
const TYPE_CAT = { article: 'mat', mo: 'mo', materiel: 'mt', st: 'st', divers: 'dv' };
const TVA_TAUX = [20, 10, 5.5, 0];
const UNITES = ['u', 'ens', 'ft', 'm', 'ml', 'm²', 'm³', 't', 'kg', 'h', 'j', 'l', 'mois', 'an'];

/* Prix unitaire d'un composant selon sa référence */
function puComposant(c) {
  if (c.puFixe) return num(c.pu);
  if (c.type === 'article' && c.refId) { const a = byId('articles', c.refId); if (a) return num(a.prixAchat); }
  if (c.type === 'materiel' && c.refId) { const m = byId('materiel', c.refId); if (m) return num(m.coutHoraire); }
  if (c.type === 'mo') { if (c.refId) { const s = byId('salaries', c.refId); if (s) return num(s.tauxHoraire); } return c.pu !== undefined && c.pu !== '' ? num(c.pu) : num(DB.d.reglages.tauxMO); }
  return num(c.pu);
}
/* Déboursé sec unitaire d'un ouvrage (ou d'une ligne de devis) */
function debourse(composants) {
  const r = { mat: 0, mo: 0, mt: 0, st: 0, dv: 0, heures: 0, total: 0 };
  for (const c of composants || []) {
    const q = num(c.qte) * (1 + num(c.perte) / 100);
    const m = q * puComposant(c);
    r[TYPE_CAT[c.type] || 'dv'] += m;
    if (c.type === 'mo') r.heures += q;
  }
  r.total = r.mat + r.mo + r.mt + r.st + r.dv;
  return r;
}
const coefDevis = d => (1 + num(d.fc) / 100) * (1 + num(d.fg) / 100) * (1 + num(d.benef) / 100);
const coefDefaut = () => { const R = DB.d.reglages; return (1 + num(R.fraisChantier) / 100) * (1 + num(R.fraisGeneraux) / 100) * (1 + num(R.benefice) / 100); };
function puLigne(l, d) {
  if (l.prixManuel) return num(l.puHT);
  const ds = debourse(l.composants).total;
  return r2(ds * (l.coef ? num(l.coef) : coefDevis(d)));
}
/* Totaux complets d'un devis */
function totauxDevis(d) {
  const af = byId('affaires', d.affaireId);
  const autoliq = !!(d.autoliquidation ?? af?.autoliquidation);
  const res = { lots: [], brutHT: 0, remise: 0, ht: 0, tva: {}, totalTVA: 0, ttc: 0, ds: { mat: 0, mo: 0, mt: 0, st: 0, dv: 0, heures: 0, total: 0 }, marge: 0, tauxMarge: 0, coefReel: 0, autoliq, lignes: {} };
  for (const lot of d.lots || []) {
    let lotHT = 0, lotDS = 0;
    for (const l of lot.lignes || []) {
      if (l.type !== 'ouvrage') continue;
      const pu = puLigne(l, d); const q = num(l.qte); const mt = r2(pu * q);
      const dsU = debourse(l.composants);
      lotHT += mt; lotDS += dsU.total * q;
      for (const k of ['mat', 'mo', 'mt', 'st', 'dv', 'heures']) res.ds[k] += dsU[k] * q;
      res.lignes[l.id] = { pu, montant: mt, dsU: dsU.total, ds: dsU.total * q, tva: autoliq ? 0 : num(l.tva ?? 20) };
    }
    res.lots.push({ id: lot.id, titre: lot.titre, ht: r2(lotHT), ds: lotDS, marge: lotHT - lotDS });
    res.brutHT += lotHT;
  }
  res.ds.total = res.ds.mat + res.ds.mo + res.ds.mt + res.ds.st + res.ds.dv;
  res.brutHT = r2(res.brutHT);
  res.remise = r2(res.brutHT * num(d.remise) / 100);
  res.ht = r2(res.brutHT - res.remise);
  const k = res.brutHT ? res.ht / res.brutHT : 1;
  for (const id in res.lignes) { const l = res.lignes[id]; res.tva[l.tva] = (res.tva[l.tva] || 0) + l.montant * k; }
  for (const t in res.tva) res.tva[t] = { base: r2(res.tva[t]) };
  /* l'arrondi de la répartition de la remise est reporté sur la plus grosse base : la somme des bases = HT exactement */
  const taux = Object.keys(res.tva); const ecart = r2(res.ht - taux.reduce((s, t) => s + res.tva[t].base, 0));
  if (taux.length && ecart) { const g = taux.reduce((a, b) => res.tva[b].base > res.tva[a].base ? b : a); res.tva[g].base = r2(res.tva[g].base + ecart); }
  for (const t in res.tva) { res.tva[t].montant = r2(res.tva[t].base * num(t) / 100); res.totalTVA += res.tva[t].montant; }
  res.totalTVA = r2(res.totalTVA); res.ttc = r2(res.ht + res.totalTVA);
  res.marge = res.ht - res.ds.total; res.tauxMarge = res.ht ? res.marge / res.ht * 100 : 0; res.coefReel = res.ds.total ? res.ht / res.ds.total : 0;
  return res;
}
/* Numérotation des lignes : 1, 1.1, 1.2… */
function numerosDevis(d) { const n = {}; (d.lots || []).forEach((lot, i) => { n[lot.id] = String(i + 1); let j = 0; lot.lignes.forEach(l => { if (l.type === 'ouvrage') n[l.id] = (i + 1) + '.' + (++j); }); }); return n; }

/* ---------- Factures ---------- */
const devisAccepte = affaireId => DB.d.devis.filter(d => d.affaireId === affaireId && d.statut === 'Accepté').sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
const facturesAffaire = (affaireId, sauf) => DB.d.factures.filter(f => f.affaireId === affaireId && f.id !== sauf && f.statut !== 'Brouillon' && f.statut !== 'Annulée');
/* Avancement cumulé des situations précédentes */
function cumulsPrecedents(f) {
  const prec = DB.d.factures.filter(x => x.type === 'situation' && x.devisId === f.devisId && x.id !== f.id && x.statut !== 'Annulée' && (x.situationN || 0) < (f.situationN || 0));
  const der = prec.sort((a, b) => b.situationN - a.situationN)[0];
  return { avanc: der?.avancements || {}, ht: sum(prec, x => totauxFacture(x).travauxPeriode), acompteDeduit: sum(prec, x => totauxFacture(x).deductionAcompte), derniere: der };
}
function totauxFacture(f) {
  if (f.figee) return f.figee; // facture émise : montants figés (inaltérabilité)
  const af = byId('affaires', f.affaireId); const R = DB.d.reglages;
  const autoliq = !!(f.autoliquidation ?? af?.autoliquidation);
  const res = { lignes: [], travauxCumul: 0, travauxPrec: 0, travauxPeriode: 0, ht: 0, tva: {}, totalTVA: 0, ttc: 0, deductionAcompte: 0, deductionAcompteTTC: 0, retenue: 0, net: 0, autoliq, avancementGlobal: 0, marcheHT: 0 };
  const addTva = (taux, base) => { taux = autoliq ? 0 : num(taux); res.tva[taux] = (res.tva[taux] || 0) + base; };
  if (f.type === 'situation') {
    const d = byId('devis', f.devisId); if (!d) return res;
    const td = totauxDevis(d); const prec = cumulsPrecedents(f); const num_ = numerosDevis(d);
    const kRem = td.brutHT ? td.ht / td.brutHT : 1;
    res.marcheHT = td.ht;
    for (const lot of d.lots) for (const l of lot.lignes) {
      if (l.type !== 'ouvrage') continue;
      const tl = td.lignes[l.id]; const marche = tl.montant * kRem;
      const pc = num(f.avancements?.[l.id]); const pp = num(prec.avanc[l.id]);
      const cum = marche * pc / 100, pr = marche * pp / 100;
      res.lignes.push({ id: l.id, no: num_[l.id], lot: lot.titre, designation: l.designation, unite: l.unite, qte: l.qte, pu: tl.pu, marche, pc, pp, cumul: cum, prec: pr, periode: cum - pr, tva: tl.tva });
      res.travauxCumul += cum; res.travauxPrec += pr; addTva(tl.tva, cum - pr);
    }
    res.travauxCumul = r2(res.travauxCumul); res.travauxPrec = r2(res.travauxPrec); res.travauxPeriode = r2(res.travauxCumul - res.travauxPrec);
    res.avancementGlobal = res.marcheHT ? res.travauxCumul / res.marcheHT * 100 : 0;
    // Déduction de l'acompte au prorata de l'avancement
    const acomptes = DB.d.factures.filter(x => x.type === 'acompte' && x.affaireId === f.affaireId && x.statut !== 'Annulée' && x.statut !== 'Brouillon');
    const acompteHT = sum(acomptes, x => totauxFacture(x).ht);
    if (acompteHT > 0 && f.deduireAcompte !== false) {
      const cible = Math.min(acompteHT, acompteHT * res.avancementGlobal / 100);
      res.deductionAcompte = r2(Math.max(0, cible - prec.acompteDeduit));
    }
    // Révision de prix : P = P0 × (a + (1 − a) × In / I0)
    const rev = af?.revision;
    if (rev?.actif && DB.d.reglages.auto?.revision !== false && res.travauxPeriode) {
      const serie = (DB.d.reglages.index?.[rev.index] || []).slice().sort((x, y) => x.mois.localeCompare(y.mois));
      const val = m => num(serie.find(x => x.mois === m)?.v) || num(serie.filter(x => x.mois <= m).at(-1)?.v);
      const mois = f.moisIndex || (f.date || today()).slice(0, 7); const I0 = val(rev.moisBase || ''); const In = val(mois); const a = rev.fixe === '' || rev.fixe === undefined ? 0.125 : num(rev.fixe);
      if (I0 && In) { const k = a + (1 - a) * In / I0; res.revision = r2(res.travauxPeriode * (k - 1)); res.revisionInfo = { index: rev.index, I0, In, mois, moisBase: rev.moisBase, k, a }; addTva(res.lignes[0]?.tva ?? 20, res.revision); }
    }
    res.ht = r2(res.travauxPeriode + (res.revision || 0));
  } else {
    for (const l of f.lignes || []) {
      if (l.type === 'texte') { res.lignes.push(l); continue; }
      const mt = r2(num(l.qte) * num(l.pu)); res.lignes.push({ ...l, montant: mt }); res.ht += mt; addTva(l.tva ?? R.tvaDefaut, mt);
    }
    res.ht = r2(res.ht);
    if (f.type === 'facture' && f.deduireAcompte) {
      const acomptes = DB.d.factures.filter(x => x.type === 'acompte' && x.affaireId === f.affaireId && x.statut !== 'Annulée' && x.statut !== 'Brouillon');
      res.deductionAcompte = r2(sum(acomptes, x => totauxFacture(x).ht));
    }
  }
  const kAc = res.ht ? (res.ht - res.deductionAcompte) / res.ht : 1;
  for (const t in res.tva) { const base = r2(res.tva[t] * (f.type === 'avoir' ? 1 : 1)); res.tva[t] = { base, montant: r2(base * num(t) / 100) }; res.totalTVA += res.tva[t].montant; }
  res.totalTVA = r2(res.totalTVA); res.ttc = r2(res.ht + res.totalTVA);
  res.deductionAcompteTTC = r2(res.deductionAcompte * (res.ht ? res.ttc / res.ht : 1));
  if (f.retenue && f.type !== 'acompte' && f.type !== 'avoir') res.retenue = r2((res.ttc - res.deductionAcompteTTC) * num(f.tauxRetenue ?? R.tauxRetenue) / 100);
  res.net = r2(res.ttc - res.deductionAcompteTTC - res.retenue);
  void kAc;
  return res;
}
const payeFacture = f => r2(sum(f.paiements || [], p => p.montant));
const resteFacture = f => r2(totauxFacture(f).net - payeFacture(f));
function etatPaiement(f) {
  if (f.statut === 'Brouillon' || f.statut === 'Annulée') return f.statut;
  if (f.type === 'avoir') return 'Avoir';
  const reste = resteFacture(f);
  if (reste <= 0.009) return 'Payée';
  if (f.echeance && f.echeance < today()) return 'En retard';
  return payeFacture(f) > 0 ? 'Payée partiellement' : 'Émise';
}
const pillPaiement = e => pill(e, { 'Payée': 'ok', 'En retard': 'bad', 'Payée partiellement': 'warn', 'Émise': 'info', 'Brouillon': '', 'Avoir': 'acc', 'Annulée': '' }[e] || '');

/* ---------- Stock ---------- */
const stockArticle = id => r2(sum(DB.d.mouvements.filter(m => m.articleId === id), m => m.type === 'sortie' ? -num(m.qte) : num(m.qte)));

/* ---------- Rentabilité d'une affaire : prévu / engagé / réalisé ---------- */
function bilanAffaire(a) {
  const d = devisAccepte(a.id) || DB.d.devis.filter(x => x.affaireId === a.id && x.statut !== 'Remplacé' && x.statut !== 'Refusé').sort((x, y) => (y.date || '').localeCompare(x.date || ''))[0];
  const td = d ? totauxDevis(d) : null;
  const prevu = { mat: td?.ds.mat || 0, mo: td?.ds.mo || 0, mt: td?.ds.mt || 0, st: td?.ds.st || 0, dv: td?.ds.dv || 0, heures: td?.ds.heures || 0 };
  prevu.total = prevu.mat + prevu.mo + prevu.mt + prevu.st + prevu.dv;
  const reel = { mat: 0, mo: 0, mt: 0, st: 0, dv: 0, heures: 0 };
  const PT = DB.d.reglages.pointage || {};
  reel.trajet = 0; reel.indemnites = 0;
  for (const h of DB.d.heures.filter(h => h.affaireId === a.id)) {
    if (h.materielId) { const m = byId('materiel', h.materielId); reel.mt += num(h.h) * num(m?.coutHoraire); continue; }
    const s = byId('salaries', h.salarieId); const taux = num(s?.tauxHoraire || DB.d.reglages.tauxMO);
    if (h.type === 'trajet') { const hc = PT.trajetCout === 'tout' ? num(h.h) : PT.trajetCout === 'aucun' ? 0 : num(h.supp); reel.mo += hc * taux; reel.trajet += num(h.h); continue; }
    reel.mo += num(h.h) * taux; reel.heures += num(h.h);
    const ind = (h.panier ? num(PT.panier) : 0) + (h.gd ? num(PT.grandDep) : 0); reel.mo += ind; reel.indemnites += ind;
  }
  const catFrais = c => /mat[ée]ri|fourniture|outillage/i.test(c || '') ? 'mat' : /location/i.test(c || '') ? 'mt' : 'dv';
  for (const fr of (DB.d.frais || []).filter(x => x.affaireId === a.id)) reel[catFrais(fr.cat)] += num(fr.ht);
  const catFF = { 'Matériaux': 'mat', 'Location matériel': 'mt', 'Sous-traitance': 'st', 'Divers': 'dv', 'Transport': 'dv' };
  for (const ff of DB.d.facturesFournisseurs.filter(x => x.affaireId === a.id)) reel[catFF[ff.categorie] || 'mat'] += num(ff.montantHT);
  for (const m of DB.d.mouvements.filter(x => x.affaireId === a.id && x.type === 'sortie')) { const ar = byId('articles', m.articleId); reel.mat += num(m.qte) * num(m.pu ?? ar?.prixAchat); }
  reel.total = reel.mat + reel.mo + reel.mt + reel.st + reel.dv;
  // Engagé : commandes passées non encore facturées
  let engage = 0;
  for (const c of DB.d.commandes.filter(x => x.affaireId === a.id && x.statut !== 'Brouillon' && x.statut !== 'Facturée' && x.statut !== 'Annulée')) engage += sum(c.lignes, l => num(l.qte) * num(l.pu));
  for (const l of (DB.d.locations || []).filter(x => x.affaireId === a.id && !x.facturee)) engage += (num(l.qte) || 1) * num(l.pu);
  const vendu = td && d.statut === 'Accepté' ? td.ht : 0;
  const factures = facturesAffaire(a.id);
  const facture = r2(sum(factures, f => { const t = totauxFacture(f); return (f.type === 'avoir' ? -1 : 1) * (f.type === 'acompte' ? 0 : t.ht); }));
  const acomptes = r2(sum(factures.filter(f => f.type === 'acompte'), f => totauxFacture(f).ht));
  const encaisse = r2(sum(factures, f => payeFacture(f)));
  const sit = factures.filter(f => f.type === 'situation').sort((x, y) => y.situationN - x.situationN)[0];
  let avancement = sit ? totauxFacture(sit).avancementGlobal : (factures.some(f => f.type === 'facture') ? 100 : 0);
  if (a.avancementManuel !== undefined && a.avancementManuel !== '') avancement = num(a.avancementManuel);
  const sansCouts = reel.total + engage === 0;
  const coutFinal = sansCouts ? prevu.total : avancement > 5 ? Math.max(reel.total + engage, reel.total / (avancement / 100)) : Math.max(prevu.total, reel.total + engage);
  const margePrevue = vendu - prevu.total;
  const margeProjetee = vendu - coutFinal;
  const conso = prevu.total ? (reel.total + engage) / prevu.total * 100 : 0;
  return { devis: d, td, vendu, prevu, reel, engage, facture, acomptes, encaisse, avancement, coutFinal, margePrevue, margeProjetee, tauxPrevu: vendu ? margePrevue / vendu * 100 : 0, tauxProjete: vendu ? margeProjetee / vendu * 100 : 0, conso, sansCouts, resteAFacturer: Math.max(0, vendu - facture) };
}

/* ---------- Alertes générales ---------- */
function alertes() {
  const A = []; const t = today(); const dans30 = addDays(t, 30);
  for (const f of DB.d.factures) { const e = etatPaiement(f); if (e === 'En retard') A.push({ n: 'bad', t: `Facture ${f.numero} en retard de ${daysBetween(f.echeance, t)} j — reste ${fmtE(resteFacture(f))}`, l: '#/factures/' + f.id }); }
  for (const d of DB.d.devis) if (d.statut === 'Envoyé') { const fin = addDays(d.date, num(d.validite || 30)); if (fin < t) A.push({ n: 'warn', t: `Devis ${d.numero} expiré le ${fmtD(fin)} sans réponse`, l: '#/devis/' + d.id }); else if (daysBetween(d.date, t) >= 15 && !(d.relances || []).length) A.push({ n: 'info', t: `Devis ${d.numero} envoyé il y a ${daysBetween(d.date, t)} j : relancer le client`, l: '#/devis/' + d.id }); }
  for (const a of DB.d.affaires) {
    if (['Signé', 'En cours'].includes(a.statut)) { const b = bilanAffaire(a); if (b.prevu.total && b.conso > num(DB.d.reglages.seuilDepassement) && b.conso > b.avancement + 10) A.push({ n: b.conso > 100 ? 'bad' : 'warn', t: `${a.nom} : ${fmtP(b.conso, 0)} du budget consommé pour ${fmtP(b.avancement, 0)} d'avancement`, l: '#/affaires/' + a.id }); }
    if (a.ao?.estAO && a.ao.dateLimite && a.ao.dateLimite >= t && a.ao.dateLimite <= addDays(t, 10) && !a.ao.depose) A.push({ n: 'warn', t: `Appel d'offres « ${a.nom} » à remettre le ${fmtD(a.ao.dateLimite)}`, l: '#/affaires/' + a.id });
    if (a.dateReception) { const lib = addMonths(a.dateReception, 12); const rg = sum(facturesAffaire(a.id), f => totauxFacture(f).retenue); if (rg > 0 && !a.rgLiberee && lib <= dans30) A.push({ n: 'info', t: `Retenue de garantie ${a.nom} (${fmtE(rg)}) libérable le ${fmtD(lib)}`, l: '#/affaires/' + a.id }); }
  }
  const nPt = (DB.d.pointages || []).filter(p => p.etat && p.etat !== 'classe').length;
  if (nPt) A.push({ n: 'warn', t: `${nPt} fiche${nPt > 1 ? 's' : ''} de pointage à rattacher (chantier, personne ou matériel non reconnu)`, l: '#/pointage/rattacher' });
  const ech = DB.d.reglages.auto?.echeances !== false;
  for (const s of DB.d.salaries.filter(s => ech && s.actif !== false)) for (const h of s.habilitations || []) if (h.echeance && h.echeance <= dans30) A.push({ n: h.echeance < t ? 'bad' : 'warn', t: `${s.nom} : ${h.nom} ${h.echeance < t ? 'expirée' : 'expire'} le ${fmtD(h.echeance)}`, l: '#/ressources/salaries' });
  for (const m of DB.d.materiel.filter(m => ech && m.actif !== false)) for (const e of m.echeances || []) if (e.date && e.date <= dans30) A.push({ n: e.date < t ? 'bad' : 'warn', t: `${m.nom} : ${e.libelle} ${e.date < t ? 'dépassée' : 'prévue'} le ${fmtD(e.date)}`, l: '#/ressources/materiel' });
  for (const s of DB.d.soustraitants.filter(() => ech)) for (const doc of s.documents || []) if (doc.echeance && doc.echeance <= dans30) A.push({ n: doc.echeance < t ? 'bad' : 'warn', t: `${s.nom} : ${doc.nom} ${doc.echeance < t ? 'expiré(e)' : 'expire'} le ${fmtD(doc.echeance)}`, l: '#/ressources/soustraitants' });
  for (const a of DB.d.articles.filter(a => a.stocke && num(a.seuil) > 0)) { const q = stockArticle(a.id); if (q <= num(a.seuil)) A.push({ n: q <= 0 ? 'bad' : 'warn', t: `Stock bas : ${a.designation} (${fmtN(q)} ${a.unite}, seuil ${fmtN(a.seuil)})`, l: '#/stock' }); }
  for (const c of DB.d.contrats.filter(c => c.statut !== 'Terminé')) { for (const p of c.passages || []) if (!p.fait && p.date >= t && p.date <= addDays(t, 21)) A.push({ n: 'info', t: `Entretien ${c.objet} : ${p.prestation} prévu le ${fmtD(p.date)}`, l: '#/contrats/' + c.id }); if (c.fin && c.fin <= addDays(t, 60) && c.fin >= t) A.push({ n: 'warn', t: `Contrat ${c.numero} arrive à échéance le ${fmtD(c.fin)}`, l: '#/contrats/' + c.id }); }
  for (const ff of DB.d.facturesFournisseurs) if (!ff.payee && ff.echeance && ff.echeance < t) A.push({ n: 'warn', t: `Facture fournisseur ${ff.numero} (${nomDe('fournisseurs', ff.fournisseurId)}) échue le ${fmtD(ff.echeance)}`, l: '#/achats/factures' });
  const ord = { bad: 0, warn: 1, info: 2 }; return A.sort((a, b) => ord[a.n] - ord[b.n]);
}
