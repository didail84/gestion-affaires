/* Roseau Gestion — vues générales : tableau de bord, recherche, réglages, connexion */
'use strict';
const V = {};
const MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/* Graphique en barres groupées (SVG) */
function graphBarres(labels, series, { h = 220, fmt = fmtE0 } = {}) {
  const W = 760, P = { l: 64, r: 10, t: 12, b: 26 };
  const max = Math.max(1, ...series.flatMap(s => s.v.map(v => Math.abs(v))));
  const pas = Math.pow(10, Math.floor(Math.log10(max))); const top = Math.ceil(max / pas) * pas;
  const iw = W - P.l - P.r, ih = h - P.t - P.b, gw = iw / labels.length, bw = Math.min(26, (gw - 8) / series.length);
  let g = '';
  for (let i = 0; i <= 4; i++) { const y = P.t + ih - ih * i / 4; g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}" stroke="var(--line2)"/><text x="${P.l - 6}" y="${y + 4}" text-anchor="end">${esc(fmt(top * i / 4))}</text>`; }
  labels.forEach((lb, i) => {
    const x0 = P.l + gw * i + (gw - bw * series.length) / 2;
    series.forEach((s, j) => { const v = s.v[i] || 0; const bh = ih * Math.abs(v) / top; g += `<rect x="${x0 + j * bw}" y="${P.t + ih - bh}" width="${bw - 2}" height="${bh}" rx="2" fill="${s.c}"><title>${esc(s.n)} — ${esc(lb)} : ${esc(fmt(v))}</title></rect>`; });
    g += `<text x="${P.l + gw * i + gw / 2}" y="${h - 8}" text-anchor="middle">${esc(lb)}</text>`;
  });
  return `<div class="chart"><svg viewBox="0 0 ${W} ${h}">${g}</svg><div class="legend">${series.map(s => `<span><i style="background:${s.c}"></i>${esc(s.n)}</span>`).join('')}</div></div>`;
}
function graphLigne(labels, series, { h = 220, fmt = fmtE0 } = {}) {
  const W = 760, P = { l: 70, r: 12, t: 12, b: 26 };
  const vals = series.flatMap(s => s.v); const max = Math.max(0, ...vals), min = Math.min(0, ...vals); const amp = (max - min) || 1;
  const iw = W - P.l - P.r, ih = h - P.t - P.b; const X = i => P.l + iw * i / Math.max(1, labels.length - 1); const Y = v => P.t + ih - ih * (v - min) / amp;
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = min + amp * i / 4; g += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line2)"/><text x="${P.l - 6}" y="${Y(v) + 4}" text-anchor="end">${esc(fmt(v))}</text>`; }
  if (min < 0) g += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--bad)" stroke-dasharray="3 3"/>`;
  series.forEach(s => { g += `<polyline fill="none" stroke="${s.c}" stroke-width="2.2" points="${s.v.map((v, i) => X(i) + ',' + Y(v)).join(' ')}"/>` + s.v.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="3" fill="${s.c}"><title>${esc(labels[i])} : ${esc(fmt(v))}</title></circle>`).join(''); });
  labels.forEach((lb, i) => { if (labels.length <= 14 || i % 2 === 0) g += `<text x="${X(i)}" y="${h - 8}" text-anchor="middle">${esc(lb)}</text>`; });
  return `<div class="chart"><svg viewBox="0 0 ${W} ${h}">${g}</svg><div class="legend">${series.map(s => `<span><i style="background:${s.c}"></i>${esc(s.n)}</span>`).join('')}</div></div>`;
}
const COUL = { a: '#2f6b4f', b: '#c58b2a', c: '#5b8fb9', d: '#b4372e', e: '#8a6fb0' };

/* ---------- Tableau de bord ---------- */
V.tableau = () => {
  const t = today(), an = t.slice(0, 4);
  const fac = DB.d.factures.filter(f => f.statut !== 'Brouillon' && f.statut !== 'Annulée');
  const caAn = sum(fac.filter(f => f.date?.startsWith(an) && f.type !== 'acompte'), f => (f.type === 'avoir' ? -1 : 1) * totauxFacture(f).ht);
  const actives = DB.d.affaires.filter(a => ['Signé', 'En cours'].includes(a.statut));
  const bilans = actives.map(a => ({ a, b: bilanAffaire(a) }));
  const carnet = sum(bilans, x => x.b.resteAFacturer);
  const devisEnv = DB.d.devis.filter(d => d.statut === 'Envoyé');
  const decides = DB.d.devis.filter(d => ['Accepté', 'Refusé'].includes(d.statut) && d.date?.startsWith(an));
  const transfo = decides.length ? decides.filter(d => d.statut === 'Accepté').length / decides.length * 100 : 0;
  const impayes = fac.filter(f => etatPaiement(f) === 'En retard'); const totImp = sum(impayes, resteFacture);
  const aEncaisser = sum(fac.filter(f => f.type !== 'avoir'), f => Math.max(0, resteFacture(f)));
  const margeMoy = bilans.length ? sum(bilans, x => x.b.margeProjetee) / Math.max(1, sum(bilans, x => x.b.vendu)) * 100 : 0;
  // CA mensuel
  const lab = [], vF = [], vE = [];
  for (let i = 11; i >= 0; i--) { const m = addMonths(t.slice(0, 7) + '-01', -i).slice(0, 7); lab.push(MOIS_C[+m.slice(5) - 1]); vF.push(sum(fac.filter(f => f.date?.startsWith(m) && f.type !== 'acompte'), f => (f.type === 'avoir' ? -1 : 1) * totauxFacture(f).ht)); vE.push(sum(fac.flatMap(f => f.paiements || []).filter(p => p.date?.startsWith(m)), p => p.montant) / 1.2); }
  const al = alertes();
  return {
    titre: 'Tableau de bord',
    html: `<div class="head"><div><h1>Bonjour${DB.user ? ' ' + esc(DB.user.nom.split(' ')[0]) : ''}</h1><div class="sub">${esc(new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))} — ${esc(DB.d.entreprise.nom)}</div></div>
<div class="actions">${peut('affaires') && !lectureSeule() ? '<button class="btn" onclick="nouvelleAffaire()">+ Affaire</button><button class="btn pri" onclick="nouveauDevisRapide()">+ Devis</button>' : ''}</div></div>
<div class="grid g5">${kpi('Chiffre d\'affaires ' + an, fmtE0(caAn), 'facturé HT')}${kpi('Carnet de commandes', fmtE0(carnet), actives.length + ' chantiers signés ou en cours')}${kpi('Marge projetée', fmtP(margeMoy), 'sur les chantiers actifs', margeMoy < num(DB.d.reglages.seuilMarge) ? 'warn-t' : 'ok-t')}${kpi('Devis en attente', fmtE0(sum(devisEnv, d => totauxDevis(d).ht)), devisEnv.length + ' devis — transformation ' + fmtP(transfo, 0))}${kpi('À encaisser', fmtE0(aEncaisser), impayes.length ? `<span class="bad-t">dont ${fmtE0(totImp)} en retard</span>` : 'aucun retard', impayes.length ? 'bad-t' : '')}</div>
<div class="grid mt" style="grid-template-columns:1.6fr 1fr">
<div class="card"><h2>Facturé et encaissé — 12 derniers mois (HT)</h2>${graphBarres(lab, [{ n: 'Facturé HT', v: vF, c: COUL.a }, { n: 'Encaissé (HT estimé)', v: vE, c: COUL.c }])}</div>
<div class="card"><h2>À traiter <span class="pill ${al.some(a => a.n === 'bad') ? 'bad' : 'info'}">${al.length}</span></h2><div class="alerts" style="max-height:290px;overflow:auto">${al.length ? al.map(a => `<div class="alert ${a.n}" onclick="location.hash='${a.l}'">${esc(a.t)}</div>`).join('') : '<div class="empty">Rien d\'urgent. Tout est à jour.</div>'}</div></div></div>
<div class="card mt"><h2>Chantiers actifs</h2>${tableau({ id: 'tbActifs', rows: bilans, onRow: x => location.hash = '#/affaires/' + x.a.id, cols: [
  { l: 'Affaire', v: x => x.a.nom, h: x => `<b>${esc(x.a.nom)}</b><div class="mut small">${esc(x.a.numero)} · ${esc(nomDe('clients', x.a.clientId))}</div>` },
  { l: 'Statut', v: x => x.a.statut, h: x => pillStatutAffaire(x.a.statut) },
  { l: 'Marché HT', num: 1, v: x => x.b.vendu, h: x => fmtE0(x.b.vendu) },
  { l: 'Avancement', v: x => x.b.avancement, h: x => `<div class="split"><div style="flex:1">${bar(x.b.avancement)}</div><span class="small">${fmtP(x.b.avancement, 0)}</span></div>` },
  { l: 'Budget consommé', v: x => x.b.conso, h: x => `<div class="split"><div style="flex:1">${bar(x.b.conso, x.b.conso > x.b.avancement + 10 ? 'bad' : x.b.conso > x.b.avancement ? 'warn' : '')}</div><span class="small">${fmtP(x.b.conso, 0)}</span></div>` },
  { l: 'Marge projetée', num: 1, v: x => x.b.tauxProjete, h: x => `<span class="${x.b.tauxProjete < num(DB.d.reglages.seuilMarge) ? 'bad-t' : 'ok-t'}">${fmtE0(x.b.margeProjetee)} · ${fmtP(x.b.tauxProjete)}</span>` },
  { l: 'Reste à facturer', num: 1, v: x => x.b.resteAFacturer, h: x => fmtE0(x.b.resteAFacturer) }
] })}</div>`
  };
};
const pillStatutAffaire = s => pill(s, { 'Prospection': '', 'Étude': 'info', 'Devis envoyé': 'info', 'Signé': 'acc', 'En cours': 'warn', 'Réceptionné': 'ok', 'Clôturé': 'ok', 'Perdu': 'bad' }[s] || '');
const pillStatutDevis = s => pill(s, { 'Brouillon': '', 'Envoyé': 'info', 'Accepté': 'ok', 'Refusé': 'bad', 'Remplacé': '' }[s] || '');

/* ---------- Recherche globale ---------- */
function rechercheGlobale(q) {
  q = norm(q); if (q.length < 2) return [];
  const R = []; const m = (...v) => v.some(x => norm(x).includes(q));
  DB.d.affaires.forEach(a => m(a.nom, a.numero, a.ville, nomDe('clients', a.clientId)) && R.push({ t: a.nom, s: 'Affaire ' + a.numero, l: '#/affaires/' + a.id }));
  DB.d.clients.forEach(c => m(c.nom, c.contact, c.ville, c.email) && R.push({ t: c.nom, s: 'Client · ' + (c.ville || ''), l: '#/clients/' + c.id }));
  DB.d.devis.forEach(d => m(d.numero, d.objet) && R.push({ t: d.numero + ' — ' + d.objet, s: 'Devis · ' + fmtE(totauxDevis(d).ht) + ' HT', l: '#/devis/' + d.id }));
  DB.d.factures.forEach(f => m(f.numero, f.objet, nomDe('clients', f.clientId)) && R.push({ t: (f.numero || 'Brouillon') + ' — ' + nomDe('clients', f.clientId), s: 'Facture · ' + fmtE(totauxFacture(f).net), l: '#/factures/' + f.id }));
  DB.d.ouvrages.forEach(o => m(o.code, o.designation) && R.push({ t: o.code + ' ' + o.designation, s: 'Ouvrage', l: '#/bibliotheque/ouvrages' }));
  DB.d.articles.forEach(a => m(a.ref, a.designation, a.codeBarre) && R.push({ t: a.ref + ' ' + a.designation, s: 'Article · ' + fmtE(a.prixAchat), l: '#/bibliotheque/articles' }));
  DB.d.fournisseurs.forEach(f => m(f.nom, f.categorie) && R.push({ t: f.nom, s: 'Fournisseur · ' + (f.categorie || ''), l: '#/achats/fournisseurs' }));
  DB.d.commandes.forEach(c => m(c.numero) && R.push({ t: c.numero, s: 'Commande · ' + nomDe('fournisseurs', c.fournisseurId), l: '#/achats/commandes' }));
  return R.slice(0, 30);
}

/* ---------- Réglages ---------- */
const CHAMPS_ENT = [
  { k: 'nom', l: 'Raison sociale', req: 1, w: 8 }, { k: 'forme', l: 'Forme juridique', w: 4 },
  { k: 'service', l: 'Service / agence (sous le nom)', w: 12 },
  { k: 'adresse', l: 'Adresse', w: 12 }, { k: 'cp', l: 'Code postal', w: 3 }, { k: 'ville', l: 'Ville', w: 5 }, { k: 'tel', l: 'Téléphone', w: 4 },
  { k: 'email', l: 'E-mail', w: 6 }, { k: 'web', l: 'Site internet', w: 6 },
  { k: 'siret', l: 'SIRET', w: 4 }, { k: 'tvaIntra', l: 'N° TVA intracommunautaire', w: 4 }, { k: 'ape', l: 'Code APE', w: 2 }, { k: 'capital', l: 'Capital (€)', w: 2 },
  { k: 'rcs', l: 'RCS (ville et numéro)', w: 6 }, { k: 'couleur', l: 'Couleur des documents', t: 'color', w: 2 },
  { k: 'assureur', l: 'Assureur décennale', w: 4 }, { k: 'police', l: 'N° de police', w: 4 }, { k: 'zoneCouverture', l: 'Zone de couverture', w: 4 },
  { k: 'banque', l: 'Banque', w: 4 }, { k: 'iban', l: 'IBAN', w: 5 }, { k: 'bic', l: 'BIC', w: 3 },
  { k: 'conditionsPaiement', l: 'Conditions de paiement par défaut', w: 6 }, { k: 'escompte', l: 'Mention d\'escompte', w: 6 },
  { k: 'piedDevis', l: 'Mention en bas des devis', t: 'textarea', w: 12 }, { k: 'mentionsLibres', l: 'Mentions complémentaires (CGV abrégées…)', t: 'textarea', w: 12 }
];
const CHAMPS_CALC = [
  { k: 'fraisChantier', l: 'Frais de chantier (%)', t: 'number', w: 3, hint: 'Installations, encadrement, consommables' },
  { k: 'fraisGeneraux', l: 'Frais généraux (%)', t: 'number', w: 3, hint: 'Structure, bureaux, assurances' },
  { k: 'benefice', l: 'Bénéfice et aléas (%)', t: 'number', w: 3 },
  { k: 'tauxMO', l: 'Taux horaire M.O. moyen chargé (€)', t: 'number', w: 3, hint: 'Utilisé quand aucun salarié n\'est choisi' },
  { k: 'tvaDefaut', l: 'TVA par défaut (%)', t: 'select', opts: TVA_TAUX, vide: false, w: 3 }, { k: 'tauxRetenue', l: 'Retenue de garantie (%)', t: 'number', w: 3 },
  { k: 'acompteDefaut', l: 'Acompte par défaut sur devis (%)', t: 'number', w: 3 }, { k: 'validiteDevis', l: 'Validité des devis (jours)', t: 'number', w: 3 },
  { k: 'delaiPaiement', l: 'Délai de paiement (jours)', t: 'number', w: 3 }, { k: 'seuilMarge', l: 'Alerte si marge inférieure à (%)', t: 'number', w: 3 },
  { k: 'seuilDepassement', l: 'Alerte si budget consommé dépasse (%)', t: 'number', w: 3 }
];
const CHAMPS_NUM = ['Devis', 'Facture', 'Avoir', 'Commande', 'Affaire', 'Contrat'].map(t => ({ k: 'num' + t, l: 'Numérotation ' + t.toLowerCase() + 's', w: 4, hint: '{AAAA} année, {NNNN} compteur' }));

V.reglages = p => {
  if (!peut('reglages')) return { titre: 'Réglages', html: '<div class="empty">Accès réservé à l\'administrateur.</div>' };
  const onglet = p[0] || 'entreprise'; const E = DB.d.entreprise, R = DB.d.reglages;
  const tabs = [['entreprise', 'Entreprise'], ['calcul', 'Calcul des prix'], ['numerotation', 'Numérotation'], ['utilisateurs', 'Utilisateurs'], ['ia', 'Intelligence artificielle'], ['donnees', 'Sauvegarde et données'], ['journal', 'Journal'], ['apropos', 'À propos et mises à jour']];
  let corps = '';
  if (onglet === 'entreprise') {
    corps = `<div class="card"><div class="grid" style="grid-template-columns:1fr 220px;gap:24px"><div id="fEnt">${formHTML(CHAMPS_ENT, E)}</div><div><h3>Logo</h3><div class="drop">${E.logo ? `<img src="${E.logo}" style="max-width:100%;max-height:110px">` : 'Aucun logo'}</div><div class="actions mt"><button class="btn sm" id="logoUp">Choisir une image</button>${E.logo ? '<button class="btn sm danger" id="logoDel">Retirer</button>' : ''}</div><p class="mut small">PNG ou JPG, fond blanc ou transparent. Il apparaît en haut de tous les documents.</p></div></div>
<div class="actions mt"><button class="btn pri" id="saveEnt">Enregistrer</button><button class="btn" onclick="apercuDoc()">Aperçu d'un document</button></div></div>`;
    App.apres(() => {
      $('#saveEnt').onclick = () => { lireForm($('#fEnt'), CHAMPS_ENT, E); DB.commit('Réglages entreprise'); toast('Coordonnées enregistrées', 'ok'); App.render(); };
      $('#logoUp').onclick = async () => { const f = await Platform.openFile('image/*'); if (!f) return; if (f.size > 1.5e6) return toast('Image trop lourde (1,5 Mo maximum)', 'bad'); E.logo = await readFileB64(f); DB.commit('Logo'); App.render(); };
      const d = $('#logoDel'); if (d) d.onclick = () => { E.logo = ''; DB.commit('Logo retiré'); App.render(); };
    });
  }
  if (onglet === 'calcul') {
    corps = `<div class="card"><p class="mut">Prix de vente = déboursé sec × coefficient. Coefficient actuel : <b id="coefAff">${fmtN(coefDefaut())}</b> (soit une marge brute de ${fmtP((1 - 1 / coefDefaut()) * 100)} du prix de vente). Chaque devis garde ses propres taux, modifiables.</p><div id="fCalc">${formHTML(CHAMPS_CALC, R)}</div><div class="actions mt"><button class="btn pri" id="saveCalc">Enregistrer</button></div></div>`;
    App.apres(() => { $('#saveCalc').onclick = () => { lireForm($('#fCalc'), CHAMPS_CALC, R); DB.commit('Réglages de calcul'); toast('Enregistré', 'ok'); App.render(); }; });
  }
  if (onglet === 'numerotation') {
    corps = `<div class="card"><p class="mut">La numérotation des factures est continue et chronologique par année, comme l'exige la loi. Un numéro attribué n'est jamais réutilisé.</p><div id="fNum">${formHTML(CHAMPS_NUM, R)}</div><h3 class="mt">Compteurs actuels</h3><div class="mono small">${Object.entries(DB.d.compteurs).map(([k, v]) => esc(k) + ' : ' + v).join(' · ') || 'Aucun'}</div><div class="actions mt"><button class="btn pri" id="saveNum">Enregistrer</button></div></div>`;
    App.apres(() => { $('#saveNum').onclick = () => { lireForm($('#fNum'), CHAMPS_NUM, R); DB.commit('Numérotation'); toast('Enregistré', 'ok'); }; });
  }
  if (onglet === 'utilisateurs') {
    corps = `<div class="card"><p class="mut">Sans utilisateur avec mot de passe, le logiciel s'ouvre directement. Dès qu'un mot de passe existe, une connexion est demandée au démarrage.</p>
<div class="actions mb"><button class="btn pri" id="addUser">+ Utilisateur</button></div>${tableau({ id: 'tbUsers', rows: DB.d.users, onRow: u => editUser(u), cols: [{ l: 'Nom', v: u => u.nom }, { l: 'Rôle', v: u => ROLES[u.role]?.nom || u.role }, { l: 'Mot de passe', v: u => u.pw ? 'Oui' : 'Non' }] })}
<h3 class="mt">Ce que chaque rôle peut faire</h3><table class="t">${Object.values(ROLES).map(r => `<tr><td><b>${esc(r.nom)}</b></td><td class="small">${r.zones === '*' ? 'Tout, y compris les réglages' : esc(r.zones.join(', '))}${r.lecture ? ' — sans modification' : ''}</td></tr>`).join('')}</table></div>`;
    App.apres(() => $('#addUser').onclick = () => editUser());
  }
  if (onglet === 'ia') {
    const f = [{ k: 'cleGemini', l: 'Clé API Gemini', w: 8, t: 'password', hint: 'Gratuite : aistudio.google.com › Get API key' }, { k: 'modeleGemini', l: 'Modèle (texte et photos)', w: 4 }, { k: 'modeleImage', l: 'Modèle de génération d\'images (photomontage)', w: 6, hint: 'gemini-2.5-flash-image par défaut ; selon les quotas de votre clé' }];
    corps = `<div class="card"><p>L'IA sert à : préparer un devis à partir d'une description, lire une facture fournisseur (photo ou PDF), analyser les photos d'un site avant travaux, dessiner un photomontage d'avant-projet, répondre à vos questions sur vos chiffres. Ses propositions sont toujours marquées « estimation » et restent modifiables.</p>
${Platform.bureau ? `<div id="fIA">${formHTML(f, R)}</div><p class="small mut">Pour obtenir la clé : ouvrez <span class="mono">https://aistudio.google.com/apikey</span>, connectez-vous avec votre compte Google, cliquez « Create API key », puis collez-la ici.</p><div class="actions mt"><button class="btn pri" id="saveIA">Enregistrer</button><button class="btn" id="testIA">Tester</button><span id="iaTest" class="small"></span></div>` : '<p class="mut">Sur la page Claude, l\'assistant utilise Claude : aucune clé à saisir. La lecture des PDF n\'y est pas possible, seules les photos.</p>'}</div>`;
    App.apres(() => { if (!Platform.bureau) return; $('#saveIA').onclick = () => { lireForm($('#fIA'), f, R); DB.commit('Réglages IA'); toast('Enregistré', 'ok'); }; $('#testIA').onclick = async () => { lireForm($('#fIA'), f, R); $('#iaTest').textContent = 'Test…'; try { const r = await IA.demander('Réponds seulement : OK'); $('#iaTest').textContent = '✓ Gemini répond : ' + r.slice(0, 40); } catch (e) { $('#iaTest').textContent = '✗ ' + e.message; } }; });
  }
  if (onglet === 'donnees') {
    const taille = (JSON.stringify(DB.d).length / 1024).toFixed(0);
    corps = `<div class="grid g2"><div class="card"><h2>Sauvegarde</h2><p class="mut">${Platform.bureau ? 'Les données sont enregistrées automatiquement à chaque modification, avec une copie de sécurité par jour (les 30 derniers jours).' : 'Sur la page Claude, importez la sauvegarde exportée depuis l\'application pour retrouver vos données.'} Taille actuelle : ${taille} Ko.</p>
<div class="actions"><button class="btn pri" id="expJSON">Exporter une sauvegarde</button><button class="btn" id="impJSON">Restaurer une sauvegarde</button>${Platform.bureau ? '<button class="btn" id="openDir">Ouvrir le dossier des données</button>' : ''}</div></div>
<div class="card"><h2>Exports comptables</h2><p class="mut">Journal des ventes et des achats au format CSV (séparateur point-virgule), à transmettre au cabinet comptable ou au logiciel officiel du groupe.</p><div class="actions"><button class="btn" id="expVentes">Journal des ventes</button><button class="btn" id="expAchats">Journal des achats</button></div></div>
<div class="card"><h2>Import des heures de pointage</h2><p class="mut">Fichier CSV avec les colonnes : date ; salarié ; chantier (numéro ou nom) ; heures. Format de l'appli de pointage accepté.</p><button class="btn" onclick="importerHeures()">Importer un fichier d'heures</button></div>
<div class="card"><h2>Données d'exemple</h2><p class="mut">Repartir de zéro efface tout. Exportez d'abord une sauvegarde.</p><div class="actions"><button class="btn danger" id="raz">Tout effacer</button><button class="btn" id="demo">Recharger les exemples</button></div></div></div>`;
    App.apres(() => {
      $('#expJSON').onclick = () => Platform.saveFile('Roseau-Gestion-sauvegarde-' + today() + '.json', JSON.stringify(DB.d, null, 1), 'application/json');
      $('#impJSON').onclick = async () => { const f = await Platform.openFile('.json,application/json'); if (!f) return; try { const d = JSON.parse(await readFileText(f)); if (!d.affaires || !d.entreprise) throw 0; if (!(await confirmer('Remplacer toutes les données actuelles par cette sauvegarde ?'))) return; DB.d = DB.completer(d); DB.commit('Restauration sauvegarde', f.name); toast('Sauvegarde restaurée', 'ok'); App.render(); } catch (e) { toast('Ce fichier n\'est pas une sauvegarde Roseau Gestion', 'bad'); } };
      const od = $('#openDir'); if (od) od.onclick = () => window.roseau.openDataDir();
      $('#expVentes').onclick = exportJournalVentes; $('#expAchats').onclick = exportJournalAchats;
      $('#raz').onclick = async () => { if (!(await confirmer('Effacer TOUTES les données ? Cette action est définitive.'))) return; const garde = { entreprise: DB.d.entreprise, reglages: DB.d.reglages, users: DB.d.users }; DB.d = DB.completer(DB.vide()); Object.assign(DB.d, garde); bibliothequeDeBase(DB.d); DB.commit('Remise à zéro'); App.render(); };
      $('#demo').onclick = async () => { if (!(await confirmer('Remplacer les données par les exemples ?'))) return; const garde = { entreprise: DB.d.entreprise, reglages: DB.d.reglages, users: DB.d.users }; DB.d = DB.completer(DB.vide()); Object.assign(DB.d, garde); bibliothequeDeBase(DB.d); donneesExemple(DB.d); DB.commit('Données d\'exemple'); App.render(); };
    });
  }
  if (onglet === 'journal') {
    corps = `<div class="card"><p class="mut">Historique des modifications : date, utilisateur, action.</p>${tableau({ id: 'tbJournal', rows: DB.d.journal.slice(0, 500), cols: [{ l: 'Date', v: j => j.date, h: j => esc(new Date(j.date).toLocaleString('fr-FR')) }, { l: 'Utilisateur', v: j => j.user }, { l: 'Action', v: j => j.action }, { l: 'Objet', v: j => j.objet }] })}</div>`;
  }
  if (onglet === 'apropos') {
    corps = `<div class="card"><h2>${APP.nom} ${APP.version}</h2><p>Logiciel de gestion d'affaires : devis, facturation, achats, stock, ressources, planning et rentabilité. Fonctionne hors ligne ; Internet ne sert qu'à l'IA et aux mises à jour.</p>
<dl class="dl"><dt>Version</dt><dd>${APP.version}</dd><dt>Dépôt GitHub</dt><dd class="mono">github.com/${APP.depot}</dd><dt>Mode</dt><dd>${Platform.bureau ? 'Application de bureau' : 'Page Claude (mode réduit)'}</dd><dt>Compatible Relais</dt><dd>Oui (fichier relais.json du dépôt)</dd></dl>
${Platform.bureau ? `<div class="fld chk mt"><input type="checkbox" id="majAuto" ${R.verifMaj ? 'checked' : ''}><label for="majAuto">Vérifier les mises à jour au démarrage</label></div><div class="actions mt"><button class="btn" id="majNow">Vérifier maintenant</button><span id="majRes" class="small"></span></div>` : ''}</div>`;
    App.apres(() => { if (!Platform.bureau) return; $('#majAuto').onchange = e => { R.verifMaj = e.target.checked; DB.commit('Réglage mises à jour'); }; $('#majNow').onclick = () => verifierMaj(true); });
  }
  return { titre: 'Réglages', corps, html: `<div class="head"><div><h1>Réglages</h1></div></div><div class="tabs">${tabs.map(([k, l]) => `<div class="tab ${k === onglet ? 'on' : ''}" onclick="location.hash='#/reglages/${k}'">${l}</div>`).join('')}</div>${corps}` };
};
function editUser(u) {
  const fields = [{ k: 'nom', l: 'Nom', req: 1 }, { k: 'role', l: 'Rôle', t: 'select', vide: false, opts: Object.entries(ROLES).map(([k, r]) => [k, r.nom]) }, { k: '_pw', l: u?.pw ? 'Nouveau mot de passe (laisser vide pour garder)' : 'Mot de passe (facultatif)', t: 'password', w: 12 }];
  const neuf = !u; const r = u ? clone(u) : { role: 'admin' };
  modal({ titre: neuf ? 'Nouvel utilisateur' : 'Modifier l\'utilisateur', corps: formHTML(fields, r), boutons: [
    ...(!neuf ? [{ t: 'Supprimer', cls: 'danger', f: () => { if (DB.d.users.filter(x => x.role === 'admin').length === 1 && u.role === 'admin') { toast('Il faut garder au moins un administrateur', 'bad'); return false; } DB.del('users', u.id, 'utilisateur'); App.render(); } }] : []),
    { t: 'Annuler' }, { t: 'Enregistrer', cls: 'pri', f: async el => { if (!verifier(el, fields)) return false; lireForm(el, fields, r); if (r._pw) r.pw = await sha256('roseau:' + r._pw); delete r._pw; if (neuf) DB.add('users', r, 'utilisateur'); else { Object.assign(u, r); DB.upd('users', u, 'utilisateur'); } App.render(); } }] });
}
function apercuDoc() { const d = DB.d.devis[0]; if (!d) return toast('Créez d\'abord un devis', 'bad'); imprimer(Docs.devis(d), 'Apercu.pdf'); }
function exportJournalVentes() {
  const L = [];
  for (const f of DB.d.factures.filter(f => f.statut !== 'Brouillon' && f.statut !== 'Annulée').sort((a, b) => a.numero.localeCompare(b.numero))) {
    const t = totauxFacture(f); const s = f.type === 'avoir' ? -1 : 1; const cl = nomDe('clients', f.clientId);
    L.push([fmtD(f.date), 'VE', '411', f.numero, cl, s * t.net + s * t.retenue, '', byId('affaires', f.affaireId)?.numero || '']);
    for (const [taux, v] of Object.entries(t.tva)) { L.push([fmtD(f.date), 'VE', '706' + (taux === '0' ? '-AL' : ''), f.numero, cl, '', s * v.base, '']); if (v.montant) L.push([fmtD(f.date), 'VE', '44571-' + taux, f.numero, cl, '', s * v.montant, '']); }
    if (t.deductionAcompteTTC) L.push([fmtD(f.date), 'VE', '4191', f.numero, 'Déduction acompte', t.deductionAcompteTTC, '', '']);
  }
  exportCSV('Journal-ventes-' + today(), ['Date', 'Journal', 'Compte', 'Pièce', 'Libellé', 'Débit', 'Crédit', 'Affaire'], L);
}
function exportJournalAchats() {
  exportCSV('Journal-achats-' + today(), ['Date', 'Fournisseur', 'N° facture', 'Catégorie', 'Affaire', 'HT', 'TVA', 'TTC', 'Échéance', 'Payée'], DB.d.facturesFournisseurs.map(f => [fmtD(f.date), nomDe('fournisseurs', f.fournisseurId), f.numero, f.categorie, byId('affaires', f.affaireId)?.numero || 'Stock', num(f.montantHT), r2(num(f.montantHT) * num(f.tva) / 100), r2(num(f.montantHT) * (1 + num(f.tva) / 100)), fmtD(f.echeance), f.payee ? 'Oui' : 'Non']));
}
async function verifierMaj(manuel) {
  if (!Platform.bureau) return;
  const r = await window.roseau.checkUpdate(APP.depot, APP.version);
  const el = $('#majRes');
  if (r.erreur) { if (el) el.textContent = 'Vérification impossible : ' + r.erreur; return; }
  if (r.nouvelle) { modal({ titre: 'Mise à jour disponible', corps: `<p>La version <b>${esc(r.version)}</b> est disponible (vous avez ${APP.version}).</p><div class="ia-out">${esc(r.notes || '')}</div>`, boutons: [{ t: 'Plus tard' }, { t: 'Télécharger', cls: 'pri', f: () => window.roseau.openExternal(r.url) }] }); }
  else if (manuel && el) el.textContent = '✓ Vous avez la dernière version.';
}

/* ---------- Connexion et première ouverture ---------- */
function ecranConnexion() {
  return new Promise(res => {
    const L = $('#login'); L.classList.remove('hidden');
    L.innerHTML = `<div class="card"><div class="brand" style="padding:0 0 14px;color:var(--ink)"><svg viewBox="0 0 64 64" class="brand-mark"><rect width="64" height="64" rx="15" fill="#e6f1f5"/><path d="M32 8C24 20 16 29 16 39a16 16 0 0 0 32 0c0-10-8-19-16-31z" fill="#1d5f8a"/><path d="M28 50c1-8 0-15-3-21M34 50c0-9 1-16 4-23" stroke="#cfe8da" stroke-width="2.8" fill="none" stroke-linecap="round"/><ellipse cx="37.6" cy="25" rx="2" ry="4.6" transform="rotate(18 37.6 25)" fill="#f2c14e"/></svg><div><div class="brand-name" style="color:var(--ink)">Roseau Gestion</div><div class="brand-sub">${esc(DB.d.entreprise.nom)}</div></div></div>
<div class="form"><div class="fld w12"><label>Utilisateur</label><select id="lgU">${DB.d.users.map(u => `<option value="${u.id}">${esc(u.nom)}</option>`).join('')}</select></div><div class="fld w12"><label>Mot de passe</label><input type="password" id="lgP"></div></div><div class="actions mt"><button class="btn pri" id="lgGo" style="width:100%;justify-content:center">Se connecter</button></div><p class="small bad-t" id="lgErr"></p></div>`;
    const go = async () => { const u = byId('users', $('#lgU').value); if (u.pw && (await sha256('roseau:' + $('#lgP').value)) !== u.pw) { $('#lgErr').textContent = 'Mot de passe incorrect'; return; } DB.user = u; L.classList.add('hidden'); res(); };
    $('#lgGo').onclick = go; $('#lgP').onkeydown = e => e.key === 'Enter' && go(); setTimeout(() => $('#lgP').focus(), 50);
  });
}
function premiereOuverture() {
  return new Promise(res => modal({ titre: 'Bienvenue dans Roseau Gestion', fermer: false, corps: `<p>Comment voulez-vous démarrer ?</p><div class="grid g2"><div class="card"><h3>Avec des exemples</h3><p class="small mut">5 chantiers, devis, situations, factures, achats et stock pour découvrir toutes les fonctions. Effaçables ensuite dans Réglages.</p></div><div class="card"><h3>Dossier vierge</h3><p class="small mut">Seule la bibliothèque de base (ouvrages phyto, bassins, bois, aménagements, articles PVC PUM) est chargée, avec des prix indicatifs à ajuster.</p></div></div>`,
    boutons: [{ t: 'Dossier vierge', f: () => { bibliothequeDeBase(DB.d); res(); } }, { t: 'Démarrer avec les exemples', cls: 'pri', f: () => { bibliothequeDeBase(DB.d); donneesExemple(DB.d); res(); } }] }));
}
