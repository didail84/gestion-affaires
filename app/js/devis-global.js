/* Roseau Gestion — fonctions reprises de Devis Global (fusion du 4 décembre 2026)
 *  - Achats › Fournisseurs proches : classement des fournisseurs d'une catégorie pour un chantier
 *    (distance à vol d'oiseau, coût du transport aller-retour, délai de livraison) ;
 *  - Achats › Prix prévisionnels : prix lissé pondéré sur 12 mois, projeté à la date des travaux
 *    avec la hausse annuelle prévue ;
 *  - Devis › « Comparer les indices » : indices (variantes) du même devis côte à côte ;
 *  - Import des métrés : les prix d'achat ou de vente du fichier « didail-lot » sont repris.
 */
'use strict';

/* ---------- Calculs (sans écran, testés par le banc d'essai) ---------- */
const DG = {
  distanceKm(a, b) {
    if (!a || !b || a.lat == null || b.lat == null || a.lon == null || b.lon == null) return null;
    const R = 6371.0088, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  },
  /* Moyenne des relevés des 12 derniers mois pondérée par la récence (poids 12 → 1),
     projetée à la date des travaux avec la hausse annuelle. Sans relevé récent : dernier prix connu. */
  prixLisse(historique, { aujourdhui, hausse = 0, dateTravaux } = {}) {
    const ref = new Date((aujourdhui || today()) + 'T12:00:00');
    const h = (historique || []).filter(x => num(x.prix) > 0 && x.date);
    if (!h.length) return null;
    let poids = 0, somme = 0, recents = 0;
    h.forEach(x => {
      let mois = (ref - new Date(x.date.slice(0, 10) + 'T12:00:00')) / (30.4375 * 864e5); if (mois < 0) mois = 0;
      if (mois <= 12) { const p = 12 - Math.floor(mois); poids += p; somme += p * num(x.prix); recents++; }
    });
    const base = recents ? somme / poids : num(h.slice().sort((a, b) => b.date.localeCompare(a.date))[0].prix);
    const cible = dateTravaux ? new Date(dateTravaux + 'T12:00:00') : ref;
    const annees = Math.max(0, (cible - ref) / (365.25 * 864e5));
    return { base: Math.round(base * 1e4) / 1e4, prix: r2(base * Math.pow(1 + num(hausse) / 100, annees)), releves: h.length, recents, annees: r2(annees) };
  },
  /* Fournisseurs d'une catégorie classés pour un chantier */
  classer(fournisseurs, categorie, chantier, { euroParKm = 0.6, voyages = 1 } = {}) {
    return (fournisseurs || []).filter(f => !categorie || norm(f.categorie || '').includes(norm(categorie)))
      .map(f => { const d = DG.distanceKm(f, chantier); return { f, distance: d == null ? null : r2(d), transport: d == null ? null : r2(d * 2 * num(euroParKm) * Math.max(1, num(voyages))) }; })
      .sort((a, b) => (a.distance ?? 1e9) - (b.distance ?? 1e9) || num(a.f.delai) - num(b.f.delai));
  },
  positionAffaire(a) {
    if (!a) return null;
    if (a.site && a.site.lat != null) return { lat: a.site.lat, lon: a.site.lon };
    if (a.lat != null) return { lat: a.lat, lon: a.lon };
    return null;
  }
};
if (typeof module !== 'undefined' && module.exports) module.exports = DG;

async function geocoderAdresse(texte) {
  const j = await geoGet('https://api-adresse.data.gouv.fr/search/?limit=1&q=' + encodeURIComponent(texte));
  const f = j.features && j.features[0];
  if (!f) throw new Error('Adresse introuvable : ' + texte);
  return { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], label: f.properties.label };
}

if (typeof window !== 'undefined' && typeof V !== 'undefined') {
  /* ---------- Achats : deux onglets de plus ---------- */
  const achatsOrig = V.achats;
  const ongletsDG = [['proches', 'Fournisseurs proches'], ['previsions', 'Prix prévisionnels']];
  const barreOnglets = actif => ['commandes', 'Commandes', 'factures', 'Factures fournisseurs', 'fournisseurs', 'Fournisseurs', 'prix', 'Évolution des prix', 'proches', 'Fournisseurs proches', 'previsions', 'Prix prévisionnels']
    .reduce((acc, x, i, t) => i % 2 ? acc : acc + `<div class="tab ${t[i] === actif ? 'on' : ''}" onclick="location.hash='#/achats/${t[i]}'">${t[i + 1]}</div>`, '');
  V.achats = p => {
    const onglet = p[0] || 'commandes';
    if (onglet === 'proches') return { titre: 'Achats', html: `<div class="head"><div><h1>Achats</h1><div class="sub">Le fournisseur le plus proche du chantier, transport compris</div></div></div><div class="tabs">${barreOnglets('proches')}</div>${pageProches()}` };
    if (onglet === 'previsions') return { titre: 'Achats', html: `<div class="head"><div><h1>Achats</h1><div class="sub">Prix lissés et projetés à la date des travaux</div></div></div><div class="tabs">${barreOnglets('previsions')}</div>${pagePrevisions()}` };
    const r = achatsOrig(p);
    if (r && r.html) r.html = r.html.replace(/<div class="tabs">(?:<div class="tab[^>]*>[^<]*<\/div>)+<\/div>/, `<div class="tabs">${barreOnglets(onglet)}</div>`);
    return r;
  };

  const etatProches = { affaire: '', categorie: '', voyages: 1 };
  function pageProches() {
    const R = DB.d.reglages; const af = byId('affaires', etatProches.affaire); const pos = DG.positionAffaire(af);
    const cats = [...new Set(DB.d.fournisseurs.map(f => f.categorie).filter(Boolean))].sort();
    const res = DG.classer(DB.d.fournisseurs, etatProches.categorie, pos, { euroParKm: R.euroParKm, voyages: etatProches.voyages });
    const nonLoc = DB.d.fournisseurs.filter(f => f.lat == null && (f.adresse || f.ville)).length;
    App.apres(() => {
      const s = (id, k, f = v => v) => { const e = $(id); if (e) e.onchange = () => { etatProches[k] = f(e.value); App.render(); }; };
      s('#prAff', 'affaire'); s('#prCat', 'categorie'); s('#prVoy', 'voyages', v => Math.max(1, num(v)));
      const ek = $('#prEkm'); if (ek) ek.onchange = () => { R.euroParKm = num(ek.value); DB.commit('Réglage transport', fmtE(R.euroParKm) + '/km'); App.render(); };
      const bl = $('#prLocF'); if (bl) bl.onclick = async () => {
        bl.disabled = true; let ok = 0, ko = 0;
        for (const f of DB.d.fournisseurs.filter(x => x.lat == null && (x.adresse || x.ville))) {
          try { const g = await geocoderAdresse([f.adresse, f.cp, f.ville].filter(Boolean).join(' ')); f.lat = g.lat; f.lon = g.lon; ok++; } catch (e) { ko++; }
        }
        DB.commit('Localisation des fournisseurs', ok + ' localisé(s)'); toast(ok + ' fournisseur(s) localisé(s)' + (ko ? ', ' + ko + ' introuvable(s)' : ''), ko ? 'warn' : 'ok'); App.render();
      };
      const ba = $('#prLocA'); if (ba) ba.onclick = async () => {
        try { const g = await geocoderAdresse([af.adresse, af.cp, af.ville].filter(Boolean).join(' ')); af.site = af.site || {}; af.site.lat = g.lat; af.site.lon = g.lon; DB.upd('affaires', af, 'position du chantier'); toast('Chantier localisé : ' + g.label, 'ok'); App.render(); }
        catch (e) { toast(e.message, 'bad'); }
      };
    });
    return `<div class="card mb"><div class="form">
<div class="fld w5"><label>Chantier (affaire)</label><select id="prAff"><option value="">—</option>${DB.d.affaires.filter(a => !['Clôturé', 'Perdu'].includes(a.statut)).map(a => `<option value="${a.id}" ${a.id === etatProches.affaire ? 'selected' : ''}>${esc(a.numero + ' — ' + a.nom)}</option>`).join('')}</select></div>
<div class="fld w3"><label>Catégorie</label><select id="prCat"><option value="">Toutes</option>${cats.map(c => `<option ${c === etatProches.categorie ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
<div class="fld w2"><label>Voyages</label><input id="prVoy" class="num" value="${etatProches.voyages}"></div>
<div class="fld w2"><label>Transport (€/km)</label><input id="prEkm" class="num" value="${String(num(R.euroParKm)).replace('.', ',')}"></div></div>
${af && !pos ? `<div class="alert warn mt">Le chantier « ${esc(af.nom)} » n'est pas localisé. ${Platform.bureau ? '<button class="btn sm" id="prLocA">Localiser son adresse</button>' : '(localisation possible dans l\'application de bureau)'}</div>` : ''}
${nonLoc ? `<div class="alert mt">${nonLoc} fournisseur(s) avec une adresse mais sans position. ${Platform.bureau ? '<button class="btn sm" id="prLocF">Les localiser</button>' : ''}</div>` : ''}</div>
${!af ? '<div class="empty">Choisissez un chantier pour classer les fournisseurs.</div>' : tableau({ id: 'tbProches', rows: res, cols: [
  { l: '', v: x => res.indexOf(x), h: x => res.indexOf(x) === 0 && x.distance != null ? '🥇' : '' },
  { l: 'Fournisseur', v: x => x.f.nom, h: x => `<b>${esc(x.f.nom)}</b><div class="small mut">${esc([x.f.adresse, x.f.cp, x.f.ville].filter(Boolean).join(' '))}</div>` },
  { l: 'Catégorie', v: x => x.f.categorie || '' }, { l: 'Téléphone', v: x => x.f.tel || '' },
  { l: 'Distance', num: 1, v: x => x.distance ?? 1e9, h: x => x.distance == null ? '<span class="mut">non localisé</span>' : fmtN(Math.round(x.distance)) + ' km' },
  { l: 'Transport A/R', num: 1, v: x => x.transport ?? 1e9, h: x => x.transport == null ? '—' : fmtE(x.transport) },
  { l: 'Délai', num: 1, v: x => num(x.f.delai), h: x => x.f.delai ? fmtN(x.f.delai) + ' j' : '—' }], vide: 'Aucun fournisseur dans cette catégorie' })}
<p class="small mut">Distances à vol d'oiseau. Transport = distance × 2 × €/km × voyages. Positions : Base Adresse Nationale.</p>`;
  }

  const etatPrev = { date: '', q: '' };
  function pagePrevisions() {
    const R = DB.d.reglages;
    const arts = DB.d.articles.filter(a => (a.historique || []).length || num(a.prixAchat)).filter(a => !etatPrev.q || norm(a.ref + ' ' + a.designation + ' ' + a.famille).includes(norm(etatPrev.q)));
    App.apres(() => {
      const dt = $('#pvDate'); if (dt) dt.onchange = () => { etatPrev.date = dt.value; App.render(); };
      const h = $('#pvHausse'); if (h) h.onchange = () => { R.hausseAnnuelle = num(h.value); DB.commit('Réglage hausse des prix', fmtP(R.hausseAnnuelle)); App.render(); };
      const q = $('#pvQ'); if (q) q.oninput = debounce(() => { etatPrev.q = q.value; App.render(); setTimeout(() => { const i = $('#pvQ'); i.focus(); i.setSelectionRange(99, 99); }); }, 250);
    });
    const ligne = a => { const hist = (a.historique || []).length ? a.historique : [{ date: a.majPrix || today(), prix: a.prixAchat }]; return DG.prixLisse(hist, { hausse: R.hausseAnnuelle, dateTravaux: etatPrev.date || null }); };
    return `<div class="card mb"><div class="form">
<div class="fld w4"><label>Date prévue des travaux</label><input type="date" id="pvDate" value="${esc(etatPrev.date)}"></div>
<div class="fld w3"><label>Hausse prévue (% par an)</label><input id="pvHausse" class="num" value="${String(num(R.hausseAnnuelle)).replace('.', ',')}"></div>
<div class="fld w5"><label>Filtrer</label><input id="pvQ" type="search" value="${esc(etatPrev.q)}" placeholder="Référence, désignation, famille…"></div></div>
<p class="small mut mt">Prix lissé : moyenne des relevés des 12 derniers mois, les plus récents comptant davantage (poids 12 pour le mois en cours, 1 pour il y a 11 mois). Il est ensuite projeté à la date des travaux avec la hausse prévue.</p></div>
${tableau({ id: 'tbPrev', rows: arts, cols: [
  { l: 'Article', v: a => a.designation, h: a => `<b>${esc(a.designation)}</b><div class="small mut">${esc(a.ref || '')} · ${esc(nomDe('fournisseurs', a.fournisseurId))}</div>` },
  { l: 'Unité', v: a => a.unite || '' },
  { l: 'Prix actuel', num: 1, v: a => num(a.prixAchat), h: a => fmtE(a.prixAchat) },
  { l: 'Prix lissé', num: 1, v: a => ligne(a)?.base ?? 0, h: a => { const x = ligne(a); return x ? fmtE(x.base) + `<div class="small mut">${x.recents}/${x.releves} relevé(s) récents</div>` : '—'; } },
  { l: etatPrev.date ? 'Prévu au ' + fmtD(etatPrev.date) : 'Prévu (choisir une date)', num: 1, v: a => ligne(a)?.prix ?? 0, h: a => { const x = ligne(a); return x ? `<b>${fmtE(x.prix)}</b>` : '—'; } },
  { l: 'Écart', num: 1, v: a => { const x = ligne(a); return x && num(a.prixAchat) ? (x.prix - num(a.prixAchat)) / num(a.prixAchat) * 100 : 0; }, h: a => { const x = ligne(a); if (!x || !num(a.prixAchat)) return '—'; const e = (x.prix - num(a.prixAchat)) / num(a.prixAchat) * 100; return `<span class="${e > 0 ? 'bad-t' : 'ok-t'}">${e > 0 ? '+' : ''}${fmtP(e)}</span>`; } }
], vide: 'Aucun article avec un prix' })}
${lectureSeule() || !etatPrev.date ? '' : '<div class="actions mt"><button class="btn" id="pvAppl" title="Remplace le prix d\'achat des articles par le prix prévu à cette date">Utiliser ces prix prévus dans les articles…</button></div>'}`;
  }
  document.addEventListener('click', async e => {
    if (e.target && e.target.id === 'pvAppl') {
      if (!(await confirmer('Remplacer le prix d\'achat des articles affichés par le prix prévu au ' + fmtD(etatPrev.date) + ' ? (Ctrl+Z ou une sauvegarde permettent de revenir en arrière)'))) return;
      let n = 0; const R = DB.d.reglages;
      DB.d.articles.forEach(a => { const hist = (a.historique || []).length ? a.historique : null; if (!hist) return; const x = DG.prixLisse(hist, { hausse: R.hausseAnnuelle, dateTravaux: etatPrev.date }); if (x && x.prix !== num(a.prixAchat)) { a.prixAchat = x.prix; n++; } });
      DB.commit('Prix prévus appliqués', n + ' article(s) au ' + fmtD(etatPrev.date)); toast(n + ' prix mis à jour', 'ok'); App.render();
    }
  });

  /* ---------- Devis : comparer les indices ---------- */
  window.comparerIndices = id => {
    const d = byId('devis', id); if (!d) return;
    const fr = DB.d.devis.filter(x => x.numero === d.numero).sort((a, b) => (a.indice || 'A').localeCompare(b.indice || 'A'));
    const L = fr.map(x => ({ x, t: totauxDevis(x) }));
    const meilleur = L.reduce((m, y) => y.t.tauxMarge > m.t.tauxMarge ? y : m, L[0]);
    modal({ titre: 'Comparer les indices du devis ' + d.numero, taille: 'wide', corps: fr.length < 2
      ? '<p>Ce devis n\'a qu\'un indice. Créez un nouvel indice (bouton « Nouvel indice » ou « Dupliquer ») pour préparer une variante, puis comparez-les ici.</p>'
      : `<div class="tw"><table class="t"><thead><tr><th>Indice</th><th>Statut</th><th class="num">HT</th><th class="num">TTC</th><th class="num">Déboursé</th><th class="num">Marge</th><th class="num">Heures</th><th></th></tr></thead><tbody>${L.map(({ x, t }) => `<tr><td><b>${esc(x.indice || 'A')}</b> <span class="small mut">${fmtD(x.date)}</span></td><td>${pill(x.statut)}</td><td class="num">${fmtE(t.ht)}</td><td class="num">${fmtE(t.ttc)}</td><td class="num">${fmtE(t.ds.total)}</td><td class="num">${fmtE(t.marge)}<div class="small ${x === meilleur.x ? 'ok-t' : 'mut'}">${fmtP(t.tauxMarge)}</div></td><td class="num">${fmtN(r2(t.ds.heures))}</td><td><a href="#/devis/${x.id}" onclick="document.querySelector('.modal-bg')?.remove()">Ouvrir</a></td></tr>`).join('')}</tbody></table></div>
<p class="small mut">La meilleure marge est en vert. Lots : ${[...new Set(L.flatMap(({ t }) => t.lots.map(l => l.titre)))].map(esc).join(', ')}.</p>`, boutons: [{ t: 'Fermer' }] });
  };
  if (typeof editeurDevis === 'function') {
    const editeurOrig = editeurDevis;
    // eslint-disable-next-line no-global-assign
    editeurDevis = function (d) {
      const r = editeurOrig(d);
      if (d && r && r.html) r.html = r.html.replace('<div class="actions">', `<div class="actions"><button class="btn" onclick="comparerIndices('${d.id}')" title="Indices (variantes) de ce devis côte à côte">Comparer les indices</button>`);
      return r;
    };
  }
}
