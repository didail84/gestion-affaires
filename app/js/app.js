/* Roseau Gestion — démarrage, navigation, barre d'actions, panneau de détail, barre d'état */
'use strict';
const ICO = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', pipe: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/>',
  aff: '<path d="M3 7h18v13H3zM8 7V4h8v3"/>', cli: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', dev: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"/>',
  ao: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>', ctr: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5"/>', fac: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6"/>',
  pay: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>', bib: '<path d="M4 4h6v16H4zM10 4h4v16h-4zM15 5l4 1-3 15-4-1z"/>', ach: '<path d="M3 4h2l2 12h11l2-8H7"/><circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/>',
  stk: '<path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"/>', res: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c.5-3 3-5 6-5s5.5 2 6 5M15 15c3 0 5 2 6 5"/>', hrs: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', ptg: '<path d="M8 3h8v3H8z"/><path d="M6 5H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-1"/><path d="M8 13l3 3 5-6"/>',
  pla: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', ren: '<path d="M4 18l6-6 4 4 6-8M20 8v5M20 8h-5"/>', tre: '<path d="M4 7h16v12H4zM4 11h16M15 15h2"/>', rap: '<path d="M5 20V10M10 20V4M15 20v-7M20 20v-4"/>',
  reg: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'
};
const ico = (k, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k] || ''}</svg>`;
const NAV = [
  ['', [['tableau', 'Accueil', 'home'], ['pipeline', 'Pipeline', 'pipe']]],
  ['Commercial', [['affaires', 'Affaires', 'aff'], ['clients', 'Clients', 'cli'], ['devis', 'Devis', 'dev'], ['ao', 'Appels d\'offres', 'ao'], ['contrats', 'Contrats d\'entretien', 'ctr']]],
  ['Facturation', [['factures', 'Factures', 'fac'], ['paiements', 'Paiements et relances', 'pay']]],
  ['Moyens', [['bibliotheque', 'Bibliothèque de prix', 'bib'], ['achats', 'Achats', 'ach'], ['stock', 'Stock', 'stk'], ['ressources', 'Ressources', 'res'], ['heures', 'Heures', 'hrs'], ['pointage', 'Pointage', 'ptg'], ['planning', 'Planning', 'pla']]],
  ['Pilotage', [['rentabilite', 'Rentabilité', 'ren'], ['tresorerie', 'Trésorerie', 'tre'], ['rapports', 'Rapports', 'rap']]],
  ['', [['reglages', 'Réglages', 'reg']]]
];
const ACCENTS = {
  roseau: { nom: 'Roseau', c: ['#1f6b4a', '#2a8460', '#e3efe7'], n: ['#4fa57c', '#62b98f', '#1f3a2e'] },
  lagune: { nom: 'Lagune', c: ['#1d5f8a', '#2a76a8', '#e0edf6'], n: ['#5aa0d0', '#74b2dc', '#17324a'] },
  argile: { nom: 'Argile', c: ['#a4471f', '#bd5a2e', '#f7e6dc'], n: ['#e0875c', '#ea9c76', '#3d2318'] },
  meleze: { nom: 'Mélèze', c: ['#7a5a1e', '#94702a', '#f2ead8'], n: ['#cfa45a', '#dab676', '#372c15'] },
  ardoise: { nom: 'Ardoise', c: ['#334155', '#475569', '#e5e9ef'], n: ['#8fa3bf', '#a5b6cd', '#232b38'] }
};
function compteNav(k) {
  const t = today();
  if (k === 'affaires') return { v: DB.d.affaires.filter(a => !['Clôturé', 'Perdu'].includes(a.statut)).length };
  if (k === 'devis') { const n = DB.d.devis.filter(d => d.statut === 'Envoyé').length; return n ? { v: n } : null; }
  if (k === 'ao') { const p = DB.d.affaires.filter(a => a.ao?.estAO && !a.ao.depose && a.ao.dateLimite >= t).sort((a, b) => a.ao.dateLimite.localeCompare(b.ao.dateLimite))[0]; return p ? { v: 'J-' + daysBetween(t, p.ao.dateLimite), a: daysBetween(t, p.ao.dateLimite) <= 10 } : null; }
  if (k === 'contrats') { const n = DB.d.contrats.filter(c => c.statut === 'Actif').length; return n ? { v: n } : null; }
  if (k === 'paiements') { const n = DB.d.factures.filter(f => etatPaiement(f) === 'En retard').length; return n ? { v: n, a: 1 } : null; }
  if (k === 'stock') { const n = DB.d.articles.filter(a => a.stocke && num(a.seuil) > 0 && stockArticle(a.id) <= num(a.seuil)).length; return n ? { v: n, a: 1 } : null; }
  if (k === 'pointage') { const n = DB.d.pointages.filter(p => p.etat && p.etat !== 'classe').length; return n ? { v: n, a: 1 } : null; }
  return null;
}
const App = {
  _apres: [], route: [],
  apres(f) { this._apres.push(f); },
  nav() {
    const cur = this.route[0] || 'tableau';
    $('#nav').innerHTML = NAV.map(([sec, items]) => { const vis = items.filter(([k]) => peut(k) || (k === 'paiements' && peut('factures')) || k === 'pipeline' && peut('affaires')); if (!vis.length) return ''; return `${sec ? `<div class="nav-sec">${sec.toUpperCase()}</div>` : '<div style="height:6px"></div>'}${vis.map(([k, l, i]) => { const c = compteNav(k); return `<a class="nav-a ${cur === k ? 'on' : ''}" href="#/${k}">${ico(i)}<span>${l}</span>${c ? `<span class="cnt ${c.a ? 'alerte' : ''}">${esc(c.v)}</span>` : ''}</a>`; }).join('')}`; }).join('');
    $('#brandSub').textContent = 'Suite Chantier';
  },
  render() {
    const avant = this.route[0];
    this.route = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    if (avant !== undefined && avant !== this.route[0]) Panneau.cur = null;
    const [page, ...params] = this.route; const k = page || 'tableau';
    this._apres = [];
    let res;
    const permis = peut(k) || (k === 'paiements' && peut('factures')) || (k === 'pipeline' && peut('affaires'));
    if (!V[k]) res = { titre: 'Page inconnue', html: '<div class="empty">Cette page n\'existe pas.</div>' };
    else if (!permis) res = { titre: 'Accès refusé', html: '<div class="empty">Votre rôle ne donne pas accès à cette rubrique.</div>' };
    else { try { res = V[k](params); } catch (e) { console.error(e); res = { titre: 'Erreur', html: `<div class="card"><h2 class="bad-t">Une erreur est survenue</h2><p class="mono small">${esc(e.message)}</p><p>Signalez ce message ; vos données ne sont pas touchées.</p></div>` }; } }
    if (typeof res === 'string') res = { html: res };
    const ae = document.activeElement; let cle = null;
    if (ae && $('#view').contains(ae) && /INPUT|SELECT|TEXTAREA/.test(ae.tagName)) cle = Array.from(ae.attributes).filter(a => a.name === 'name' || a.name === 'id' || a.name.startsWith('data-')).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
    $('#view').innerHTML = res.html;
    const lab = NAV.flatMap(x => x[1]).find(x => x[0] === k)?.[1] || res.titre;
    $('#crumbs').innerHTML = (res.crumbs || [[null, lab]]).map(([h, t]) => h ? `<a href="${h}">${esc(t)}</a>` : `<b>${esc(t)}</b>`).join(' <span>›</span> ');
    document.title = (res.titre ? res.titre + ' — ' : '') + 'Roseau Gestion';
    this.nav(); Statut.maj(); Panneau.rafraichir();
    const fns = this._apres; this._apres = []; fns.forEach(f => { try { f(); } catch (e) { console.error(e); } });
    try { res.apres?.(); } catch (e) { console.error(e); }
    if (cle) { const el = $('#view').querySelector(cle); if (el) { el.focus({ preventScroll: true }); try { el.select?.(); } catch (e) { /* champ sans sélection */ } } }
  }
};

/* ---------- Apparence : thème, couleur d'accent, densité ---------- */
function appliquerTheme() {
  const R = DB.d.reglages; const sombre = R.theme === 'sombre' || (R.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = sombre ? 'dark' : '';
  const a = ACCENTS[R.accent] || ACCENTS.roseau; const [c1, c2, c3] = sombre ? a.n : a.c; const st = document.documentElement.style;
  st.setProperty('--acc', c1); st.setProperty('--acc2', c2); st.setProperty('--accbg', c3);
  document.body.classList.remove('dens-compacte', 'dens-aeree'); if (R.densite === 'compacte') document.body.classList.add('dens-compacte'); if (R.densite === 'aeree') document.body.classList.add('dens-aeree');
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => DB.d && appliquerTheme());

/* ---------- Barre d'état ---------- */
const Statut = {
  info: {},
  async charger() { if (Platform.bureau && window.roseau.info) { try { this.info = await window.roseau.info(); } catch (e) { this.info = {}; } } this.maj(); },
  maj() {
    const el = $('#status'); if (!el || !DB.d) return;
    const R = DB.d.reglages; const s = $('#saveState');
    const sauv = DB.dirty ? '<span class="dot dirty"></span>Enregistrement…' : `<span class="dot"></span>Enregistré ${DB.d.meta.modifie ? 'à ' + new Date(DB.d.meta.modifie).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''}`;
    const copie = Platform.bureau ? (this.info.derniereSauvegarde ? 'Sauvegarde du jour faite' : 'Sauvegarde quotidienne active') : 'Page Claude : pensez à exporter';
    const nas = Platform.bureau && R.dossierNAS ? (this.info.derniereNAS ? 'Copie NAS du ' + fmtD(this.info.derniereNAS) : 'Copie NAS en attente') : '';
    const ia = Platform.bureau ? (R.cleGemini ? 'Gemini connecté' : 'IA non configurée') : 'Assistant Claude';
    el.innerHTML = `<span id="saveState">${sauv}</span><span>${esc(copie)}</span>${nas ? `<span>${esc(nas)}</span>` : ''}<span>Hors ligne : OK</span><span>${esc(ia)}</span><span class="sp"></span><span>${esc(DB.user?.nom || '')} · ${esc(ROLES[DB.user?.role || 'admin']?.nom || '')}</span><span>v${APP.version}</span>`;
    void s;
  }
};

/* ---------- Panneau de détail (à droite) ---------- */
const Panneau = {
  cur: null,
  ouvrir(type, id) { this.cur = { type, id }; this.rafraichir(); },
  fermer() { this.cur = null; $('#panel').classList.add('hidden'); },
  rafraichir() {
    const p = $('#panel'); if (!this.cur) { p.classList.add('hidden'); return; }
    const { type, id } = this.cur; let h = '';
    if (type === 'affaire') { const a = byId('affaires', id); if (!a) return this.fermer(); const b = bilanAffaire(a); const c = byId('clients', a.clientId);
      const der = DB.d.journal.filter(j => j.objet === a.numero || j.objet === a.nom).slice(0, 4);
      h = `<div class="small mut mono">${esc(a.numero)}</div><h2>${esc(a.nom)}</h2><div class="mb">${pillStatutAffaire(a.statut)} <span class="mut small">${esc(a.type)}</span></div>
<dl class="dl"><dt>Client</dt><dd>${esc(c?.nom || '—')}</dd><dt>Lieu</dt><dd>${esc(a.ville || '—')}</dd><dt>Marché HT</dt><dd><b>${fmtE(b.vendu || b.td?.ht || 0)}</b></dd><dt>Facturé HT</dt><dd>${fmtE(b.facture)}</dd><dt>Reste à facturer</dt><dd>${fmtE(b.resteAFacturer)}</dd></dl>
${b.vendu ? `<div class="mt small">Avancement ${fmtP(b.avancement, 0)}</div>${bar(b.avancement)}<div class="mt small">Budget consommé ${fmtP(b.conso, 0)}</div>${bar(b.conso, b.conso > b.avancement + 10 ? 'bad' : '')}<div class="sum-row mt"><span>Marge projetée</span><b class="${b.tauxProjete < num(DB.d.reglages.seuilMarge) ? 'bad-t' : 'ok-t'}">${fmtE0(b.margeProjetee)} · ${fmtP(b.tauxProjete)}</b></div>` : ''}
<h3 class="mt">Dernières actions</h3>${der.map(j => `<div class="small"><span class="mut">${esc(new Date(j.date).toLocaleDateString('fr-FR'))}</span> ${esc(j.action)}</div>`).join('') || '<div class="small mut">—</div>'}
<div class="actions mt"><a class="btn pri" href="#/affaires/${a.id}">Ouvrir la fiche</a><a class="btn" href="#/affaires/${a.id}/facturation">Facturation</a></div>`; }
    if (type === 'devis') { const d = byId('devis', id); if (!d) return this.fermer(); const t = totauxDevis(d);
      h = `<div class="small mut mono">${esc(d.numero)} · indice ${esc(d.indice || 'A')}</div><h2>${esc(d.objet)}</h2><div class="mb">${pillStatutDevis(d.statut)}</div>
<dl class="dl"><dt>Client</dt><dd>${esc(nomDe('clients', d.clientId))}</dd><dt>Date</dt><dd>${fmtD(d.date)}</dd><dt>Envoyé</dt><dd>${d.envoi ? fmtD(d.envoi.date) + (d.envoi.a ? ' à ' + esc(d.envoi.a) : '') : '—'}</dd><dt>Lignes</dt><dd>${d.lots.reduce((n, l) => n + l.lignes.filter(x => x.type === 'ouvrage').length, 0)}</dd></dl>
<div class="mt">${Object.entries(CATS).map(([k, l]) => `<div class="sum-row small"><span>${l}</span><span>${fmtE(t.ds[k])}</span></div>`).join('')}<div class="sum-row"><span>Total HT</span><b>${fmtE(t.ht)}</b></div><div class="sum-row"><span>Marge</span><b class="${t.tauxMarge < num(DB.d.reglages.seuilMarge) ? 'bad-t' : 'ok-t'}">${fmtP(t.tauxMarge)}</b></div></div>
${d.signature ? `<div class="mt small">Signé par <b>${esc(d.signataire || '')}</b> le ${esc(new Date(d.signeLe).toLocaleString('fr-FR'))}</div>` : ''}
<div class="actions mt"><a class="btn pri" href="#/devis/${d.id}">Ouvrir le devis</a><button class="btn" onclick="imprimer(Docs.devis(byId('devis','${d.id}')),'Devis-${esc(d.numero)}.pdf')">PDF</button></div>`; }
    if (type === 'facture') { const f = byId('factures', id); if (!f) return this.fermer(); const t = totauxFacture(f);
      h = `<div class="small mut mono">${esc(f.numero || 'Brouillon')}</div><h2>${esc(TYPES_FAC[f.type])} — ${esc(nomDe('clients', f.clientId))}</h2><div class="mb">${pillPaiement(etatPaiement(f))}</div>
<dl class="dl"><dt>Affaire</dt><dd>${esc(nomDe('affaires', f.affaireId) || '—')}</dd><dt>Date</dt><dd>${fmtD(f.date)}</dd><dt>Échéance</dt><dd>${fmtD(f.echeance)}</dd><dt>Net à payer</dt><dd><b>${fmtE(t.net)}</b></dd><dt>Payé</dt><dd>${fmtE(payeFacture(f))}</dd><dt>Reste dû</dt><dd><b>${f.type === 'avoir' ? '—' : fmtE(resteFacture(f))}</b></dd><dt>Relances</dt><dd>${(f.relances || []).length ? 'niveau ' + f.relances.at(-1).niveau + ' le ' + fmtD(f.relances.at(-1).date) : '—'}</dd></dl>
<div class="actions mt"><a class="btn pri" href="#/factures/${f.id}">Ouvrir</a><button class="btn" onclick="imprimer(Docs.facture(byId('factures','${f.id}')),'${esc(f.numero || 'Brouillon')}.pdf')">PDF</button></div>`; }
    if (type === 'client') { const c = byId('clients', id); if (!c) return this.fermer(); const fac = DB.d.factures.filter(f => f.clientId === c.id && f.statut !== 'Brouillon');
      h = `<h2>${esc(c.nom)}</h2><div class="mb">${pill(c.statut, c.statut === 'Client' ? 'ok' : 'info')} <span class="mut small">${esc(c.type || '')}</span></div>
<dl class="dl"><dt>Contact</dt><dd>${esc(c.contact || '—')}</dd><dt>Téléphone</dt><dd>${esc(c.tel || '—')}</dd><dt>E-mail</dt><dd>${esc(c.email || '—')}</dd><dt>Ville</dt><dd>${esc(c.ville || '—')}</dd><dt>Affaires</dt><dd>${DB.d.affaires.filter(a => a.clientId === c.id).length}</dd><dt>Reste dû</dt><dd><b>${fmtE(sum(fac.filter(f => f.type !== 'avoir'), f => Math.max(0, resteFacture(f))))}</b></dd></dl>
${(c.echanges || []).length ? `<h3 class="mt">Dernier échange</h3><div class="small">${fmtD(c.echanges.at(-1).date)} — ${esc(c.echanges.at(-1).texte)}</div>` : ''}
<div class="actions mt"><a class="btn pri" href="#/clients/${c.id}">Ouvrir la fiche</a></div>`; }
    p.innerHTML = `<button class="x" aria-label="Fermer le panneau" onclick="Panneau.fermer()">×</button>${h}`; p.classList.remove('hidden');
  }
};

/* ---------- Barre d'actions Ctrl K ---------- */
function trouverAffaire(q) { q = norm(q); if (!q) return null; return DB.d.affaires.filter(a => !['Perdu'].includes(a.statut)).find(a => norm(a.nom + ' ' + a.numero + ' ' + nomDe('clients', a.clientId) + ' ' + a.ville).includes(q)); }
function commandesPour(q) {
  const n = norm(q).trim(); const R = [];
  const verbe = (mots, f) => { for (const m of mots) if (n.startsWith(m)) return f(n.slice(m.length).trim()); };
  verbe(['nouveau devis guide', 'devis guide'], r => R.push({ t: 'Devis guidé en 3 étapes', s: r ? 'pour « ' + r + ' »' : '', tag: 'Action', f: () => devisGuide(trouverAffaire(r)?.id) }));
  verbe(['nouveau devis', 'devis pour', 'creer devis'], r => { const a = trouverAffaire(r); R.push({ t: a ? 'Nouveau devis — ' + a.nom : 'Nouveau devis', s: a ? a.numero : 'choisir l\'affaire', tag: 'Action', f: () => a ? nouveauDevisAffaire(a.id) : nouveauDevisRapide() }); });
  verbe(['situation'], r => { const a = trouverAffaire(r); if (a) R.push({ t: 'Nouvelle situation — ' + a.nom, s: 'avancement à saisir', tag: 'Action', f: () => nouvelleFacture('situation', a.id) }); });
  verbe(['acompte'], r => { const a = trouverAffaire(r); if (a) R.push({ t: 'Facture d\'acompte — ' + a.nom, tag: 'Action', f: () => nouvelleFacture('acompte', a.id) }); });
  verbe(['facture', 'facturer'], r => { const a = trouverAffaire(r); R.push({ t: a ? 'Nouvelle facture — ' + a.nom : 'Nouvelle facture', tag: 'Action', f: () => a ? nouvelleFacture('facture', a.id) : nouvelleFactureLibre() }); });
  verbe(['relance', 'relancer'], r => { const q = norm(r); DB.d.factures.filter(f => f.type !== 'avoir' && f.statut !== 'Brouillon' && resteFacture(f) > 0 && (!q || norm(nomDe('clients', f.clientId) + ' ' + f.numero + ' ' + nomDe('affaires', f.affaireId)).includes(q))).slice(0, 5).forEach(f => { const niv = Math.min(3, ((f.relances || []).at(-1)?.niveau || 0) + 1); R.push({ t: `Relance ${niv} — ${nomDe('clients', f.clientId)}`, s: f.numero + ' · ' + fmtE(resteFacture(f)), tag: 'Action', f: () => { location.hash = '#/factures/' + f.id; } }); }); });
  verbe(['nouvelle affaire', 'affaire nouvelle'], () => R.push({ t: 'Nouvelle affaire', tag: 'Action', f: () => nouvelleAffaire() }));
  verbe(['nouveau client', 'client nouveau'], () => R.push({ t: 'Nouveau client', tag: 'Action', f: () => editerClient() }));
  verbe(['commande'], r => R.push({ t: 'Nouvelle commande fournisseur' + (r ? ' — ' + r : ''), tag: 'Action', f: () => editerCommande(null, trouverAffaire(r)?.id) }));
  verbe(['pointage', 'fiches', 'chef d\'equipe'], () => { R.push({ t: 'Pointage — fiches reçues', tag: 'Page', f: () => location.hash = '#/pointage' }); R.push({ t: 'Importer des fiches de pointage', tag: 'Action', f: () => Pointage.choisirFichiers() }); });
  verbe(['heures', 'saisir heures', 'pointage'], r => R.push({ t: 'Saisie rapide d\'heures' + (trouverAffaire(r) ? ' — ' + trouverAffaire(r).nom : ''), tag: 'Action', f: () => saisieHeures(trouverAffaire(r)?.id) }));
  verbe(['import', 'importer metre', 'metre'], () => R.push({ t: 'Importer des métrés (PhytoQuant, Bassin Métré Pro…)', tag: 'Action', f: () => importerMetres() }));
  verbe(['etude', 'etude de site', 'site', 'photos'], r => { const a = trouverAffaire(r); if (a) R.push({ t: 'Étude de site — ' + a.nom, s: 'photos, relief, sol, avant-projet', tag: 'Action', f: () => { location.hash = '#/affaires/' + a.id + '/site'; } }); });
  verbe(['bilan'], r => { const a = trouverAffaire(r); if (a) R.push({ t: 'Bilan de fin de chantier — ' + a.nom, tag: 'Action', f: () => imprimer(Docs.bilan(a), 'Bilan-' + a.numero + '.pdf') }); });
  const actionsBase = [['Nouveau devis guidé', () => devisGuide()], ['Nouvelle affaire', () => nouvelleAffaire()], ['Nouvelle facture', () => nouvelleFactureLibre()], ['Importer des métrés', () => importerMetres()], ['Saisie rapide d\'heures', () => saisieHeures()], ['Exporter vers Everwin', () => { location.hash = '#/reglages/connexions'; }]];
  if (!R.length) actionsBase.filter(([t]) => !n || norm(t).includes(n)).slice(0, n ? 3 : 6).forEach(([t, f]) => R.push({ t, tag: 'Action', f }));
  NAV.flatMap(x => x[1]).filter(([k, l]) => n && norm(l).includes(n)).forEach(([k, l]) => R.push({ t: 'Aller à : ' + l, tag: 'Page', f: () => { location.hash = '#/' + k; } }));
  if (n.length >= 2) rechercheGlobale(q).forEach(r => R.push({ t: r.t, s: r.s, tag: 'Résultat', f: () => { location.hash = r.l; } }));
  return R.slice(0, 40);
}
function ouvrirCommandes() {
  if ($('.cmd-in')) return;
  let items = [], idx = 0;
  const m = modal({ titre: 'Que voulez-vous faire ?', taille: 'wide', corps: `<input class="cmd-in" id="cmdQ" placeholder="ex. « situation gourdons », « relance cigales », « nouveau devis Durand »…" autocomplete="off"><div class="cmd-list" id="cmdL"></div><p class="small mut mt">↑ ↓ pour choisir, Entrée pour lancer, Échap pour fermer. Mots-clés : nouveau devis, devis guidé, situation, acompte, facture, relance, commande, heures, import, bilan.</p>` });
  const el = m.el; const q = el.querySelector('#cmdQ'); const L = el.querySelector('#cmdL');
  const draw = () => { items = commandesPour(q.value); idx = 0; L.innerHTML = items.map((it, i) => `<div class="cmd-item ${i === 0 ? 'on' : ''}" data-i="${i}"><span class="tag">${esc(it.tag)}</span><span>${esc(it.t)}</span>${it.s ? `<small>${esc(it.s)}</small>` : ''}</div>`).join('') || '<div class="empty">Aucune action ni résultat</div>'; L.querySelectorAll('[data-i]').forEach(d => d.onclick = () => lancer(+d.dataset.i)); };
  const lancer = i => { const it = items[i]; if (!it) return; m.close(); it.f(); };
  q.addEventListener('input', draw);
  q.addEventListener('keydown', e => { const ds = L.querySelectorAll('[data-i]'); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ds[idx]?.classList.remove('on'); idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + ds.length) % Math.max(1, ds.length); ds[idx]?.classList.add('on'); ds[idx]?.scrollIntoView({ block: 'nearest' }); } if (e.key === 'Enter') { e.preventDefault(); lancer(idx); } });
  draw(); q.focus(); setTimeout(() => q.focus(), 30);
}

/* ---------- Verrouillage après inactivité ---------- */
const Verrou = {
  dernier: Date.now(),
  demarrer() { ['mousemove', 'keydown', 'mousedown', 'wheel'].forEach(ev => document.addEventListener(ev, () => { this.dernier = Date.now(); }, { passive: true })); setInterval(() => this.verifier(), 30000); },
  async verifier() { const min = num(DB.d.reglages.verrouMin); if (!min || !DB.d.users.some(u => u.pw) || !$('#login').classList.contains('hidden')) return; if (Date.now() - this.dernier > min * 60000) { $$('.modal-bg').forEach(m => m.remove()); await ecranConnexion(); this.dernier = Date.now(); App.render(); } }
};

function choisirAffaireEtude() { const f = [{ k: 'a', l: 'Affaire', t: 'select', req: 1, opts: () => optsAffaires(a => !['Clôturé', 'Perdu'].includes(a.statut)), w: 12 }]; modal({ titre: 'Étude de site', corps: formHTML(f, {}) + '<p class="small mut mt">Pas encore d\'affaire ? Créez-la d\'abord (+ Nouveau › Affaire).</p>', boutons: [{ t: 'Annuler' }, { t: 'Ouvrir l\'étude', cls: 'pri', f: el => { const r = lireForm(el, f); if (!r.a) return false; location.hash = '#/affaires/' + r.a + '/site'; } }] }); }
/* ---------- Menu « + Nouveau » ---------- */
function menuNouveau() {
  const M = $('#menuNew');
  const it = [['Affaire', 'nouvelleAffaire()', ''], ['Devis guidé', 'devisGuide()', '3 étapes'], ['Devis vierge ou modèle', 'nouveauDevisRapide()', ''], ['Facture', 'nouvelleFactureLibre()', ''], ['Commande fournisseur', 'editerCommande()', ''], ['Contrat d\'entretien', "location.hash='#/contrats/nouveau'", ''], ['Client', 'editerClient()', ''], ['Importer des métrés', 'importerMetres()', 'CSV, JSON'], ['Étude de site', "choisirAffaireEtude()", 'photos, relief, sol']];
  M.innerHTML = it.map(([l, f, s]) => `<button onclick="document.getElementById('menuNew').classList.add('hidden');${f}">${esc(l)}${s ? `<small>${esc(s)}</small>` : ''}</button>`).join('');
  M.classList.toggle('hidden');
}

(async function demarrer() {
  const existait = await DB.init();
  appliquerTheme();
  if (!existait) { await premiereOuverture(); DB.commit('Création du dossier'); }
  if (!DB.d.users.length) DB.d.users.push({ id: uid(), nom: 'Didier Beltran', role: 'admin' });
  if (DB.d.users.some(u => u.pw)) await ecranConnexion();
  else DB.user = DB.d.users[0];
  window.addEventListener('hashchange', () => { $('#view').scrollTop = 0; App.render(); });
  App.render(); Statut.charger(); Verrou.demarrer();
  $('#cmdOpen').onclick = ouvrirCommandes;
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ouvrirCommandes(); } if (e.key === 'Escape') { const m = $$('.modal-bg').at(-1); if (m) m.remove(); else if (Panneau.cur) Panneau.fermer(); } });
  document.addEventListener('mousedown', e => { if (!e.target.closest('.menu-wrap')) $('#menuNew').classList.add('hidden'); });
  $('#btnNew').onclick = menuNouveau;
  $('#btnIA').onclick = async () => { if (!(await IA.dispo())) { if (Platform.bureau) { toast('Collez votre clé Gemini dans Réglages › Intelligence artificielle', 'bad'); location.hash = '#/reglages/ia'; } else toast('L\'assistant n\'est pas disponible sur cette page', 'bad'); return; } ouvrirAssistant(); };
  setInterval(() => Statut.maj(), 20000);
  Pointage.demarrer();
  if (Platform.bureau && DB.d.reglages.verifMaj) setTimeout(() => verifierMaj(false).catch(() => { }), 4000);
  window.addEventListener('beforeunload', () => { if (DB.dirty) Platform.save(JSON.stringify(DB.d)); });
})();
