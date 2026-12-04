/* Roseau Gestion 1.2 — étude de site : photos, données publiques, mesures, analyse IA, avant-projet */
'use strict';
const CATS_PHOTO = [['ensemble', 'Vue d\'ensemble'], ['acces', 'Accès des engins'], ['limites', 'Limites et voisinage'], ['vegetation', 'Végétation et arbres'], ['eau', 'Eau, fossé, exutoire'], ['reseaux', 'Réseaux et regards existants'], ['sol', 'Sol, fosse de sondage'], ['autre', 'Autre']];
const PRISE_DE_VUE = [
  ['ensemble', 4, 'Vue d\'ensemble depuis chaque angle du terrain (4 photos), téléphone à hauteur d\'yeux, horizon visible'],
  ['acces', 1, 'Accès depuis la route : largeur du portail ou du chemin, pente, sol porteur ou non'],
  ['limites', 1, 'Limites de propriété, clôtures, maisons voisines, puits'],
  ['vegetation', 1, 'Arbres à conserver ou à abattre, haies, souches'],
  ['eau', 1, 'Fossé, ruisseau, exutoire, zones humides ou eau stagnante'],
  ['reseaux', 1, 'Regards, fosse existante, compteur, poteaux, câbles aériens'],
  ['sol', 1, 'Coupe de la fosse de sondage avec le mètre posé verticalement']
];
const NATURES_SOL = ['Terre végétale', 'Remblai', 'Limon', 'Sable', 'Graves', 'Argile', 'Marne', 'Calcaire altéré', 'Rocher'];

/* Ouvrage complémentaire nécessaire aux ajustements (ajouté aux bibliothèques existantes) */
function verifierBiblioSite() {
  if (!DB.d.ouvrages.length || DB.d.ouvrages.some(o => o.code === 'TER-05')) return;
  DB.d.ouvrages.push({ id: 'o_roche', code: 'TER-05', famille: 'Terrassement', designation: 'Plus-value terrassement en terrain rocheux (brise-roche hydraulique)', unite: 'm³', tva: 20, description: '', composants: [{ id: uid(), type: 'materiel', refId: DB.d.materiel.find(m => /pelle/i.test(m.nom))?.id || '', qte: 0.18 }, { id: uid(), type: 'mo', refId: '', qte: 0.12 }, { id: uid(), type: 'divers', refId: '', qte: 1, libelle: 'Location brise-roche hydraulique', pu: 14 }] });
}

/* ---------- Lecture EXIF (GPS, direction, date) d'une photo JPEG ---------- */
function lireExif(buf) {
  const v = new DataView(buf); if (v.getUint16(0) !== 0xFFD8) return {};
  let o = 2;
  while (o < v.byteLength - 4) {
    const m = v.getUint16(o); const len = v.getUint16(o + 2);
    if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {
      const t = o + 10; const le = v.getUint16(t) === 0x4949; const u16 = p => v.getUint16(p, le), u32 = p => v.getUint32(p, le);
      const rat = p => { const d = u32(p + 4); return d ? u32(p) / d : 0; };
      const ifd = off => { const r = {}; const n = u16(t + off); for (let i = 0; i < n; i++) { const e = t + off + 2 + i * 12; const tag = u16(e), type = u16(e + 2), cnt = u32(e + 4); const vo = cnt * ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }[type] || 1) > 4 ? t + u32(e + 8) : e + 8; r[tag] = { type, cnt, vo }; } return r; };
      const val = x => { if (!x) return null; if (x.type === 2) { let s = ''; for (let i = 0; i < x.cnt - 1; i++) s += String.fromCharCode(v.getUint8(x.vo + i)); return s; } if (x.type === 5) return [...Array(x.cnt)].map((_, i) => rat(x.vo + i * 8)); if (x.type === 3) return u16(x.vo); if (x.type === 4) return u32(x.vo); if (x.type === 1) return v.getUint8(x.vo); return null; };
      const i0 = ifd(u32(t + 4)); const res = {};
      if (i0[0x8769]) { const ex = ifd(val(i0[0x8769])); const d = val(ex[0x9003]); if (d) res.date = d.slice(0, 10).replace(/:/g, '-') + ' ' + d.slice(11, 16); }
      if (i0[0x8825]) { const g = ifd(val(i0[0x8825])); const dms = a => a ? a[0] + a[1] / 60 + a[2] / 3600 : null; const la = dms(val(g[2])), lo = dms(val(g[4]));
        if (la != null && lo != null) { res.lat = (val(g[1]) === 'S' ? -1 : 1) * la; res.lon = (val(g[3]) === 'W' ? -1 : 1) * lo; }
        const al = val(g[6]); if (al) res.alt = (val(g[5]) === 1 ? -1 : 1) * al[0]; const di = val(g[17]); if (di) res.dir = di[0]; }
      return res;
    }
    if ((m & 0xFF00) !== 0xFF00) break; o += 2 + len;
  }
  return {};
}
async function reduirePhoto(file, max = 1600) {
  const bmp = await createImageBitmap(file); const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.82);
}
const dirTexte = az => az == null || isNaN(az) ? '—' : ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'][Math.round(((az % 360) + 360) % 360 / 45) % 8];

/* ---------- Soleil (calcul local) ---------- */
function soleil(lat) {
  const r = Math.PI / 180; const f = lat * r; const res = {};
  for (const [k, dec] of [['hiver', -23.44], ['equinoxe', 0], ['ete', 23.44]]) {
    const d = dec * r; const h0 = Math.acos(Math.max(-1, Math.min(1, -Math.tan(f) * Math.tan(d))));
    res[k] = { midi: r2(90 - lat + dec), jour: r2(2 * h0 / r / 15), lever: r2(Math.acos(Math.max(-1, Math.min(1, Math.sin(d) / Math.cos(f)))) / r) };
  }
  return res;
}

/* ---------- Données publiques ---------- */
async function geoGet(url, format) { if (!Platform.bureau) throw new Error('disponible dans l\'application de bureau'); const r = await window.roseau.geo(url, format); if (r.erreur) throw new Error(r.erreur); return format === 'text' ? r.texte : r.json; }
const resumeJSON = (j, cles) => { const out = []; const walk = (o, k) => { if (o == null || out.length > 6) return; if (typeof o === 'object') { Object.entries(o).forEach(([kk, vv]) => walk(vv, kk)); return; } if (typeof o === 'string' && cles.some(c => norm(k || '').includes(c)) && o.length < 140 && !out.includes(o)) out.push(o); }; walk(j); return out; };
async function chercherDonneesSite(a, journal) {
  const S = a.site; const G = S.geo = S.geo || {}; const log = (t, ok, det) => journal({ t, ok, det });
  // 1. Position
  if (S.lat == null || S.lon == null) {
    const gps = S.photos.filter(p => p.lat != null); if (gps.length) { S.lat = r2(gps.reduce((s, p) => s + p.lat, 0) / gps.length * 1e6) / 1e6; S.lon = r2(gps.reduce((s, p) => s + p.lon, 0) / gps.length * 1e6) / 1e6; log('Position tirée des photos', true, gps.length + ' photo(s) géolocalisée(s)'); }
    else { const q = [S.adresse || a.adresse, a.ville].filter(Boolean).join(' '); if (!q) throw new Error('Pas de position : saisissez l\'adresse, des coordonnées ou ajoutez des photos géolocalisées.'); const j = await geoGet('https://api-adresse.data.gouv.fr/search/?limit=1&q=' + encodeURIComponent(q)); const f = j.features?.[0]; if (!f) throw new Error('Adresse introuvable : ' + q); [S.lon, S.lat] = f.geometry.coordinates; log('Position par l\'adresse', true, f.properties.label); }
  }
  const { lat, lon } = S; const dLat = m => m / 111320, dLon = m => m / (111320 * Math.cos(lat * Math.PI / 180));
  try { const j = await geoGet(`https://api-adresse.data.gouv.fr/reverse/?lon=${lon}&lat=${lat}`); const p = j.features?.[0]?.properties; if (p) { G.commune = p.city; G.insee = p.citycode; G.adresseProche = p.label; } log('Commune', !!p, p?.city || ''); } catch (e) { log('Commune', false, e.message); }
  // 2. Relief : grille 5 × 5 points sur 60 m, plan moyen
  try {
    const pts = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) pts.push({ x: j * 15, y: i * 15, lat: lat + dLat(i * 15), lon: lon + dLon(j * 15) });
    const j = await geoGet(`https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json?resource=ign_rge_alti_wld&zonly=true&lon=${pts.map(p => p.lon.toFixed(7)).join('|')}&lat=${pts.map(p => p.lat.toFixed(7)).join('|')}`);
    const zs = (j.elevations || []).map(e => typeof e === 'number' ? e : e.z); if (zs.length !== pts.length || zs.some(z => z == null || z < -1000)) throw new Error('altitudes incomplètes');
    pts.forEach((p, i) => p.z = zs[i]);
    const n = pts.length, sx = sum(pts, p => p.x), sy = sum(pts, p => p.y), sz = sum(pts, p => p.z), sxx = sum(pts, p => p.x * p.x), syy = sum(pts, p => p.y * p.y), sxz = sum(pts, p => p.x * p.z), syz = sum(pts, p => p.y * p.z);
    const a1 = (sxz - sx * sz / n) / (sxx - sx * sx / n), b1 = (syz - sy * sz / n) / (syy - sy * sy / n);
    G.alt = r2(pts[12].z); G.pente = r2(Math.hypot(a1, b1) * 100); G.azimutPente = Math.round(((Math.atan2(-a1, -b1) * 180 / Math.PI) + 360) % 360); G.denivele = r2(Math.max(...zs) - Math.min(...zs)); G.grille = pts.map(p => ({ x: p.x, y: p.y, z: r2(p.z) }));
    log('Altitudes IGN (RGE ALTI)', true, `altitude ${fmtN(G.alt)} m, pente moyenne ${fmtN(G.pente)} %, dénivelé ${fmtN(G.denivele)} m sur 60 m`);
    // Profil dans le sens de la pente, 80 m
    const az = G.azimutPente * Math.PI / 180; const A = [lat - dLat(40 * Math.cos(az)), lon - dLon(40 * Math.sin(az))], B = [lat + dLat(40 * Math.cos(az)), lon + dLon(40 * Math.sin(az))];
    try { const pj = await geoGet(`https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevationLine.json?resource=ign_rge_alti_wld&sampling=21&profile_mode=simple&lon=${A[1].toFixed(7)}|${B[1].toFixed(7)}&lat=${A[0].toFixed(7)}|${B[0].toFixed(7)}`); G.profil = (pj.elevations || []).map(e => r2(e.z)).filter(z => z > -1000); log('Profil en long', G.profil.length > 2, G.profil.length + ' points'); } catch (e) { G.profil = []; log('Profil en long', false, e.message); }
  } catch (e) { log('Altitudes IGN', false, e.message); }
  // 3. Risques (Géorisques)
  const ll = `${lon},${lat}`;
  try { const j = await geoGet(`https://georisques.gouv.fr/api/v1/rga?latlon=${ll}`); G.argiles = resumeJSON(j, ['expo', 'libelle', 'alea']).join(' · ') || 'non renseigné'; log('Retrait-gonflement des argiles', true, G.argiles); } catch (e) { log('Retrait-gonflement des argiles', false, e.message); }
  try { const j = await geoGet(`https://georisques.gouv.fr/api/v1/zonage_sismique?latlon=${ll}`); G.sismique = resumeJSON(j, ['zone', 'sismicite', 'libelle']).join(' · ') || 'non renseigné'; log('Zone sismique', true, G.sismique); } catch (e) { log('Zone sismique', false, e.message); }
  try { const j = await geoGet(`https://georisques.gouv.fr/api/v1/gaspar/risques?latlon=${ll}&rayon=1000`); G.risques = [...new Set(resumeJSON(j, ['libelle_risque']).concat((j.data || []).flatMap(x => (x.risques_detail || []).map(r => r.libelle_risque_long))).filter(Boolean))].slice(0, 12); log('Risques recensés (GASPAR)', true, G.risques.join(', ') || 'aucun'); } catch (e) { log('Risques recensés', false, e.message); }
  if (G.insee) { try { const j = await geoGet(`https://georisques.gouv.fr/api/v1/radon?code_insee=${G.insee}`); G.radon = resumeJSON(j, ['classe', 'potentiel']).join(' · '); log('Potentiel radon', true, G.radon); } catch (e) { log('Potentiel radon', false, e.message); } }
  // 4. Géologie (BRGM)
  try {
    const bb = [lon - 0.002, lat - 0.002, lon + 0.002, lat + 0.002].join(',');
    const t = await geoGet(`https://geoservices.brgm.fr/geologie?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&LAYERS=SCAN_D_GEOL50&QUERY_LAYERS=SCAN_D_GEOL50&STYLES=&SRS=EPSG:4326&BBOX=${bb}&WIDTH=101&HEIGHT=101&X=50&Y=50&INFO_FORMAT=text/html&FEATURE_COUNT=3`, 'text');
    G.geologie = t.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600) || 'Pas d\'information à ce point';
    log('Carte géologique BRGM', true, G.geologie.slice(0, 90));
  } catch (e) { log('Carte géologique BRGM', false, e.message); }
  // 5. Cadastre
  try { const j = await geoGet('https://apicarto.ign.fr/api/cadastre/parcelle?geom=' + encodeURIComponent(JSON.stringify({ type: 'Point', coordinates: [lon, lat] }))); const p = j.features?.[0]?.properties; if (p) G.cadastre = { section: p.section, numero: p.numero, contenance: p.contenance, commune: p.nom_com, prefixe: p.com_abs }; log('Parcelle cadastrale', !!p, p ? `section ${p.section} n° ${p.numero}, ${fmtN(p.contenance)} m²` : 'non trouvée'); } catch (e) { log('Parcelle cadastrale', false, e.message); }
  G.soleil = soleil(lat); G.date = today();
  log('Ensoleillement (calcul)', true, `soleil à midi : ${fmtN(G.soleil.hiver.midi)}° en hiver, ${fmtN(G.soleil.ete.midi)}° en été`);
}

/* ---------- Synthèse : ajustements proposés ---------- */
function synthese(a) {
  const S = a.site; const G = S.geo || {}; const IAs = S.analyse?.json || {}; const T = S.terrain || {};
  const pente = num(S.ajust?.penteManuelle) || G.pente || num(IAs.relief?.pente_estimee_pct) || 0;
  const hz = (T.horizons || []).filter(h => h.nature);
  const rocheProf = hz.find(h => /Rocher|Calcaire/.test(h.nature))?.de;
  const argile = hz.some(h => /Argile|Marne/.test(h.nature)) || /moyen|fort/i.test(G.argiles || '');
  const nappe = T.eau !== '' && T.eau != null ? num(T.eau) : (/nappe/i.test((G.risques || []).join(' ')) ? 1 : null);
  const acces = S.ajust?.acces || IAs.acces?.classe || 'large';
  const expo = G.azimutPente != null && G.pente > 2 ? dirTexte((G.azimutPente) % 360) : (IAs.exposition || '');
  const K = num(T.permeabilite);
  return { pente, rocheProf, argile, nappe, acces, expo, K,
    lignes: [
      { k: 'pente', l: 'Pente du terrain', v: pente ? fmtP(pente) : 'inconnue', effet: pente >= 15 ? '+40 % de terrassement et soutènement en gabions côté aval' : pente >= 8 ? '+25 % de terrassement (déblai-remblai)' : pente >= 3 ? '+10 % de terrassement' : 'aucun', actif: pente >= 3 },
      { k: 'roche', l: 'Rocher', v: rocheProf != null ? 'à ' + fmtN(rocheProf) + ' m' : 'non rencontré', effet: rocheProf != null ? 'plus-value brise-roche sous ' + fmtN(rocheProf) + ' m' : 'aucun', actif: rocheProf != null },
      { k: 'argile', l: 'Sol argileux', v: argile ? 'oui' : 'non', effet: argile ? '+15 % de terrassement, drainage renforcé' : 'aucun', actif: argile },
      { k: 'nappe', l: 'Eau dans le sol', v: nappe != null ? 'à ' + fmtN(nappe) + ' m' : 'non observée', effet: nappe != null && nappe < 2 ? 'drainage périphérique et pompage pendant les travaux' : 'aucun', actif: nappe != null && nappe < 2 },
      { k: 'acces', l: 'Accès des engins', v: { large: 'large (pelle 8 t)', moyen: 'moyen (pelle 5 t)', etroit: 'étroit (mini-pelle)' }[acces] || acces, effet: acces === 'etroit' ? 'mini-pelle à la place de la pelle 8 t, rendement −40 %' : acces === 'moyen' ? 'rendement de terrassement −15 %' : 'aucun', actif: acces !== 'large' },
      { k: 'expo', l: 'Exposition', v: expo ? 'pente tournée vers le ' + expo : 'plat', effet: /sud/.test(expo) ? 'végétaux tolérant chaleur et sécheresse' : /nord/.test(expo) ? 'végétaux supportant l\'ombre, reprise plus lente' : 'aucun', actif: /sud|nord/.test(expo) },
      { k: 'perm', l: 'Perméabilité', v: K ? fmtN(K) + ' mm/h' : 'non mesurée', effet: !K ? 'test de perméabilité à faire pour un ANC' : K < 15 ? 'sol peu perméable : filtre drainé avec exutoire' : K > 500 ? 'sol très perméable : protection de la nappe' : 'infiltration possible', actif: !!K }
    ] };
}
function appliquerAjustements(d, a, ctx) {
  const sy = synthese(a); const off = new Set(a.site.ajustOff || []); const notes = [];
  const lignes = d.lots.flatMap(l => l.lignes).filter(l => l.type === 'ouvrage');
  const terr = lignes.filter(l => /^TER-0[1-4]/.test(l.code || ''));
  const mult = (L, k, raison) => L.forEach(l => { l.qte = r2(num(l.qte) * k); l.description = ((l.description || '') + '\nAjustement site : ' + raison).trim(); });
  const ajoute = (titre, code, q, raison) => { const o = DB.d.ouvrages.find(x => x.code === code); if (!o || !(q > 0)) return; let lot = d.lots.find(l => l.titre === titre) || (code.startsWith('TER') && d.lots.find(l => l.lignes.some(x => /^TER/.test(x.code || '')))); if (!lot) d.lots.push(lot = { id: uid(), titre, lignes: [] }); const li = ligneDepuisOuvrage(o, r2(q)); li.description = 'Ajustement site : ' + raison; lot.lignes.push(li); };
  if (!off.has('pente') && sy.pente >= 3) { const k = sy.pente >= 15 ? 1.4 : sy.pente >= 8 ? 1.25 : 1.1; mult(terr.filter(l => /TER-0[23]/.test(l.code)), k, `pente de ${fmtP(sy.pente)} (+${Math.round((k - 1) * 100)} %)`); notes.push(`Pente ${fmtP(sy.pente)} : terrassements majorés de ${Math.round((k - 1) * 100)} %`); if (sy.pente >= 15) { const cote = Math.sqrt(ctx.surface || 100); ajoute('Soutènement', 'AME-01', Math.round(cote * Math.max(0.5, sy.pente / 100 * cote / 2)), `soutènement aval, pente ${fmtP(sy.pente)}`); notes.push('Soutènement en gabions ajouté côté aval (à valider sur relevé)'); } }
  if (!off.has('argile') && sy.argile) { mult(terr.filter(l => /TER-02/.test(l.code)), 1.15, 'sol argileux (+15 %)'); notes.push('Sol argileux : terrassement +15 %, drainage à soigner'); }
  if (!off.has('roche') && sy.rocheProf != null) { const prof = ctx.profondeur || 1; const fouille = sum(terr.filter(l => /TER-02/.test(l.code)), l => num(l.qte)); const part = Math.max(0, (prof + 0.3 - sy.rocheProf) / (prof + 0.3)); ajoute('Terrassements', 'TER-05', fouille * part, `rocher rencontré à ${fmtN(sy.rocheProf)} m`); if (part > 0) notes.push(`Rocher à ${fmtN(sy.rocheProf)} m : ${Math.round(part * 100)} % de la fouille au brise-roche`); }
  if (!off.has('nappe') && sy.nappe != null && sy.nappe < 2) { ajoute('Drainage et protection contre l\'eau', 'PHY-05', Math.round(4 * Math.sqrt(ctx.surface || 100)), `eau à ${fmtN(sy.nappe)} m`); let lot = d.lots.find(l => l.titre === 'Drainage et protection contre l\'eau'); lot?.lignes.push({ id: uid(), type: 'ouvrage', designation: 'Pompage et rabattement de nappe pendant les travaux', unite: 'ft', qte: 1, tva: DB.d.reglages.tvaDefaut, composants: [], prixManuel: false, description: 'Ajustement site : à chiffrer selon le débit' }); notes.push(`Eau à ${fmtN(sy.nappe)} m : drainage périphérique et pompage à prévoir`); }
  if (!off.has('acces') && sy.acces !== 'large') { const mini = DB.d.materiel.find(m => /mini/i.test(m.nom)); const k = sy.acces === 'etroit' ? 1.6 : 1.15; lignes.forEach(l => (l.composants || []).forEach(c => { if (c.type === 'materiel' && /pelle/i.test(nomDe('materiel', c.refId)) || c.type === 'mo' && /^TER/.test(l.code || '')) { if (sy.acces === 'etroit' && c.type === 'materiel' && mini && !/mini/i.test(nomDe('materiel', c.refId))) c.refId = mini.id; c.qte = r2(num(c.qte) * k * 1000) / 1000; } })); notes.push(sy.acces === 'etroit' ? 'Accès étroit : mini-pelle, rendements de terrassement −40 %' : 'Accès moyen : rendements de terrassement −15 %'); }
  if (!off.has('expo') && /sud|nord/.test(sy.expo)) { lignes.filter(l => /PHY-10|BAS-02|AME-04|BOI-0[23]/.test(l.code || '')).forEach(l => { l.description = ((l.description || '') + '\nAjustement site : ' + (/sud/.test(sy.expo) ? 'exposition sud, choisir des végétaux tolérant chaleur et sécheresse, arrosage de reprise' : 'exposition nord, végétaux supportant l\'ombre, reprise plus lente')).trim(); }); notes.push('Exposition ' + sy.expo + ' prise en compte pour les végétaux'); }
  if (!off.has('perm') && sy.K) notes.push(`Perméabilité ${fmtN(sy.K)} mm/h : ${sy.K < 15 ? 'filtre drainé avec exutoire' : sy.K > 500 ? 'sol très perméable, protéger la nappe' : 'infiltration possible'}`);
  d.ajustementsSite = notes; return notes;
}

/* ---------- Plan d'implantation (SVG) ---------- */
function planSite(a, W = 640, H = 440) {
  const S = a.site; const P = S.projet; const G = S.geo || {}; if (!P) return '<div class="empty">Choisissez le type d\'ouvrage et ses dimensions.</div>';
  const v = P.v; const formes = []; let ext = 10;
  if (P.k === 'phyto') { const s1 = v.eh * v.r1, s2 = v.eh * v.r2; const w1 = Math.sqrt(s1 / 1.5), l1 = w1 * 1.5, w2 = Math.sqrt(s2 / 1.5), l2 = w2 * 1.5; formes.push({ t: 'r', x: -l1 / 2, y: -w1 - 2, w: l1, h: w1, lab: `1er étage (amont) ${fmtN(r2(l1))} × ${fmtN(r2(w1))} m`, prof: v.p1 }, { t: 'r', x: -l2 / 2, y: 2, w: l2, h: w2, lab: `2e étage (aval) ${fmtN(r2(l2))} × ${fmtN(r2(w2))} m`, prof: v.p2 }); }
  else if (P.k === 'anc') { const s = v.eh * v.r1; const w = Math.sqrt(s / 1.5), l = w * 1.5; formes.push({ t: 'r', x: -l / 2, y: -w / 2, w: l, h: w, lab: `Filtre ${fmtN(r2(l))} × ${fmtN(r2(w))} m`, prof: v.p1 }); ext = l + 10; }
  else if (P.k === 'bassin') { formes.push({ t: 'e', rx: v.L / 2, ry: v.l / 2, lab: `Bassin ${fmtN(v.L)} × ${fmtN(v.l)} m`, prof: v.P, zp: v.zp }); ext = v.L + 8; }
  else if (P.k === 'berge') { formes.push({ t: 'r', x: -v.L / 2, y: -v.H * 0.7, w: v.L, h: v.H * 1.4, lab: `Berge ${fmtN(v.L)} ml`, berge: true }); ext = v.L + 10; }
  else if (P.k === 'ponton') { const w = Math.sqrt(v.S / 3), l = w * 3; formes.push({ t: 'r', x: -l / 2, y: -w / 2, w: l, h: w, lab: `Ponton ${fmtN(r2(l))} × ${fmtN(r2(w))} m` }); ext = l + 10; }
  else if (P.k === 'gabion') { formes.push({ t: 'r', x: -v.L / 2, y: -v.e / 2, w: v.L, h: v.e, lab: `Gabions ${fmtN(v.L)} × ${fmtN(v.H)} m` }); ext = v.L + 10; }
  void ext;
  // Repère local : x le long des courbes de niveau, y vers l'aval ; rotation selon l'orientation de la pente
  const az = G.azimutPente; const rot = az != null && G.pente > 1 ? az + 180 : 0; const rr0 = rot * Math.PI / 180;
  const coins = formes.flatMap(f => f.t === 'r' ? [[f.x, f.y], [f.x + f.w, f.y], [f.x, f.y + f.h], [f.x + f.w, f.y + f.h]] : [[-f.rx, -f.ry], [f.rx, -f.ry], [-f.rx, f.ry], [f.rx, f.ry]]).map(([x, y]) => [x * Math.cos(rr0) - y * Math.sin(rr0), x * Math.sin(rr0) + y * Math.cos(rr0)]);
  const bx = [Math.min(...coins.map(c => c[0])), Math.max(...coins.map(c => c[0]))], by = [Math.min(...coins.map(c => c[1])), Math.max(...coins.map(c => c[1]))];
  const sc = Math.min((W - 200) / Math.max(1, bx[1] - bx[0]), (H - 130) / Math.max(1, by[1] - by[0]));
  const cx = (W - 90) / 2 - (bx[0] + bx[1]) / 2 * sc, cy = 62 + (H - 100) / 2 - (by[0] + by[1]) / 2 * sc;
  const alt = G.alt; let g = ''; const labs = [];
  for (const f of formes) {
    if (f.t === 'r') { g += `<rect x="${f.x * sc}" y="${f.y * sc}" width="${f.w * sc}" height="${f.h * sc}" rx="3" fill="${f.berge ? '#cfe3d4' : '#d8e9f2'}" stroke="#1d5f8a" stroke-width="1.6"/>`; if (f.berge) g += `<line x1="${f.x * sc}" y1="${(f.y + f.h) * sc}" x2="${(f.x + f.w) * sc}" y2="${(f.y + f.h) * sc}" stroke="#3a7bd5" stroke-width="4"/>`; labs.push({ x: (f.x + f.w / 2) * sc, y: (f.y + f.h / 2) * sc, l: [f.lab, f.prof && alt ? `fond ≈ ${fmtN(r2(alt - f.prof))} m NGF` : ''] }); }
    else { g += `<ellipse rx="${f.rx * sc}" ry="${f.ry * sc}" fill="#d8e9f2" stroke="#1d5f8a" stroke-width="1.6"/><ellipse rx="${Math.max(1, f.rx - f.zp) * sc}" ry="${Math.max(1, f.ry - f.zp) * sc}" fill="#b9d6e8" stroke="#1d5f8a" stroke-dasharray="4 3"/>`; labs.push({ x: 0, y: 0, l: [f.lab, alt ? `fond ≈ ${fmtN(r2(alt - f.prof))} m NGF` : '', `zone plantée ${fmtN(f.zp)} m en berge`] }); }
  }
  const rr = rot * Math.PI / 180;
  const textes = labs.map(t => { const X = cx + t.x * Math.cos(rr) - t.y * Math.sin(rr), Y = cy + t.x * Math.sin(rr) + t.y * Math.cos(rr); const L = t.l.filter(Boolean); return L.map((s, i) => `<text x="${X.toFixed(1)}" y="${(Y + (i - (L.length - 1) / 2) * 15 + 4).toFixed(1)}" text-anchor="middle" font-size="${i ? 11 : 12}" font-weight="${i ? 400 : 650}" fill="${i ? '#33403a' : '#13201a'}" paint-order="stroke" stroke="#fbfcfa" stroke-width="3">${esc(s)}</text>`).join(''); }).join('');
  const bar = [1, 2, 5, 10, 20, 50, 100].find(m => m * sc > 60) || 100;
  const fl = (x, y, ang, lab, col) => `<g transform="translate(${x},${y}) rotate(${ang})"><line y1="22" y2="-22" stroke="${col}" stroke-width="2.2"/><path d="M0 -28 L-7 -14 L7 -14Z" fill="${col}"/></g><text x="${x}" y="${y + 44}" text-anchor="middle" font-size="11" fill="${col}">${lab}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;background:#fbfcfa;border:1px solid #dde2dc;border-radius:8px" role="img" aria-label="Plan d'implantation"><g transform="translate(${cx},${cy}) rotate(${rot})">${g}</g>${textes}
${fl(W - 50, 50, 0, 'Nord', '#13201a')}${az != null && G.pente > 1 ? fl(W - 50, 150, az, 'Pente ' + fmtN(G.pente) + ' %', '#b4372e') : ''}
<g transform="translate(24,${H - 26})"><rect width="${bar * sc}" height="6" fill="#13201a"/><text y="-6" font-size="11" fill="#13201a">${bar} m</text></g>
<text x="24" y="28" font-size="13" font-weight="700" fill="#13201a">${esc(GUIDES[P.k].nom)} — plan d'implantation</text><text x="24" y="46" font-size="11" fill="#4c5751">${alt ? 'Terrain naturel ≈ ' + fmtN(alt) + ' m NGF · ' : ''}${G.pente ? 'grand côté parallèle aux courbes de niveau' : 'terrain plat ou relief inconnu'} · avant-projet, à confirmer par relevé</text></svg>`;
}
function profilSVG(z, W = 520, H = 150) {
  if (!z || z.length < 3) return '';
  const mn = Math.min(...z), mx = Math.max(...z), amp = Math.max(0.5, mx - mn); const X = i => 40 + i * (W - 60) / (z.length - 1), Y = v => H - 24 - (v - mn) / amp * (H - 44);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="Profil du terrain"><polygon points="${X(0)},${H - 24} ${z.map((v, i) => X(i) + ',' + Y(v)).join(' ')} ${X(z.length - 1)},${H - 24}" fill="#e3efe7"/><polyline points="${z.map((v, i) => X(i) + ',' + Y(v)).join(' ')}" fill="none" stroke="#1f6b4a" stroke-width="2"/><text x="4" y="${Y(mx) + 4}" font-size="10" fill="#4c5751">${fmtN(r2(mx))} m</text><text x="4" y="${Y(mn) + 4}" font-size="10" fill="#4c5751">${fmtN(r2(mn))} m</text><text x="${X(0)}" y="${H - 6}" font-size="10" fill="#4c5751">amont</text><text x="${X(z.length - 1)}" y="${H - 6}" text-anchor="end" font-size="10" fill="#4c5751">aval (80 m)</text><line x1="${X((z.length - 1) / 2)}" x2="${X((z.length - 1) / 2)}" y1="12" y2="${H - 24}" stroke="#b4372e" stroke-dasharray="3 3"/><text x="${X((z.length - 1) / 2) + 4}" y="20" font-size="10" fill="#b4372e">site</text></svg>`;
}

/* ---------- Onglet « Étude de site » de l'affaire ---------- */
function ongletSite(a) {
  verifierBiblioSite();
  const S = a.site = a.site || { photos: [], terrain: { horizons: [] }, ajust: {}, ajustOff: [] }; S.terrain = S.terrain || { horizons: [] }; S.ajust = S.ajust || {}; S.ajustOff = S.ajustOff || [];
  const G = S.geo || {}; const L = lectureSeule(); const sy = synthese(a); const IAj = S.analyse?.json;
  const couverts = Object.fromEntries(CATS_PHOTO.map(([k]) => [k, S.photos.filter(p => p.cat === k).length]));
  const taille = Math.round(sum(S.photos, p => p.data.length) * 0.75 / 1024);
  App.apres(() => brancherSite(a));
  return `<div class="grid" style="grid-template-columns:minmax(0,1fr) 320px;gap:16px;align-items:start"><div style="display:flex;flex-direction:column;gap:16px;min-width:0">
<div class="card"><div class="split mb"><h2 style="margin:0">1. Photos du site</h2><span class="right small mut">${S.photos.length} photo(s) · ${taille} Ko</span>${L ? '' : '<button class="btn" id="stCheck">Fiche de prise de vue</button><button class="btn pri" id="stAdd">+ Ajouter des photos</button>'}</div>
${S.photos.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px">${S.photos.map(p => `<div style="border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--panel2)"><img src="${p.data}" alt="${esc(p.note || p.nom)}" style="width:100%;height:120px;object-fit:cover;display:block;cursor:zoom-in" data-zoom="${p.id}"><div style="padding:6px 8px;display:flex;flex-direction:column;gap:4px"><select data-pcat="${p.id}" ${L ? 'disabled' : ''} style="padding:4px 6px;font-size:12px">${CATS_PHOTO.map(([k, l]) => `<option value="${k}" ${p.cat === k ? 'selected' : ''}>${l}</option>`).join('')}</select><input data-pnote="${p.id}" value="${esc(p.note || '')}" placeholder="Note…" style="padding:4px 6px;font-size:12px" ${L ? 'disabled' : ''}><div class="small mut">${p.lat != null ? '📍 GPS' : 'sans GPS'}${p.dir != null ? ' · vers le ' + dirTexte(p.dir) : ''}${p.date ? ' · ' + esc(p.date.slice(0, 10)) : ''}${L ? '' : ` <span class="dv-ico" data-pdel="${p.id}" title="Retirer">×</span>`}</div></div></div>`).join('')}</div>` : '<div class="drop">Aucune photo. Ajoutez les photos prises avant travaux (JPEG, GPS activé si possible).</div>'}
<div class="chips mt">${PRISE_DE_VUE.map(([k, n, d]) => `<span class="chip ${couverts[k] >= n ? 'on' : ''}" title="${esc(d)}">${couverts[k] >= n ? '✓ ' : ''}${esc(CATS_PHOTO.find(c => c[0] === k)[1])} ${couverts[k]}/${n}</span>`).join('')}</div></div>

<div class="card"><div class="split mb"><h2 style="margin:0">2. Données publiques du site</h2><span class="right"></span>${L ? '' : `<button class="btn pri" id="stGeo" ${Platform.bureau ? '' : 'disabled title="Dans l\'application de bureau"'}>${G.date ? 'Mettre à jour' : 'Chercher les données'}</button>`}</div>
<div class="form mb" id="fLoc">${champ({ k: 'adresse', l: 'Adresse du terrain', w: 6 }, S.adresse || [a.adresse, a.ville].filter(Boolean).join(', '))}${champ({ k: 'lat', l: 'Latitude', t: 'number', w: 3 }, S.lat ?? '')}${champ({ k: 'lon', l: 'Longitude', t: 'number', w: 3 }, S.lon ?? '')}</div>
${!Platform.bureau ? '<p class="small mut">Les données IGN, Géorisques, BRGM et cadastre se chargent dans l\'application de bureau (Internet). La page Claude affiche celles déjà enregistrées.</p>' : ''}
<div id="stLog" class="small"></div>
${G.date ? `<div class="grid g3 mt"><div class="mini"><div class="l">Altitude (IGN)</div><div class="v">${G.alt != null ? fmtN(G.alt) + ' m NGF' : '—'}</div></div><div class="mini"><div class="l">Pente moyenne</div><div class="v">${G.pente != null ? fmtP(G.pente) + (G.pente > 1 ? ' vers le ' + dirTexte(G.azimutPente) : '') : '—'}</div></div><div class="mini"><div class="l">Dénivelé sur 60 m</div><div class="v">${G.denivele != null ? fmtN(G.denivele) + ' m' : '—'}</div></div></div>
${profilSVG(G.profil)}
<dl class="dl mt"><dt>Commune</dt><dd>${esc(G.commune || '—')}${G.cadastre ? ` · parcelle ${esc(G.cadastre.section)} ${esc(G.cadastre.numero)} (${fmtN(G.cadastre.contenance)} m²)` : ''}</dd><dt>Géologie (BRGM)</dt><dd class="small">${esc(G.geologie || '—')}</dd><dt>Argiles (retrait-gonflement)</dt><dd>${esc(G.argiles || '—')}</dd><dt>Zone sismique</dt><dd>${esc(G.sismique || '—')}</dd><dt>Risques recensés</dt><dd>${(G.risques || []).map(r => pill(r, /inond|nappe|mouvement|cavit/i.test(r) ? 'warn' : '')).join(' ') || '—'}</dd><dt>Radon</dt><dd>${esc(G.radon || '—')}</dd>
<dt>Soleil</dt><dd>${G.soleil ? `à midi ${fmtN(G.soleil.hiver.midi)}° en hiver (${fmtN(G.soleil.hiver.jour)} h de jour), ${fmtN(G.soleil.ete.midi)}° en été (${fmtN(G.soleil.ete.jour)} h)` : '—'}</dd><dt>Mise à jour</dt><dd>${fmtD(G.date)} · <a href="https://www.geoportail.gouv.fr/carte?c=${S.lon},${S.lat}&z=17&permalink=yes" target="_blank" rel="noopener">voir sur Géoportail</a></dd></dl>` : ''}</div>

<div class="card"><h2>3. Mesures de terrain</h2><p class="small mut">Une photo ne montre que la surface : la fosse de sondage et le test de perméabilité donnent le sol réel. Pour un assainissement non collectif, le test est indispensable.</p>
<h3 class="mt">Fosse de sondage</h3><table class="t"><thead><tr><th>De (m)</th><th>À (m)</th><th>Nature</th><th>Observation</th><th></th></tr></thead><tbody>${S.terrain.horizons.map((h, i) => `<tr><td><input class="num" data-hz="${i}" data-hk="de" value="${fmtN(h.de)}" style="width:80px"></td><td><input class="num" data-hz="${i}" data-hk="a" value="${fmtN(h.a)}" style="width:80px"></td><td><select data-hz="${i}" data-hk="nature">${['', ...NATURES_SOL].map(n => `<option ${n === h.nature ? 'selected' : ''}>${n}</option>`).join('')}</select></td><td><input data-hz="${i}" data-hk="obs" value="${esc(h.obs || '')}" placeholder="couleur, humidité, cailloux…"></td><td><span class="dv-ico" data-hzdel="${i}">×</span></td></tr>`).join('')}</tbody></table>${L ? '' : '<button class="btn sm mt" id="hzAdd">+ Couche</button>'}
<div class="form mt" id="fTer">${champ({ k: 'eau', l: 'Venue d\'eau à (m)', t: 'number', w: 3, hint: 'vide si aucune' }, S.terrain.eau ?? '')}${champ({ k: 'profFosse', l: 'Profondeur de la fosse (m)', t: 'number', w: 3 }, S.terrain.profFosse ?? '')}${champ({ k: 'permeabilite', l: 'Perméabilité K (mm/h)', t: 'number', w: 3, hint: 'test Porchet à niveau constant' }, S.terrain.permeabilite ?? '')}${champ({ k: 'methodePerm', l: 'Méthode / remarques', w: 3 }, S.terrain.methodePerm || '')}</div></div>

<div class="card"><div class="split mb"><h2 style="margin:0">4. Analyse des photos par l'IA</h2><span class="badge-ia">Estimation ${IA.moteur()}</span><span class="right"></span>${L ? '' : `<button class="btn pri" id="stIA" ${S.photos.length ? '' : 'disabled'}>${S.analyse ? 'Relancer l\'analyse' : 'Analyser les photos'}</button>`}</div>
${IAj ? `<p>${esc(IAj.resume || '')}</p><dl class="dl"><dt>Relief</dt><dd>${esc(IAj.relief?.description || '')}${IAj.relief?.pente_estimee_pct != null ? ' — pente estimée ' + fmtP(num(IAj.relief.pente_estimee_pct)) : ''}</dd><dt>Sol en surface</dt><dd>${esc(IAj.sol_surface || '—')}</dd><dt>Végétation</dt><dd>${esc((IAj.vegetation || []).join(' ; ') || '—')}</dd><dt>Arbres à abattre</dt><dd>${esc(String(IAj.arbres_a_abattre ?? '—'))}</dd><dt>Eau</dt><dd>${esc((IAj.eau || []).join(' ; ') || '—')}</dd><dt>Accès</dt><dd>${esc(IAj.acces?.description || '—')}${IAj.acces?.classe ? ' ' + pill(IAj.acces.classe) : ''}</dd><dt>Réseaux visibles</dt><dd>${esc((IAj.reseaux || []).join(' ; ') || '—')}</dd><dt>Contraintes</dt><dd>${esc((IAj.contraintes || []).join(' ; ') || '—')}</dd><dt>Recommandations</dt><dd>${esc((IAj.recommandations || []).join(' ; ') || '—')}</dd></dl><p class="small mut">Analyse du ${fmtD(S.analyse.date)} sur ${S.analyse.nb} photo(s). Une IA ne mesure pas : ces éléments sont des indications à vérifier sur place.</p>` : '<p class="mut small">L\'IA décrit le relief apparent, la végétation, l\'eau, l\'aspect du sol, l\'accès des engins, les réseaux visibles et les contraintes, à partir de 8 photos au plus.</p>'}<div id="stIAetat" class="small"></div></div>
</div>

<div style="display:flex;flex-direction:column;gap:16px">
<div class="card"><h2>5. Synthèse et ajustements</h2><p class="small mut">Appliqués au devis créé depuis l'étude. Décochez ceux à ignorer.</p>
${sy.lignes.map(l => `<div class="setrow"><div class="tx"><b>${esc(l.l)} : ${esc(l.v)}</b><span>${esc(l.effet)}</span></div>${l.actif ? `<button class="switch ${S.ajustOff.includes(l.k) ? '' : 'on'}" role="switch" aria-label="${esc(l.l)}" data-aj="${l.k}" ${L ? 'disabled' : ''}></button>` : ''}</div>`).join('')}
<div class="form mt" id="fAj">${champ({ k: 'penteManuelle', l: 'Pente mesurée sur place (%)', t: 'number', w: 6, hint: 'prime sur l\'IGN' }, S.ajust.penteManuelle ?? '')}${champ({ k: 'acces', l: 'Accès', t: 'select', vide: false, opts: [['large', 'Large (pelle 8 t)'], ['moyen', 'Moyen (pelle 5 t)'], ['etroit', 'Étroit (mini-pelle)']], w: 6 }, S.ajust.acces || IAj?.acces?.classe || 'large')}</div></div>
<div class="actions"><button class="btn" onclick="imprimer(Docs.etudeSite(byId('affaires','${a.id}')),'Etude-site-${esc(a.numero)}.pdf')">Fiche d'étude PDF</button></div>
</div></div>

<div class="card mt"><div class="split mb"><h2 style="margin:0">6. Avant-projet</h2><span class="right"></span>${L ? '' : `<button class="btn" id="stMontage" ${Platform.bureau && S.photos.length && S.projet ? '' : 'disabled'} title="${Platform.bureau ? 'Choisir une photo et dessiner l\'ouvrage dessus' : 'Dans l\'application de bureau'}">Photomontage</button><button class="btn pri" id="stDevis" ${S.projet ? '' : 'disabled'}>Créer le devis depuis l'étude</button>`}</div>
<div class="grid" style="grid-template-columns:320px minmax(0,1fr);gap:16px;align-items:start"><div>
<div class="fld"><label>Type d'ouvrage</label><select id="stType" ${L ? 'disabled' : ''}><option value="">—</option>${Object.entries(GUIDES).map(([k, g]) => `<option value="${k}" ${S.projet?.k === k ? 'selected' : ''}>${esc(g.nom)}</option>`).join('')}</select></div>
${S.projet ? `<div class="form mt">${GUIDES[S.projet.k].p.map(([k, l]) => `<div class="fld w6"><label>${esc(l)}</label><input class="num" data-sv="${k}" value="${fmtN(S.projet.v[k])}" ${L ? 'disabled' : ''}></div>`).join('')}</div><div class="mt">${GUIDES[S.projet.k].o.map(([k, l]) => `<div class="setrow"><div class="tx"><b>${esc(l)}</b></div><button class="switch ${S.projet.o[k] ? 'on' : ''}" role="switch" aria-label="${esc(l)}" data-so="${k}" ${L ? 'disabled' : ''}></button></div>`).join('')}</div>` : ''}
</div><div>${planSite(a)}${S.montage ? `<div class="mt"><div class="split mb"><b>Photomontage</b><span class="badge-ia">Image d'intention générée par IA</span><span class="small mut right">${fmtD(S.montage.date)}</span></div><img src="${S.montage.data}" alt="Photomontage de l'avant-projet" style="width:100%;border-radius:10px;border:1px solid var(--line)"></div>` : ''}</div></div></div>`;
}
function brancherSite(a) {
  const S = a.site; const save = (r = true) => { DB.upd('affaires', a, 'étude de site'); if (r) { const y = $('#view').scrollTop; App.render(); $('#view').scrollTop = y; } };
  const add = $('#stAdd'); if (add) add.onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/jpeg,image/png,image/webp'; i.multiple = true; i.onchange = async () => { let n = 0, sansGps = 0; for (const f of i.files) { if (S.photos.length >= 24) { toast('24 photos au maximum par étude', 'bad'); break; } try { const ex = /jpe?g/i.test(f.type) ? lireExif(await f.arrayBuffer()) : {}; const data = await reduirePhoto(f); S.photos.push({ id: uid(), nom: f.name, data, cat: S.photos.length < 4 ? 'ensemble' : 'autre', note: '', ...ex }); n++; if (ex.lat == null) sansGps++; } catch (e) { toast(f.name + ' : format non lu (convertissez les photos HEIC en JPEG)', 'bad'); } } if (n) { save(); toast(n + ' photo(s) ajoutée(s)' + (sansGps ? ', ' + sansGps + ' sans position GPS' : ''), 'ok'); } }; i.click(); };
  const ck = $('#stCheck'); if (ck) ck.onclick = () => modal({ titre: 'Fiche de prise de vue', taille: 'wide', corps: `<ol>${PRISE_DE_VUE.map(([k, n, d]) => `<li style="margin-bottom:8px"><b>${esc(CATS_PHOTO.find(c => c[0] === k)[1])}</b> (${n}) — ${esc(d)}</li>`).join('')}</ol><div class="note">Avant de partir : localisation (GPS) activée pour l'appareil photo, format JPEG (« Le plus compatible » sur iPhone), un jalon de 2 m ou un mètre déplié sur au moins deux photos pour donner l'échelle, et une photo de la fosse avec le mètre vertical.</div>`, boutons: [{ t: 'Fermer' }, { t: 'Imprimer', cls: 'pri', f: () => { imprimer(Docs.coquille('Fiche de prise de vue', Docs.entete('PRISE DE VUE', a.numero, [['Affaire', a.nom], ['Date', fmtD(today())]]) + `<table class="l"><thead><tr><th>☐</th><th>Photo</th><th>Nombre</th><th>Consigne</th></tr></thead><tbody>${PRISE_DE_VUE.map(([k, n, d]) => `<tr><td>☐</td><td>${esc(CATS_PHOTO.find(c => c[0] === k)[1])}</td><td class="c">${n}</td><td>${esc(d)}</td></tr>`).join('')}</tbody></table><div class="note">GPS activé · JPEG · jalon ou mètre visible sur 2 photos · fosse : profondeur, couches, venue d'eau · test de perméabilité (Porchet) si assainissement.</div>`), 'Prise-de-vue.pdf'); return false; } }] });
  $$('[data-pcat]').forEach(s => s.onchange = () => { S.photos.find(p => p.id === s.dataset.pcat).cat = s.value; save(); });
  $$('[data-pnote]').forEach(s => s.onchange = () => { S.photos.find(p => p.id === s.dataset.pnote).note = s.value; save(false); });
  $$('[data-pdel]').forEach(x => x.onclick = async () => { if (!(await confirmer('Retirer cette photo de l\'étude ?'))) return; S.photos = S.photos.filter(p => p.id !== x.dataset.pdel); save(); });
  $$('[data-zoom]').forEach(im => im.onclick = () => { const p = S.photos.find(x => x.id === im.dataset.zoom); modal({ titre: p.note || p.nom, taille: 'xwide', corps: `<img src="${p.data}" style="width:100%;border-radius:8px">` }); });
  const fl = $('#fLoc'); if (fl) fl.addEventListener('change', () => { const r = lireForm(fl, [{ k: 'adresse' }, { k: 'lat', t: 'number' }, { k: 'lon', t: 'number' }]); const change = r.adresse !== S.adresse; S.adresse = r.adresse; S.lat = r.lat === '' ? null : r.lat; S.lon = r.lon === '' ? null : r.lon; if (change && !fl.querySelector('[name=lat]').value) { S.lat = null; S.lon = null; } save(false); });
  const geo = $('#stGeo'); if (geo) geo.onclick = async () => { geo.disabled = true; geo.textContent = 'Recherche en cours…'; const lg = $('#stLog'); lg.innerHTML = ''; const journal = x => { lg.insertAdjacentHTML('beforeend', `<div>${x.ok ? '<span class="ok-t">✓</span>' : '<span class="warn-t">✗</span>'} ${esc(x.t)} <span class="mut">${esc(x.det || '')}</span></div>`); };
    try { await chercherDonneesSite(a, journal); save(false); toast('Données du site enregistrées', 'ok'); setTimeout(() => { const y = $('#view').scrollTop; App.render(); $('#view').scrollTop = y; }, 1200); } catch (e) { journal({ t: e.message, ok: false }); } finally { geo.disabled = false; geo.textContent = 'Mettre à jour'; } };
  $$('[data-hz]').forEach(i => i.onchange = () => { const h = S.terrain.horizons[+i.dataset.hz]; h[i.dataset.hk] = ['de', 'a'].includes(i.dataset.hk) ? num(i.value) : i.value; save(i.tagName === 'SELECT'); });
  $$('[data-hzdel]').forEach(x => x.onclick = () => { S.terrain.horizons.splice(+x.dataset.hzdel, 1); save(); });
  const hz = $('#hzAdd'); if (hz) hz.onclick = () => { const der = S.terrain.horizons.at(-1); S.terrain.horizons.push({ de: der ? der.a : 0, a: der ? r2(num(der.a) + 0.3) : 0.3, nature: '', obs: '' }); save(); };
  const ft = $('#fTer'); if (ft) ft.addEventListener('change', () => { const F = [{ k: 'eau', t: 'number' }, { k: 'profFosse', t: 'number' }, { k: 'permeabilite', t: 'number' }, { k: 'methodePerm' }]; lireForm(ft, F, S.terrain); save(); });
  const fa = $('#fAj'); if (fa) fa.addEventListener('change', () => { lireForm(fa, [{ k: 'penteManuelle', t: 'number' }, { k: 'acces' }], S.ajust); save(); });
  $$('[data-aj]').forEach(b => b.onclick = () => { const k = b.dataset.aj; S.ajustOff = S.ajustOff.includes(k) ? S.ajustOff.filter(x => x !== k) : [...S.ajustOff, k]; save(); });
  const ia = $('#stIA'); if (ia) ia.onclick = async () => {
    const et = $('#stIAetat'); ia.disabled = true; et.textContent = 'Analyse des photos en cours…';
    try {
      const choix = [...S.photos.filter(p => p.cat !== 'autre'), ...S.photos.filter(p => p.cat === 'autre')].slice(0, 8);
      const fichiers = choix.map(p => ({ mime: 'image/jpeg', b64: p.data.split(',')[1] }));
      const legende = choix.map((p, i) => `Photo ${i + 1} : ${CATS_PHOTO.find(c => c[0] === p.cat)?.[1]}${p.note ? ' — ' + p.note : ''}${p.dir != null ? ' — prise vers le ' + dirTexte(p.dir) : ''}`).join('\n');
      const G = S.geo || {};
      const rep = await IA.demander(`Tu es conducteur de travaux expert en terrassement, phyto-épuration, bassins et génie végétal. Analyse ces photos d'un terrain AVANT travaux pour préparer un avant-projet « ${S.projet ? GUIDES[S.projet.k].nom : a.type} ».
${legende}
${G.pente != null ? `Données IGN : pente moyenne ${G.pente} % vers le ${dirTexte(G.azimutPente)}, dénivelé ${G.denivele} m sur 60 m.` : ''}${G.geologie ? ' Géologie : ' + G.geologie.slice(0, 200) : ''}
Sois factuel, dis quand tu ne peux pas juger depuis une photo. Réponds uniquement en JSON :
{"resume":"3 phrases","relief":{"description":"","pente_estimee_pct":nombre ou null},"sol_surface":"","vegetation":[""],"arbres_a_abattre":nombre,"eau":[""],"acces":{"description":"","classe":"large|moyen|etroit"},"reseaux":[""],"contraintes":[""],"exposition":"","recommandations":[""]}`, { fichiers, json: true });
      S.analyse = { date: today(), nb: choix.length, json: IA.extraireJSON(rep) }; save(); toast('Analyse terminée : à vérifier sur place', 'ok');
    } catch (e) { et.textContent = e.message; ia.disabled = false; }
  };
  const ty = $('#stType'); if (ty) ty.onchange = () => { const k = ty.value; if (!k) { S.projet = null; return save(); } const G = GUIDES[k]; S.projet = { k, v: Object.fromEntries(G.p.map(x => [x[0], x[2]])), o: Object.fromEntries(G.o.map(x => [x[0], x[2]])) }; save(); };
  $$('[data-sv]').forEach(i => i.onchange = () => { S.projet.v[i.dataset.sv] = num(i.value); save(); });
  $$('[data-so]').forEach(b => b.onclick = () => { S.projet.o[b.dataset.so] = !S.projet.o[b.dataset.so]; save(); });
  const mt = $('#stMontage'); if (mt) mt.onclick = () => {
    const ph = S.photos.filter(p => p.cat === 'ensemble').concat(S.photos.filter(p => p.cat !== 'ensemble'));
    modal({ titre: 'Photomontage de l\'avant-projet', taille: 'xwide', corps: `<p>Choisissez la photo sur laquelle dessiner l'ouvrage. L'image produite est une <b>intention</b> pour le client, pas un plan.</p><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">${ph.map(p => `<img src="${p.data}" data-mph="${p.id}" style="width:100%;height:110px;object-fit:cover;border-radius:8px;cursor:pointer;border:3px solid transparent">`).join('')}</div><div class="fld w12 mt"><label>Précisions pour l'image (facultatif)</label><input id="mpPlus" placeholder="ex. bordure en bois, roseaux en fleur, vue en été"></div><div id="mpEtat" class="small mt"></div>`,
      onOpen: (el, close) => { el.querySelectorAll('[data-mph]').forEach(im => im.onclick = async () => {
        el.querySelectorAll('[data-mph]').forEach(x => x.style.borderColor = 'transparent'); im.style.borderColor = 'var(--acc)'; const et = el.querySelector('#mpEtat'); et.textContent = 'Génération de l\'image (30 s à 1 min)…';
        const p = S.photos.find(x => x.id === im.dataset.mph); const P = S.projet; const G0 = GUIDES[P.k]; const dims = G0.p.map(([k, l]) => l + ' : ' + P.v[k]).join(', ');
        try { const img = await IA.image(`Photomontage réaliste d'avant-projet. Sur cette photo du terrain, ajoute l'ouvrage suivant tel qu'il sera une fois terminé et végétalisé : ${G0.nom} (${G0.desc}). Dimensions : ${dims}. ${P.k === 'phyto' || P.k === 'anc' ? 'Casiers rectangulaires plantés de roseaux (Phragmites) denses, bordures propres, regards discrets.' : ''}${P.k === 'bassin' ? 'Eau claire, berges plantées d\'hélophytes, bâche invisible, galets en bordure.' : ''}${P.k === 'berge' ? 'Talus protégé par tressages et fascines de saules en reprise, enrochement de pied si présent.' : ''}${P.k === 'ponton' ? 'Platelage en mélèze sur pieux, garde-corps simple.' : ''}${P.k === 'gabion' ? 'Mur en gabions remplis de pierre calcaire.' : ''} Respecte strictement la perspective, le relief, la lumière et l'échelle de la photo ; ne modifie pas le reste du paysage. ${el.querySelector('#mpPlus').value}`, { mime: 'image/jpeg', b64: p.data.split(',')[1] });
          S.montage = { data: `data:${img.mime};base64,${img.b64}`, photoId: p.id, date: today() }; DB.upd('affaires', a, 'photomontage'); close(); App.render(); toast('Photomontage créé', 'ok'); } catch (e) { et.textContent = e.message; } }); } });
  };
  const dv = $('#stDevis'); if (dv) dv.onclick = () => {
    const P = S.projet; const res = calculGuide(P.k, P.v, P.o); const d = nouveauDevis(a.id);
    d.lots = res.lots.map(l => ({ id: uid(), titre: l.titre, lignes: l.lignes.map(([c, qq]) => { const o = DB.d.ouvrages.find(x => x.code === c); return o ? ligneDepuisOuvrage(o, qq) : null; }).filter(Boolean) })).filter(l => l.lignes.length);
    const surface = P.k === 'phyto' ? P.v.eh * (P.v.r1 + P.v.r2) : P.k === 'anc' ? P.v.eh * P.v.r1 : P.k === 'bassin' ? P.v.L * P.v.l : P.k === 'ponton' ? P.v.S : P.k === 'gabion' ? P.v.L * P.v.e : P.v.L * P.v.H;
    const notes = appliquerAjustements(d, a, { surface, profondeur: P.v.p1 || P.v.P || P.v.H || 1 });
    d.guide = { type: GUIDES[P.k].nom, params: clone(P.v), options: clone(P.o), etudeSite: true };
    d.intro = `${GUIDES[P.k].nom} — ${GUIDES[P.k].p.map(([k, l]) => l.replace(/ \(.+\)/, '') + ' : ' + fmtN(P.v[k])).join(' · ')}${notes.length ? '\nPrise en compte du site : ' + notes.join(' ; ') + '.' : ''}`;
    DB.add('devis', d, 'devis depuis étude de site'); location.hash = '#/devis/' + d.id; toast(`Devis créé avec ${notes.length} ajustement(s) du site`, 'ok');
  };
}

/* ---------- Fiche d'étude de site (PDF) ---------- */
Docs.etudeSite = function (a) {
  const S = a.site || { photos: [] }; const G = S.geo || {}; const IAj = S.analyse?.json; const sy = synthese(a); const T = S.terrain || {};
  const ph = S.photos.slice(0, 8);
  const corps = this.entete('ÉTUDE DE SITE', a.numero, [['Date', fmtD(today())], ['Affaire', a.nom], ['Commune', G.commune || a.ville], ['Parcelle', G.cadastre ? G.cadastre.section + ' ' + G.cadastre.numero : '']]) + this.blocClient(byId('clients', a.clientId), 'Étude de site avant travaux — ' + a.nom, S.lat != null ? `<div style="margin-top:3mm"><b>Coordonnées</b>${fmtN(S.lat)} N, ${fmtN(S.lon)} E${G.alt != null ? ' · ' + fmtN(G.alt) + ' m NGF' : ''}</div>` : '')
    + `<div class="note" style="margin:0 0 5mm"><b>Synthèse.</b> ${sy.lignes.filter(l => l.actif && !(S.ajustOff || []).includes(l.k)).map(l => esc(l.l + ' ' + l.v + ' : ' + l.effet)).join(' · ') || 'Aucune contrainte particulière relevée.'}</div>`
    + `<h4 style="margin:0 0 2mm;font-size:9pt;text-transform:uppercase;color:#555">Relief et orientation</h4><table class="l"><tbody><tr><td>Altitude du terrain (IGN RGE ALTI)</td><td class="r">${G.alt != null ? fmtN(G.alt) + ' m NGF' : '—'}</td></tr><tr><td>Pente moyenne sur 60 m</td><td class="r">${G.pente != null ? fmtP(G.pente) + ' vers le ' + dirTexte(G.azimutPente) : '—'}</td></tr><tr><td>Dénivelé sur 60 m</td><td class="r">${G.denivele != null ? fmtN(G.denivele) + ' m' : '—'}</td></tr><tr><td>Pente mesurée sur place</td><td class="r">${S.ajust?.penteManuelle ? fmtP(S.ajust.penteManuelle) : '—'}</td></tr><tr><td>Soleil à midi (hiver / été)</td><td class="r">${G.soleil ? fmtN(G.soleil.hiver.midi) + '° / ' + fmtN(G.soleil.ete.midi) + '°' : '—'}</td></tr></tbody></table>${profilSVG(G.profil, 640, 150)}
<h4 style="margin:5mm 0 2mm;font-size:9pt;text-transform:uppercase;color:#555">Sol et sous-sol</h4><table class="l"><tbody><tr><td style="width:45mm">Géologie (BRGM)</td><td>${esc(G.geologie || '—')}</td></tr><tr><td>Argiles</td><td>${esc(G.argiles || '—')}</td></tr>${(T.horizons || []).map(h => `<tr><td>Fosse ${fmtN(h.de)} à ${fmtN(h.a)} m</td><td>${esc(h.nature || '')}${h.obs ? ' — ' + esc(h.obs) : ''}</td></tr>`).join('')}<tr><td>Venue d'eau</td><td>${T.eau !== '' && T.eau != null ? 'à ' + fmtN(T.eau) + ' m' : 'non observée'}</td></tr><tr><td>Perméabilité</td><td>${T.permeabilite ? fmtN(T.permeabilite) + ' mm/h' + (T.methodePerm ? ' (' + esc(T.methodePerm) + ')' : '') : 'non mesurée'}</td></tr></tbody></table>
<h4 style="margin:5mm 0 2mm;font-size:9pt;text-transform:uppercase;color:#555">Risques</h4><p>${esc((G.risques || []).join(', ') || 'Aucun risque recensé dans le rayon de 1 km')}. Zone sismique : ${esc(G.sismique || '—')}. Radon : ${esc(G.radon || '—')}.</p>
${IAj ? `<h4 style="margin:5mm 0 2mm;font-size:9pt;text-transform:uppercase;color:#555">Observations sur photos (estimation par IA, à vérifier)</h4><p>${esc(IAj.resume || '')}</p><p class="k">Accès : ${esc(IAj.acces?.description || '—')} · Végétation : ${esc((IAj.vegetation || []).join(', '))} · Eau : ${esc((IAj.eau || []).join(', ') || '—')} · Contraintes : ${esc((IAj.contraintes || []).join(', ') || '—')}</p>` : ''}
${S.projet ? `<h4 style="page-break-before:auto;margin:5mm 0 3mm;font-size:9pt;text-transform:uppercase;color:#555">Avant-projet</h4>${planSite(a, 680, 440)}` : ''}
${S.montage ? `<h4 style="margin:5mm 0 2mm;font-size:9pt;text-transform:uppercase;color:#555">Photomontage (image d'intention générée par IA)</h4><img src="${S.montage.data}" style="width:100%;max-height:110mm;object-fit:contain;border-radius:1.5mm">` : ''}
${ph.length ? `<div style="page-break-before:always"></div><h4 style="margin:0 0 3mm;font-size:9pt;text-transform:uppercase;color:#555">Photos du site</h4><div style="display:grid;grid-template-columns:1fr 1fr;gap:4mm">${ph.map(p => `<figure style="margin:0"><img src="${p.data}" style="width:100%;height:58mm;object-fit:cover;border-radius:1.5mm"><figcaption class="k" style="font-size:7.5pt;margin-top:1mm">${esc(CATS_PHOTO.find(c => c[0] === p.cat)?.[1] || '')}${p.note ? ' — ' + esc(p.note) : ''}${p.dir != null ? ' — vers le ' + dirTexte(p.dir) : ''}</figcaption></figure>`).join('')}</div>` : ''}
<div class="cond"><h4>Limites de l'étude</h4><p>Avant-projet établi à partir de photos, de données publiques (IGN, BRGM, Géorisques, cadastre) et des mesures saisies. Les altitudes publiques ont une précision d'environ un mètre ; les observations par IA sont des estimations. Un relevé topographique et, si nécessaire, une étude de sol confirment les hypothèses avant exécution.</p></div>`;
  return this.coquille('Étude de site ' + a.numero, corps);
};
