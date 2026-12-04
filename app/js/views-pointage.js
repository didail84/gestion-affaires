/* Roseau Gestion — Pointage relié : lecture et classement des fiches de Pointage Chantier Phyto */

/* ---------- Lecture des fichiers (xlsx sans bibliothèque, json) ---------- */
const LecteurXlsx = {
  async inflate(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer());
  },
  // Lit le répertoire central d'un fichier zip et renvoie { nom: () => Promise<Uint8Array> }
  zip(buf) {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf); const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    let e = -1; for (let i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('Fichier Excel illisible (archive incomplète)');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const td = new TextDecoder(); const out = {};
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const meth = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), ln = dv.getUint16(p + 28, true), lx = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const nom = td.decode(u.subarray(p + 46, p + 46 + ln));
      out[nom] = async () => { const l1 = dv.getUint16(off + 26, true), l2 = dv.getUint16(off + 28, true); const data = u.subarray(off + 30 + l1 + l2, off + 30 + l1 + l2 + csize); return meth === 0 ? data : meth === 8 ? await this.inflate(data) : (() => { throw new Error('Compression non gérée'); })(); };
      p += 46 + ln + lx + lc;
    }
    return out;
  },
  async texte(z, nom) { const f = z[nom] || z[Object.keys(z).find(k => k.toLowerCase() === nom.toLowerCase())]; return f ? new TextDecoder().decode(await f()) : null; },
  xml(t) { return new DOMParser().parseFromString(t, 'application/xml'); },
  // Renvoie les lignes (tableau de tableaux de textes) d'une feuille désignée par son nom
  async feuille(buf, nomFeuille) {
    const z = this.zip(buf);
    const wb = this.xml(await this.texte(z, 'xl/workbook.xml') || '');
    const sh = [...wb.getElementsByTagNameNS('*', 'sheet')].map(s => ({ nom: s.getAttribute('name'), rid: s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') }));
    const cible = sh.find(s => s.nom === nomFeuille); if (!cible) return { feuilles: sh.map(s => s.nom), lignes: null };
    const rels = this.xml(await this.texte(z, 'xl/_rels/workbook.xml.rels') || '');
    let tgt = [...rels.getElementsByTagNameNS('*', 'Relationship')].find(r => r.getAttribute('Id') === cible.rid)?.getAttribute('Target') || '';
    tgt = tgt.replace(/^\//, ''); if (!tgt.startsWith('xl/')) tgt = 'xl/' + tgt;
    const sstT = await this.texte(z, 'xl/sharedStrings.xml'); const sst = sstT ? [...this.xml(sstT).getElementsByTagNameNS('*', 'si')].map(si => [...si.getElementsByTagNameNS('*', 't')].map(t => t.textContent).join('')) : [];
    const doc = this.xml(await this.texte(z, tgt) || '');
    const lignes = [...doc.getElementsByTagNameNS('*', 'row')].map(r => [...r.getElementsByTagNameNS('*', 'c')].map(c => {
      const t = c.getAttribute('t'); if (t === 'inlineStr') return [...c.getElementsByTagNameNS('*', 't')].map(x => x.textContent).join('');
      const v = c.getElementsByTagNameNS('*', 'v')[0]?.textContent ?? ''; return t === 's' ? (sst[+v] ?? '') : v;
    }));
    return { feuilles: sh.map(s => s.nom), lignes };
  }
};

/* ---------- Module Pointage ---------- */
const Pointage = {
  journal: [], dernierScan: null, enCours: false,
  R() {
    const R = DB.d.reglages;
    R.pointage = Object.assign({ surveiller: true, telechargements: true, dossiers: [], ranger: true, frequence: 2, classerFrais: true, classerKm: true, classerLocations: true, classerJournal: true, classerAbsences: true, garderPhotos: true, seuilJour: 10, seuilSemaine: 43, franchise: 75, trajetCout: 'supp', panier: 0, grandDep: 0, tvaFrais: 20 }, R.pointage || {});
    R.pointage.corresp = Object.assign({ chantiers: {}, personnes: {}, materiel: {} }, R.pointage.corresp || {});
    R.pointage.vus = R.pointage.vus || {};
    return R.pointage;
  },
  /* lecture d'un fichier reçu : renvoie la liste des journées */
  async lire(nom, contenu) {
    let payload;
    if (/\.json$/i.test(nom)) payload = JSON.parse(typeof contenu === 'string' ? contenu : new TextDecoder().decode(contenu));
    else if (/\.xlsx$/i.test(nom)) {
      const { feuilles, lignes } = await LecteurXlsx.feuille(contenu, '_donnees');
      if (!lignes) throw new Error(feuilles.some(f => /r[ée]ponses|formulaire/i.test(f)) ? 'Réponses de l\'ancien formulaire Google : importez-les d\'abord dans Pointage Chantier' : 'Ce fichier Excel ne vient pas de Pointage Chantier (pas de feuille de données)');
      payload = JSON.parse(lignes.slice(1).map(r => r[0] || '').join(''));
    } else throw new Error('Format non reconnu (il faut un .xlsx ou un .json de Pointage Chantier)');
    if (!payload || !Array.isArray(payload.docs)) throw new Error('Aucune journée dans ce fichier');
    return payload.docs.filter(d => d && d.date && Array.isArray(d.blocs));
  },
  cle(d) {
    if (d.id) return String(d.id);
    const s = d.date + '|' + (d.declarant || '') + '|' + d.blocs.map(b => b.nom).join(','); let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return 'h' + h.toString(36);
  },
  /* calculs identiques à Pointage Chantier */
  hm(v) { const m = /^(\d{1,2}):(\d{2})/.exec(v || ''); return m ? +m[1] * 60 + +m[2] : null; },
  tCalc(t) {
    const v = k => this.hm(t && t[k]); const seg = (a, b) => { const x = v(a), y = v(b); return x != null && y != null && y > x ? y - x : 0; };
    const sansPause = v('pd') == null || v('pf') == null; const avantPause = !sansPause && v('dc') != null && v('dc') <= v('pf');
    const calc = sansPause ? seg('ac', 'dc') : avantPause ? Math.max(0, Math.min(v('dc'), v('pd')) - (v('ac') ?? v('dc'))) : seg('ac', 'pd') + seg('pf', 'dc');
    const conf = t && t.conf !== '' && t.conf != null && Number(t.conf) > 0 ? Math.round(Number(t.conf) * 60) : null;
    const work = seg('al', 'dl') + (conf != null ? conf : calc) + Math.round((Number(t && t.charg) || 0) * 60) + seg('al2', 'dl2');
    const aller = seg('dl', 'ac'), retour = seg('dc', 'al2'), fr = num(this.R().franchise);
    return { work, trajet: aller + retour, supp: Math.max(0, aller - fr) + Math.max(0, retour - fr) };
  },
  minutes(q) {
    if (q.travail != null) return { work: num(q.travail), trajet: num(q.trajet), supp: num(q.trajetSupp) };
    if (q.t) return this.tCalc(q.t);
    const t = { ac: q.debut || '', dc: q.fin || '' }; if (num(q.pause)) { t.pd = '12:00'; const m = 720 + num(q.pause); t.pf = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
    const r = this.tCalc(t); r.trajet = num(q.trajet); r.supp = 0; return r;
  },
  /* rapprochements */
  tokens(s) { return new Set(norm(s).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(w => w.length > 1)); },
  jacc(a, b) { const A = this.tokens(a), B = this.tokens(b); if (!A.size || !B.size) return 0; let n = 0; A.forEach(x => { if (B.has(x)) n++; }); return n / (A.size + B.size - n); },
  cleChantier(b) { return [b.code, b.nom, b.lieu].map(x => norm(x).trim()).join('|'); },
  trouverAffaire(b) {
    const C = this.R().corresp.chantiers; const k = this.cleChantier(b);
    if (C[k]) return C[k] === '__aucune' ? '__aucune' : byId('affaires', C[k]) ? C[k] : null;
    const A = DB.d.affaires; const code = norm(b.code).replace(/\s/g, '');
    if (code) { const x = A.filter(a => norm(a.numero).replace(/\s/g, '') === code || (code.length >= 4 && norm(a.numero).replace(/\s/g, '').endsWith(code))); if (x.length === 1) return x[0].id; }
    const ex = A.filter(a => norm(a.nom).trim() === norm(b.nom).trim()); if (ex.length === 1) return ex[0].id;
    const sc = A.filter(a => !['Perdu'].includes(a.statut)).map(a => ({ a, s: this.jacc(b.nom + ' ' + (b.lieu || ''), a.nom + ' ' + (a.ville || '')) })).sort((x, y) => y.s - x.s);
    if (sc[0] && sc[0].s >= 0.5 && (!sc[1] || sc[0].s - sc[1].s >= 0.15)) return sc[0].a.id;
    return null;
  },
  trouverSalarie(q) {
    const C = this.R().corresp.personnes; const k = norm(q.nom).trim();
    if (C[k]) return C[k] === '__ignorer' ? '__ignorer' : byId('salaries', C[k]) ? C[k] : null;
    if (q.matricule) { const m = DB.d.salaries.find(s => s.matricule && norm(s.matricule) === norm(q.matricule)); if (m) return m.id; }
    const ex = DB.d.salaries.filter(s => norm(s.nom).trim() === k); if (ex.length === 1) return ex[0].id;
    const T = [...this.tokens(q.nom)].sort().join(' '); const t2 = DB.d.salaries.filter(s => [...this.tokens(s.nom)].sort().join(' ') === T); if (t2.length === 1) return t2[0].id;
    return null;
  },
  trouverMateriel(nom) {
    const C = this.R().corresp.materiel; const k = norm(nom).trim();
    if (C[k]) return C[k] === '__ignorer' ? '__ignorer' : byId('materiel', C[k]) ? C[k] : null;
    const ex = DB.d.materiel.filter(m => norm(m.nom).trim() === k); if (ex.length === 1) return ex[0].id;
    const flat = s => norm(s).replace(/[^a-z0-9]/g, '');
    const im = DB.d.materiel.filter(m => m.immat && flat(m.immat).length >= 5 && flat(nom).includes(flat(m.immat))); if (im.length === 1) return im[0].id;
    const sub = DB.d.materiel.filter(m => { const A = this.tokens(m.nom); return A.size && [...A].every(x => this.tokens(nom).has(x)); }); if (sub.length === 1) return sub[0].id;
    return null;
  },
  /* suppression de tout ce qu'une fiche a créé */
  retirer(pid) {
    DB.d.heures = DB.d.heures.filter(h => h.pointageId !== pid);
    DB.d.frais = DB.d.frais.filter(h => h.pointageId !== pid);
    DB.d.locations = DB.d.locations.filter(h => h.pointageId !== pid);
    DB.d.journalChantier = DB.d.journalChantier.filter(h => h.pointageId !== pid);
    DB.d.salaries.forEach(s => { if (s.absences) s.absences = s.absences.filter(a => a.pointageId !== pid); });
    DB.d.materiel.forEach(m => { if (m.kmReleves) { m.kmReleves = m.kmReleves.filter(r => r.pointageId !== pid); m.km = Math.max(num(m.kmBase), ...m.kmReleves.map(r => num(r.km))); } });
  },
  /* classement d'une journée déjà enregistrée (idempotent) */
  classerRec(rec) {
    const P = this.R(); const d = rec.doc; const pid = rec.id; this.retirer(pid);
    const manques = [], alertes = [], src = 'Pointage — ' + (d.declarant || 'chef d\'équipe');
    const parPers = {}; let heures = 0, lignes = 0; const affaires = [];
    const confirme = rec.confirme || (rec.confirme = {});
    (d.blocs || []).forEach((b, bi) => {
      let aid = this.trouverAffaire(b);
      if (!aid) { manques.push({ t: 'chantier', cle: this.cleChantier(b), label: [b.code, b.nom, b.lieu].filter(Boolean).join(' · ') || 'Chantier sans nom', bi }); }
      if (aid === '__aucune') aid = null;
      const a = aid ? byId('affaires', aid) : null;
      if (a && ['Clôturé', 'Perdu'].includes(a.statut) && !confirme[a.id]) { manques.push({ t: 'cloture', cle: a.id, label: a.numero + ' — ' + a.nom + ' (' + a.statut.toLowerCase() + ')', bi }); return; }
      if (a && confirme[a.id] === false) return;
      if (a) affaires.push(a.id);
      const ih = b.intemp && b.intemp.arret ? num(b.intemp.heures) : 0;
      (b.equipe || []).forEach(q => {
        if (!q.nom) return; const sid = this.trouverSalarie(q);
        if (!sid) { manques.push({ t: 'personne', cle: norm(q.nom).trim(), label: q.nom + (q.matricule ? ' (matricule ' + q.matricule + ')' : ''), bi }); return; }
        if (sid === '__ignorer' || !a) return;
        const s = byId('salaries', sid); if (s.actif === false) alertes.push({ n: 'warn', t: s.nom + ' est inactif dans Roseau Gestion' });
        const m = this.minutes(q); const base = { date: d.date, salarieId: sid, affaireId: a.id, source: src, pointageId: pid, declarant: d.declarant || '' };
        if (m.work > 0) { DB.d.heures.push(Object.assign({ id: uid(), type: 'travail', h: r2(m.work / 60), insal: num(q.insal), panier: !!q.panier, zone: q.zone || '', gd: !!q.gd, intemp: ih }, base)); heures += m.work / 60; lignes++; parPers[sid] = (parPers[sid] || 0) + m.work / 60; }
        if (m.trajet > 0) { DB.d.heures.push(Object.assign({ id: uid(), type: 'trajet', h: r2(m.trajet / 60), supp: r2(m.supp / 60) }, base)); lignes++; }
      });
      (b.engins || []).forEach(e => {
        if (!e.nom || !num(e.heures)) return; const mid = this.trouverMateriel(e.nom);
        if (!mid) { manques.push({ t: 'materiel', cle: norm(e.nom).trim(), label: e.nom + ' (engin)', bi }); return; }
        if (mid === '__ignorer' || !a) return;
        DB.d.heures.push({ id: uid(), date: d.date, materielId: mid, affaireId: a.id, h: r2(num(e.heures)), type: 'engin', source: src, pointageId: pid }); lignes++;
      });
      if (P.classerKm) (b.vehicules || []).forEach(v => {
        if (!v.nom || !(num(v.km) || num(v.kmJour))) return; const mid = this.trouverMateriel(v.nom);
        if (!mid) { manques.push({ t: 'materiel', cle: norm(v.nom).trim(), label: v.nom + ' (véhicule)', bi }); return; }
        if (mid === '__ignorer') return; const m = byId('materiel', mid); m.kmReleves = m.kmReleves || [];
        if (m.km && m.kmBase == null) m.kmBase = m.km;
        m.kmReleves.push({ date: d.date, km: num(v.km), kmJour: num(v.kmJour), affaireId: a?.id || '', pointageId: pid }); m.km = Math.max(num(m.km), num(v.km));
      });
      if (a && P.classerLocations) (b.locations || []).forEach(l => { if (!(l.four || l.mat || l.note)) return; DB.d.locations.push({ id: uid(), date: d.date, affaireId: a.id, four: l.four || '', mat: l.mat || '', type: l.type || 'Location', statut: l.statut || '', qte: num(l.qte), note: l.note || '', pu: '', pointageId: pid }); });
      if (a && P.classerJournal) {
        const J = (type, texte, extra) => { if (texte && String(texte).trim()) DB.d.journalChantier.push(Object.assign({ id: uid(), date: d.date, affaireId: a.id, type, texte: String(texte).trim(), auteur: d.declarant || '', pointageId: pid }, extra || {})); };
        if (b.intemp && b.intemp.arret) J('Intempérie', `${b.intemp.type || 'Arrêt'} — ${b.intemp.motif || ''}${num(b.intemp.heures) ? ' — ' + fmtN(b.intemp.heures) + ' h perdues' : ''}${b.intemp.heure ? ' à partir de ' + b.intemp.heure : ''}`);
        J('Avancement', b.obs); J('Stocks', b.stocks); J('Sécurité', b.securite); J('Sous-traitance', b.soustraitance); J('Remarque', b.remarques); if (b.incident) J('Incident', b.incidentTxt || 'Incident signalé');
        const ph = (b.photos || []).map((p, i) => /^data:image\//.test(p) ? 'bloc:' + bi + ':' + i : null).filter(Boolean);
        if (ph.length && P.garderPhotos) J('Photos', ph.length + ' photo' + (ph.length > 1 ? 's' : '') + ' du chantier', { photos: ph });
      }
    });
    const aid0 = affaires[0] || '';
    if (aid0 && P.classerFrais) (d.frais || []).forEach((x, i) => {
      if (!(num(x.montant) || x.objet)) return; const ttc = num(x.montant); const tva = /repas|restaurant|hébergement|hebergement/i.test(x.cat || '') ? 10 : num(P.tvaFrais);
      DB.d.frais.push({ id: uid(), date: d.date, affaireId: aid0, qui: x.qui || '', moyen: x.moyen || '', ttc, ht: r2(ttc / (1 + tva / 100)), cat: x.cat || 'Autre', four: x.four || '', objet: x.objet || '', aRembourser: /rembourser/i.test(x.moyen || '') || x.moyen === 'Note de frais', rembourse: !!x.rembourse, photo: /^data:image\//.test(x.photo || '') && P.garderPhotos ? 'frais:' + i : '', pointageId: pid });
    });
    if (aid0 && P.classerJournal) (d.incidents || []).forEach(x => { if (!(x.desc || x.qui)) return; DB.d.journalChantier.push({ id: uid(), date: d.date, affaireId: aid0, type: x.type === 'Accident du travail' || x.grav === 'Grave' || x.arret ? 'Accident' : 'Incident', texte: [x.type, x.qui, x.heure, x.desc, x.mesures ? 'Mesures : ' + x.mesures : '', x.arret ? 'Arrêt de travail' : ''].filter(Boolean).join(' — '), auteur: d.declarant || '', pointageId: pid, grave: !!(x.arret || x.grav === 'Grave') }); });
    if (P.classerAbsences) (d.absents || []).forEach(x => { const sid = this.trouverSalarie(x); if (!sid || sid === '__ignorer') return; const s = byId('salaries', sid); s.absences = s.absences || []; if (!s.absences.some(a => d.date >= a.du && d.date <= a.au)) s.absences.push({ du: d.date, au: d.date, motif: x.motif || 'Absent', pointageId: pid }); });
    // contrôles de la journée
    Object.entries(parPers).forEach(([sid, h]) => { const tot = sum(DB.d.heures.filter(x => x.salarieId === sid && x.date === d.date && estTravail(x)), x => x.h); if (tot > num(P.seuilJour)) alertes.push({ n: 'warn', t: `${nomDe('salaries', sid)} : ${fmtN(r2(tot))} h de travail le ${fmtD(d.date)} (seuil ${P.seuilJour} h)` });
      const autres = DB.d.heures.filter(x => x.salarieId === sid && x.date === d.date && estTravail(x) && x.pointageId !== pid); if (autres.length) alertes.push({ n: 'warn', t: `${nomDe('salaries', sid)} : heures en double possibles le ${fmtD(d.date)} (${[...new Set(autres.map(x => x.source || 'Bureau'))].join(', ')})` }); });
    if ((d.frais || []).length && !aid0) alertes.push({ n: 'info', t: 'Frais non classés : aucune affaire reconnue sur la journée' });
    // dédoublonne les manques
    const vu = new Set(); rec.manques = manques.filter(m => { const k = m.t + '|' + m.cle; if (vu.has(k)) return false; vu.add(k); return true; });
    rec.alertes = alertes; rec.etat = rec.manques.length ? (rec.manques.every(m => m.t === 'cloture') ? 'a_confirmer' : 'a_rattacher') : 'classe';
    rec.stats = { heures: r2(heures), lignes }; rec.classeLe = new Date().toISOString();
    return rec;
  },
  /* import de journées : renvoie le bilan */
  importer(docs, fichier) {
    const r = { nouvelles: 0, maj: 0, deja: 0, aRattacher: 0, declarants: new Set(), mois: '' };
    for (const d of docs) {
      const cle = this.cle(d); let rec = DB.d.pointages.find(p => p.cle === cle);
      if (rec && rec.modifieLe === (d.modifieLe || '') && rec.doc.date === d.date) { r.deja++; continue; }
      if (rec) { rec.doc = d; rec.modifieLe = d.modifieLe || ''; rec.fichier = fichier; rec.date = d.date; rec.declarant = d.declarant || ''; r.maj++; }
      else { rec = { id: 'pt_' + uid(), cle, date: d.date, declarant: d.declarant || '', fichier, importeLe: new Date().toISOString(), modifieLe: d.modifieLe || '', doc: d, confirme: {} }; DB.d.pointages.push(rec); r.nouvelles++; }
      if (!this.R().garderPhotos) this.sansPhotos(rec.doc);
      this.classerRec(rec); if (rec.etat !== 'classe') r.aRattacher++; r.declarants.add(d.declarant || '?'); r.mois = d.date.slice(0, 7);
    }
    if (r.nouvelles + r.maj) DB.commit('Pointage classé', fichier + ' : ' + (r.nouvelles + r.maj) + ' journée(s)');
    return r;
  },
  sansPhotos(d) { (d.blocs || []).forEach(b => { b.photos = []; }); (d.frais || []).forEach(x => { x.photo = ''; }); (d.incidents || []).forEach(x => { x.photo = ''; }); },
  photo(rec, ref) { if (!rec || !ref) return ''; const p = ref.split(':'); if (p[0] === 'frais') return rec.doc.frais?.[+p[1]]?.photo || ''; if (p[0] === 'bloc') return rec.doc.blocs?.[+p[1]]?.photos?.[+p[2]] || ''; return ''; },
  resume(r) { const n = r.nouvelles + r.maj; return n ? `${n} journée${n > 1 ? 's' : ''} classée${n > 1 ? 's' : ''} (${[...r.declarants].join(', ')})${r.maj ? ', dont ' + r.maj + ' mise' + (r.maj > 1 ? 's' : '') + ' à jour' : ''}${r.aRattacher ? ' — ' + r.aRattacher + ' à rattacher' : ''}` : r.deja ? 'Journées déjà classées' : 'Aucune journée'; },
  reclasserTout(filtre) { let n = 0; DB.d.pointages.filter(filtre || (() => true)).forEach(rec => { this.classerRec(rec); n++; }); if (n) DB.commit('Pointage reclassé', n + ' journée(s)'); return n; },
  /* import manuel (page Claude ou bouton) */
  async importerFichiers(files) {
    const tot = []; for (const f of files) {
      try { const buf = /\.json$/i.test(f.name) ? await f.text() : new Uint8Array(await f.arrayBuffer()); const docs = await this.lire(f.name, buf); const r = this.importer(docs, f.name); tot.push({ f: f.name, ok: true, r }); }
      catch (e) { tot.push({ f: f.name, ok: false, e: e.message }); }
    }
    modal({ titre: 'Fiches de pointage', corps: tot.map(x => `<div class="setrow"><div class="tx"><b>${esc(x.f)}</b><span>${x.ok ? esc(this.resume(x.r)) : '<span class="bad-t">' + esc(x.e) + '</span>'}</span></div>${x.ok ? pill(x.r.aRattacher ? 'À rattacher' : 'Classé', x.r.aRattacher ? 'warn' : 'ok') : pill('Erreur', 'bad')}</div>`).join(''), boutons: [{ t: 'Fermer', f: () => App.render() }] });
  },
  choisirFichiers() { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = '.xlsx,.json'; i.onchange = () => i.files.length && this.importerFichiers([...i.files]); i.click(); },
  /* surveillance des dossiers (application de bureau) */
  async scanner(manuel) {
    if (!Platform.bureau || !window.roseau.pointageScan || this.enCours) return null; const P = this.R();
    if (!manuel && !P.surveiller) return null; this.enCours = true;
    const bilan = { fichiers: 0, journees: 0, erreurs: [], aRattacher: 0, declarants: new Set() };
    try {
      const L = await window.roseau.pointageScan({ dossiers: P.dossiers || [], telechargements: !!P.telechargements });
      for (const f of L.fichiers || []) {
        const vu = P.vus[f.chemin]; if (vu && vu.mtime === f.mtime) continue;
        try {
          const bytes = Uint8Array.from(atob(f.b64), c => c.charCodeAt(0)); const docs = await this.lire(f.nom, /\.json$/i.test(f.nom) ? new TextDecoder().decode(bytes) : bytes);
          const r = this.importer(docs, f.nom); bilan.fichiers++; bilan.journees += r.nouvelles + r.maj; bilan.aRattacher += r.aRattacher; r.declarants.forEach(x => bilan.declarants.add(x));
          this.journal.unshift({ quand: new Date().toISOString(), f: f.nom, t: this.resume(r), ok: true });
          if (P.ranger) { const mv = await window.roseau.pointageRanger(f.chemin, (docs[0]?.date || today()).slice(0, 7)); if (mv?.erreur) P.vus[f.chemin] = { mtime: f.mtime }; } else P.vus[f.chemin] = { mtime: f.mtime };
        } catch (e) { P.vus[f.chemin] = { mtime: f.mtime, erreur: e.message }; bilan.erreurs.push(f.nom + ' : ' + e.message); this.journal.unshift({ quand: new Date().toISOString(), f: f.nom, t: e.message, ok: false }); }
      }
      this.journal.length = Math.min(this.journal.length, 50); this.dernierScan = new Date().toISOString(); this.dossiers = L.dossiers;
      if (bilan.fichiers || bilan.erreurs.length) DB.commit();
    } catch (e) { bilan.erreurs.push(e.message); }
    finally { this.enCours = false; }
    if (bilan.journees) toast(`${bilan.journees} journée${bilan.journees > 1 ? 's' : ''} classée${bilan.journees > 1 ? 's' : ''} (${[...bilan.declarants].join(', ')})${bilan.aRattacher ? ' — ' + bilan.aRattacher + ' à rattacher' : ''}`, bilan.aRattacher ? 'warn' : 'ok');
    if (bilan.erreurs.length && manuel) toast(bilan.erreurs[0], 'bad');
    if ((bilan.fichiers || manuel) && !document.querySelector('.modal-bg, .modal')) App.render();
    return bilan;
  },
  demarrer() {
    if (!Platform.bureau || !window.roseau.pointageScan) return;
    setTimeout(() => this.scanner(), 4000);
    const boucle = () => { clearTimeout(this._t); this._t = setTimeout(async () => { await this.scanner(); boucle(); }, Math.max(1, num(this.R().frequence) || 2) * 60000); };
    boucle();
  },
  aRattacher() { return DB.d.pointages.filter(p => p.etat && p.etat !== 'classe'); },
  /* listes à coller dans Pointage Chantier (onglet Listes) */
  listes() {
    const affs = DB.d.affaires.filter(a => ['Signé', 'En cours', 'Réceptionné'].includes(a.statut)).sort((x, y) => (x.numero || '').localeCompare(y.numero || ''));
    const net = s => String(s || '').replace(/[;\t\r\n]+/g, ' ').trim();
    return {
      chantiers: affs.map(a => [a.numero, a.nom, a.ville || a.adresse || '', nomDe('clients', a.clientId)].map(net).join(';')).join('\n'),
      compagnons: DB.d.salaries.filter(s => s.actif !== false).map(s => [s.nom, s.matricule || ''].map(net).join(';')).join('\n'),
      vehicules: DB.d.materiel.filter(m => m.actif !== false && m.type === 'Véhicule').map(m => [m.nom, m.immat || '', Math.round(num(m.km)) || ''].map(net).join(';')).join('\n'),
      engins: DB.d.materiel.filter(m => m.actif !== false && ['Engin', 'Remorque'].includes(m.type)).map(m => [m.nom, m.immat || ''].map(net).join(';')).join('\n')
    };
  }
};
const estTravail = h => !h.type || h.type === 'travail';

/* ---------- Page Pointage ---------- */
V.pointage = p => {
  const P = Pointage.R(); const onglet = p[0] || 'semaine'; const L = lectureSeule();
  const st = V.pointage.f || (V.pointage.f = { sem: lundi(today()), q: '' });
  const ar = Pointage.aRattacher();
  const tabs = [['semaine', 'Semaine'], ['rattacher', 'À rattacher' + (ar.length ? ' (' + ar.length + ')' : '')], ['fiches', 'Fiches reçues (' + DB.d.pointages.length + ')'], ['controles', 'Contrôles'], ['frais', 'Frais'], ['locations', 'Locations'], ['listes', 'Listes pour Pointage']];
  let corps = '';
  const jours = [...Array(7)].map((_, i) => addDays(st.sem, i));
  if (onglet === 'semaine') {
    const recs = DB.d.pointages.filter(r => r.date >= jours[0] && r.date <= jours[6]);
    const depuis = addDays(st.sem, -56); const decl = [...new Set(DB.d.pointages.filter(r => r.date >= depuis && r.date <= jours[6]).map(r => r.declarant || '?'))].sort();
    const Hs = DB.d.heures.filter(h => h.date >= jours[0] && h.date <= jours[6] && h.salarieId && estTravail(h));
    const hPt = sum(Hs.filter(h => h.pointageId), h => h.h), hBur = sum(Hs.filter(h => !h.pointageId), h => h.h);
    const ouvr = jours.slice(0, 5).filter(d => d <= today());
    const attendues = decl.length * ouvr.length; const recues = decl.reduce((n, x) => n + ouvr.filter(d => recs.some(r => (r.declarant || '?') === x && r.date === d)).length, 0);
    const fraisS = DB.d.frais.filter(f => f.date >= jours[0] && f.date <= jours[6]);
    corps = `<div class="toolbar"><button class="btn sm" id="ptP">◀</button><b>Semaine du ${fmtD(jours[0])} au ${fmtD(jours[6])}</b><button class="btn sm" id="ptN">▶</button><button class="btn sm ghost" id="ptT">Cette semaine</button></div>
<div class="grid g4">${kpi('Fiches reçues', recues + ' / ' + attendues, 'jours ouvrés écoulés × chefs d\'équipe', recues < attendues ? 'warn-t' : 'ok-t')}${kpi('Heures de travail classées', fmtN(r2(hPt)) + ' h', hBur ? fmtN(r2(hBur)) + ' h saisies au bureau' : 'venant des fiches')}${kpi('À rattacher', ar.length, ar.length ? '<a href="#/pointage/rattacher">Traiter</a>' : 'tout est classé', ar.length ? 'warn-t' : 'ok-t')}${kpi('Frais de la semaine', fmtE(sum(fraisS, f => f.ttc)), fmtE(sum(fraisS.filter(f => f.aRembourser && !f.rembourse), f => f.ttc)) + ' à rembourser')}</div>
<div class="card mt"><h2>Réception par chef d'équipe</h2>${decl.length ? `<div class="tw"><table class="t"><thead><tr><th>Chef d'équipe</th>${jours.map(d => `<th class="num">${new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit' })}</th>`).join('')}</tr></thead><tbody>${decl.map(x => `<tr><td><b>${esc(x)}</b></td>${jours.map((d, i) => { const r = recs.filter(y => (y.declarant || '?') === x && y.date === d); if (r.length) return `<td class="num"><span class="pill ${r.some(y => y.etat !== 'classe') ? 'warn' : 'ok'} click" data-pt="${r[0].id}" style="cursor:pointer" title="${esc(r.map(y => (y.doc.blocs || []).map(b => b.nom).join(', ')).join(' / '))}">${r.some(y => y.etat === 'a_rattacher') ? 'À rattacher' : r.some(y => y.etat === 'a_confirmer') ? 'À confirmer' : '✓ ' + fmtN(sum(r, y => y.stats?.heures || 0)) + ' h'}</span></td>`; return `<td class="num">${i < 5 && d <= today() ? '<span class="pill bad">Manquante</span>' : '<span class="mut">·</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="empty">Aucune fiche reçue pour l\'instant. Les chefs d\'équipe envoient leurs journées avec « Envoyer à Didier » dans Pointage Chantier.</div>'}</div>
<div class="grid g2 mt"><div class="card"><h2>Journées de la semaine</h2>${tableau({ id: 'tbPtS', rows: recs.sort((a, b) => a.date.localeCompare(b.date)), onRow: r => detailPointage(r.id), cols: [{ l: 'Date', v: r => r.date, h: r => fmtD(r.date) }, { l: 'Chef', v: r => r.declarant }, { l: 'Chantiers', v: r => (r.doc.blocs || []).map(b => b.nom).join(', ') }, { l: 'Heures', num: 1, v: r => r.stats?.heures || 0, h: r => fmtN(r.stats?.heures || 0) }, { l: 'État', v: r => r.etat, h: r => pillEtatPt(r) }], vide: 'Aucune journée reçue cette semaine' })}</div>
<div class="card"><h2>Surveillance automatique</h2>${Platform.bureau ? `<p class="small">${P.surveiller ? `Le logiciel vérifie les dossiers toutes les <b>${P.frequence} min</b>.` : '<b class="bad-t">Surveillance désactivée</b> (Réglages › Pointage).'} Dernière vérification : <b>${Pointage.dernierScan ? new Date(Pointage.dernierScan).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—'}</b>.</p>
<ul class="small">${(Pointage.dossiers || []).map(d => `<li><span class="mono">${esc(d)}</span></li>`).join('') || '<li class="mut">Dossiers indiqués après la première vérification</li>'}</ul>
<div class="actions"><button class="btn pri" id="ptScan">Vérifier maintenant</button><button class="btn" id="ptOpen">Ouvrir le dossier de réception</button></div>
${Pointage.journal.length ? `<h3 class="mt">Derniers fichiers</h3><div class="small">${Pointage.journal.slice(0, 8).map(j => `<div>${j.ok ? '✓' : '<span class="bad-t">✗</span>'} <span class="mono">${esc(j.f)}</span> — ${esc(j.t)}</div>`).join('')}</div>` : ''}` : `<p class="small">Sur la page Claude, le classement n'est pas automatique : importez les fichiers reçus avec le bouton « Importer des fiches ». L'application de bureau, elle, surveille un dossier et classe seule.</p>`}</div></div>`;
    App.apres(() => { $('#ptP').onclick = () => { st.sem = addDays(st.sem, -7); App.render(); }; $('#ptN').onclick = () => { st.sem = addDays(st.sem, 7); App.render(); }; $('#ptT').onclick = () => { st.sem = lundi(today()); App.render(); }; $$('[data-pt]').forEach(x => x.onclick = () => detailPointage(x.dataset.pt)); const sc = $('#ptScan'); if (sc) sc.onclick = async () => { sc.disabled = true; sc.textContent = 'Vérification…'; const b = await Pointage.scanner(true); if (b && !b.fichiers && !b.erreurs.length) toast('Aucun nouveau fichier de pointage', 'info'); App.render(); }; const op = $('#ptOpen'); if (op) op.onclick = () => window.roseau.pointageOuvrir(); });
  }
  if (onglet === 'rattacher') {
    const grp = {}; ar.forEach(r => (r.manques || []).forEach(m => { const k = m.t + '|' + m.cle; (grp[k] = grp[k] || Object.assign({ recs: [] }, m)).recs.push(r); }));
    const G = Object.values(grp).sort((a, b) => ['chantier', 'personne', 'materiel', 'cloture'].indexOf(a.t) - ['chantier', 'personne', 'materiel', 'cloture'].indexOf(b.t));
    const titre = { chantier: 'Chantier non reconnu', personne: 'Personne non reconnue', materiel: 'Véhicule ou engin non reconnu', cloture: 'Affaire clôturée ou perdue' };
    const opts = m => m.t === 'chantier' ? `<option value="">— choisir l'affaire —</option><option value="__aucune">Pas une affaire (dépôt, atelier, frais généraux)</option>${optsAffaires(a => a.statut !== 'Perdu').map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}`
      : m.t === 'personne' ? `<option value="">— choisir le salarié —</option><option value="__ignorer">Ne pas classer (intérimaire, extérieur)</option>${DB.d.salaries.map(s => `<option value="${s.id}">${esc(s.nom)}${s.actif === false ? ' (inactif)' : ''}</option>`).join('')}`
        : `<option value="">— choisir le matériel —</option><option value="__ignorer">Ne pas suivre</option>${DB.d.materiel.map(x => `<option value="${x.id}">${esc(x.nom)}${x.immat ? ' — ' + esc(x.immat) : ''}</option>`).join('')}`;
    corps = G.length ? `<p class="mut">Choisissez une fois la correspondance : Roseau Gestion la retient et reclasse aussitôt toutes les journées concernées, y compris les prochaines.</p>${G.map((m, i) => `<div class="card mb"><div class="split"><div><div class="small mut">${titre[m.t]}</div><b>${esc(m.label)}</b><div class="small mut">${m.recs.length} journée${m.recs.length > 1 ? 's' : ''} : ${esc([...new Set(m.recs.map(r => fmtD(r.date) + ' (' + (r.declarant || '?') + ')'))].slice(0, 6).join(', '))}${m.recs.length > 6 ? '…' : ''}</div></div><span class="right"></span>
${L ? '' : m.t === 'cloture' ? `<button class="btn" data-clo="${i}|0">Ne pas classer</button><button class="btn pri" data-clo="${i}|1">Classer quand même</button>` : `<select data-ra="${i}" style="max-width:340px">${opts(m)}</select>${m.t === 'personne' ? `<button class="btn" data-cr="${i}">Créer le salarié</button>` : m.t === 'materiel' ? `<button class="btn" data-cr="${i}">Créer le matériel</button>` : `<button class="btn" data-cr="${i}">Créer l'affaire</button>`}`}</div></div>`).join('')}` : '<div class="empty">Rien à rattacher : toutes les fiches sont classées.</div>';
    App.apres(() => {
      const appliquer = (m, val) => {
        const C = P.corresp; if (m.t === 'chantier') C.chantiers[m.cle] = val; else if (m.t === 'personne') C.personnes[m.cle] = val; else C.materiel[m.cle] = val;
        const n = Pointage.reclasserTout(r => m.recs.includes(r) || (r.manques || []).some(x => x.t === m.t && x.cle === m.cle)); toast(n + ' journée(s) reclassée(s)', 'ok'); App.render();
      };
      $$('[data-ra]').forEach(s => s.onchange = () => { if (s.value) appliquer(G[+s.dataset.ra], s.value); });
      $$('[data-clo]').forEach(b => b.onclick = () => { const [i, v] = b.dataset.clo.split('|'); const m = G[+i]; m.recs.forEach(r => { r.confirme = r.confirme || {}; r.confirme[m.cle] = v === '1'; }); const n = Pointage.reclasserTout(r => m.recs.includes(r)); toast(n + ' journée(s) traitée(s)', 'ok'); App.render(); });
      $$('[data-cr]').forEach(b => b.onclick = () => {
        const m = G[+b.dataset.cr]; const nom = m.label.replace(/ \((matricule|engin|véhicule)[^)]*\)$/, '');
        if (m.t === 'personne') { const mat = (/matricule ([^)]+)\)/.exec(m.label) || [])[1] || ''; const s = DB.add('salaries', { nom, matricule: mat, poste: 'Ouvrier', tauxHoraire: DB.d.reglages.tauxMO, actif: true }, 'salarié'); appliquer(m, s.id); }
        else if (m.t === 'materiel') { const x = DB.add('materiel', { nom, type: /véhicule/.test(m.label) ? 'Véhicule' : 'Engin', coutHoraire: 0, actif: true }, 'matériel'); appliquer(m, x.id); }
        else { const r0 = m.recs[0]; const b0 = r0.doc.blocs[m.bi] || {}; nouvelleAffaireDepuisPointage(b0, id => appliquer(m, id)); }
      });
    });
  }
  if (onglet === 'fiches') {
    const q = norm(st.q); const rows = DB.d.pointages.filter(r => !q || norm([r.declarant, r.fichier, ...(r.doc.blocs || []).map(b => b.nom + ' ' + b.code)].join(' ')).includes(q)).sort((a, b) => b.date.localeCompare(a.date) || (a.declarant || '').localeCompare(b.declarant || ''));
    corps = `<div class="toolbar"><input type="search" id="ptQ" placeholder="Chef, chantier, fichier…" value="${esc(st.q)}"><span class="right"></span>${L ? '' : '<button class="btn" id="ptRe">Tout reclasser</button>'}</div>${tableau({ id: 'tbPtF', rows: rows.slice(0, 500), onRow: r => detailPointage(r.id), cols: [{ l: 'Date', v: r => r.date, h: r => fmtD(r.date) }, { l: 'Chef d\'équipe', v: r => r.declarant }, { l: 'Chantiers', v: r => (r.doc.blocs || []).map(b => b.nom).join(', ') }, { l: 'Personnes', num: 1, v: r => sum(r.doc.blocs || [], b => (b.equipe || []).length) }, { l: 'Heures', num: 1, v: r => r.stats?.heures || 0, h: r => fmtN(r.stats?.heures || 0) }, { l: 'Fichier', v: r => r.fichier, h: r => `<span class="mono small">${esc(r.fichier || '')}</span>` }, { l: 'Reçue le', v: r => r.importeLe, h: r => fmtD((r.importeLe || '').slice(0, 10)) }, { l: 'État', v: r => r.etat, h: r => pillEtatPt(r) + ((r.alertes || []).length ? ' ' + pill('⚠ ' + r.alertes.length, 'warn') : '') }], vide: 'Aucune fiche reçue' })}`;
    App.apres(() => { const i = $('#ptQ'); i.oninput = debounce(() => { st.q = i.value; App.render(); }, 300); const b = $('#ptRe'); if (b) b.onclick = () => { const n = Pointage.reclasserTout(); toast(n + ' journée(s) reclassée(s)', 'ok'); App.render(); }; });
  }
  if (onglet === 'controles') {
    const C = controlesPointage(jours);
    corps = `<div class="toolbar"><button class="btn sm" id="ptP">◀</button><b>Semaine du ${fmtD(jours[0])} au ${fmtD(jours[6])}</b><button class="btn sm" id="ptN">▶</button></div>
<div class="grid g2"><div class="card"><h2>Salariés sans heures</h2><p class="small mut">Jours ouvrés écoulés sans heure ni absence.</p>${C.sansHeures.length ? `<table class="t">${C.sansHeures.map(x => `<tr><td>${esc(x.nom)}</td><td>${x.jours.map(d => fmtD(d).slice(0, 5)).join(', ')}</td></tr>`).join('')}</table>` : '<div class="empty">Personne</div>'}</div>
<div class="card"><h2>Semaines au-delà de ${P.seuilSemaine} h</h2>${C.semaine.length ? `<table class="t">${C.semaine.map(x => `<tr><td>${esc(x.nom)}</td><td class="num"><b class="warn-t">${fmtN(x.h)} h</b></td><td class="small mut">${fmtN(r2(x.h - P.seuilSemaine))} h au-delà</td></tr>`).join('')}</table>` : '<div class="empty">Aucune</div>'}</div>
<div class="card"><h2>Journées longues et doublons</h2>${C.jour.length ? C.jour.map(t => `<div class="small">⚠ ${esc(t)}</div>`).join('') : '<div class="empty">Aucune</div>'}</div>
<div class="card"><h2>Intempéries, incidents et accidents</h2>${C.evts.length ? C.evts.map(e => `<div class="small">${e.grave ? '<b class="bad-t">' : ''}${fmtD(e.date)} — ${esc(nomDe('affaires', e.affaireId))} — ${esc(e.type)} : ${esc(e.texte)}${e.grave ? '</b>' : ''}</div>`).join('') : '<div class="empty">Aucun</div>'}</div></div>`;
    App.apres(() => { $('#ptP').onclick = () => { st.sem = addDays(st.sem, -7); App.render(); }; $('#ptN').onclick = () => { st.sem = addDays(st.sem, 7); App.render(); }; });
  }
  if (onglet === 'frais') {
    const rows = DB.d.frais.slice().sort((a, b) => b.date.localeCompare(a.date));
    corps = `<p class="small mut">Tickets saisis par les chefs d'équipe. Le montant HT (TVA ${P.tvaFrais} %, 10 % pour repas et hébergement) entre dans le réalisé de l'affaire.</p>${tableau({ id: 'tbPtFr', rows, onRow: x => editerFrais(x), cols: [{ l: 'Date', v: x => x.date, h: x => fmtD(x.date) }, { l: 'Affaire', v: x => nomDe('affaires', x.affaireId) }, { l: 'Payé par', v: x => x.qui }, { l: 'Catégorie', v: x => x.cat }, { l: 'Objet', v: x => [x.four, x.objet].filter(Boolean).join(' — ') }, { l: 'TTC', num: 1, v: x => x.ttc, h: x => fmtE(x.ttc) }, { l: 'HT', num: 1, v: x => x.ht, h: x => fmtE(x.ht) }, { l: 'Remboursement', v: x => x.aRembourser ? (x.rembourse ? 2 : 1) : 0, h: x => x.aRembourser ? (x.rembourse ? pill('Remboursé', 'ok') : pill('À rembourser', 'warn')) : '<span class="mut small">carte pro</span>' }, { l: 'Ticket', v: x => x.photo ? 1 : 0, h: x => x.photo ? '📎' : '' }], vide: 'Aucun frais', pied: ['', '', '', '', 'Total', { h: fmtE(sum(rows, x => x.ttc)), num: 1 }, { h: fmtE(sum(rows, x => x.ht)), num: 1 }, '', ''] })}`;
  }
  if (onglet === 'locations') {
    const rows = DB.d.locations.slice().sort((a, b) => b.date.localeCompare(a.date));
    corps = `<p class="small mut">Locations et sous-traitances déclarées sur les fiches. Indiquez le prix unitaire HT : le montant entre dans l'« engagé » de l'affaire tant que la facture fournisseur n'est pas saisie (cochez alors « Facturée »).</p>${tableau({ id: 'tbPtLo', rows, onRow: x => editerLocation(x), cols: [{ l: 'Date', v: x => x.date, h: x => fmtD(x.date) }, { l: 'Affaire', v: x => nomDe('affaires', x.affaireId) }, { l: 'Loueur / sous-traitant', v: x => x.four }, { l: 'Matériel', v: x => x.mat }, { l: 'Type', v: x => x.type }, { l: 'Qté / h', num: 1, v: x => x.qte, h: x => fmtN(x.qte) }, { l: 'PU HT', num: 1, v: x => num(x.pu), h: x => x.pu === '' ? pill('À valoriser', 'warn') : fmtE(x.pu) }, { l: 'Montant', num: 1, v: x => (num(x.qte) || 1) * num(x.pu), h: x => fmtE(num(x.qte || 1) * num(x.pu)) }, { l: 'État', v: x => x.facturee ? 1 : 0, h: x => x.facturee ? pill('Facturée', 'ok') : pill('Engagée', 'info') }], vide: 'Aucune location' })}`;
  }
  if (onglet === 'listes') {
    const Ls = Pointage.listes(); const bloc = (k, t, d) => `<div class="card"><div class="split"><h2>${t}</h2><span class="right"></span><button class="btn sm" data-cp="${k}">Copier</button></div><p class="small mut">${d}</p><textarea id="ls-${k}" rows="7" readonly class="mono small" style="width:100%">${esc(Ls[k])}</textarea></div>`;
    corps = `<div class="note">Dans Pointage Chantier, onglet <b>Listes</b> : collez chaque liste dans la case correspondante et validez. Les codes affaires seront alors identiques dans les deux logiciels. Pensez ensuite à recréer le lien d'installation pour les chefs d'équipe (Réglages › Version chefs d'équipe).</div>
<div class="grid g2 mt">${bloc('chantiers', 'Chantiers', 'Affaires signées, en cours ou réceptionnées : code ; nom ; lieu ; client')}${bloc('compagnons', 'Personnel', 'Salariés actifs : nom ; matricule')}${bloc('vehicules', 'Véhicules', 'Matériel de type Véhicule : nom ; immatriculation ; kilométrage')}${bloc('engins', 'Engins', 'Engins et remorques : nom ; n° de parc')}</div>
<div class="actions mt"><button class="btn" id="lsDl">Télécharger les quatre listes (.txt)</button></div>`;
    App.apres(() => { $$('[data-cp]').forEach(b => b.onclick = async () => { const t = $('#ls-' + b.dataset.cp); try { await navigator.clipboard.writeText(t.value); } catch (e) { t.select(); document.execCommand('copy'); } toast('Liste copiée', 'ok'); }); $('#lsDl').onclick = () => Platform.saveFile('listes-pour-pointage.txt', ['CHANTIERS', Ls.chantiers, '', 'PERSONNEL', Ls.compagnons, '', 'VÉHICULES', Ls.vehicules, '', 'ENGINS', Ls.engins].join('\r\n'), 'text/plain'); });
  }
  return { titre: 'Pointage', html: `<div class="head"><div><h1>Pointage des équipes</h1><div class="sub">Fiches de Pointage Chantier Phyto classées automatiquement dans les affaires</div></div><div class="actions">${L ? '' : '<button class="btn" id="ptImp">Importer des fiches</button>'}${Platform.bureau ? '<button class="btn pri" id="ptScan2">Vérifier le dossier</button>' : ''}</div></div>
<div class="tabs">${tabs.map(([k, l]) => `<div class="tab ${k === onglet ? 'on' : ''}" onclick="location.hash='#/pointage/${k}'">${l}</div>`).join('')}</div>${corps}`,
    apres: () => { const i = $('#ptImp'); if (i) i.onclick = () => Pointage.choisirFichiers(); const s = $('#ptScan2'); if (s) s.onclick = async () => { s.disabled = true; const b = await Pointage.scanner(true); if (b && !b.fichiers && !b.erreurs.length) toast('Aucun nouveau fichier de pointage', 'info'); App.render(); }; } };
};
const pillEtatPt = r => r.etat === 'classe' ? pill('Classée', 'ok') : r.etat === 'a_confirmer' ? pill('À confirmer', 'warn') : pill('À rattacher', 'warn');

function controlesPointage(jours) {
  const P = Pointage.R(); const t = today(); const R = { sansHeures: [], semaine: [], jour: [], evts: [] };
  const H = DB.d.heures.filter(h => h.date >= jours[0] && h.date <= jours[6] && h.salarieId && estTravail(h));
  DB.d.salaries.filter(s => s.actif !== false).forEach(s => {
    const j = jours.slice(0, 5).filter(d => d < t && !H.some(h => h.salarieId === s.id && h.date === d) && !(s.absences || []).some(a => d >= a.du && d <= a.au)); if (j.length) R.sansHeures.push({ nom: s.nom, jours: j });
    const tot = r2(sum(H.filter(h => h.salarieId === s.id), h => h.h)); if (tot > num(P.seuilSemaine)) R.semaine.push({ nom: s.nom, h: tot });
    jours.forEach(d => { const x = H.filter(h => h.salarieId === s.id && h.date === d); const tt = sum(x, h => h.h); if (tt > num(P.seuilJour)) R.jour.push(`${s.nom} : ${fmtN(r2(tt))} h le ${fmtD(d)}`); const src = new Set(x.map(h => h.pointageId ? 'fiche' : 'bureau')); if (src.size > 1) R.jour.push(`${s.nom} le ${fmtD(d)} : heures venant d'une fiche et saisies au bureau (doublon ?)`); });
  });
  R.evts = DB.d.journalChantier.filter(e => e.date >= jours[0] && e.date <= jours[6] && ['Intempérie', 'Incident', 'Accident'].includes(e.type)).sort((a, b) => a.date.localeCompare(b.date));
  return R;
}

function detailPointage(id) {
  const r = DB.d.pointages.find(x => x.id === id); if (!r) return; const d = r.doc; const L = lectureSeule();
  const hm = m => { m = Math.round(num(m)); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
  const txt = (l, v) => v ? `<div class="small"><b>${l} :</b> <span style="white-space:pre-wrap">${esc(v)}</span></div>` : '';
  const blocs = (d.blocs || []).map((b, bi) => { const aid = Pointage.trouverAffaire(b); const a = aid && aid !== '__aucune' ? byId('affaires', aid) : null;
    return `<div class="card mb"><div class="split"><h3 style="margin:0">${esc(b.nom || 'Chantier')}${b.lieu ? ' · ' + esc(b.lieu) : ''} ${b.code ? '<span class="mono small mut">' + esc(b.code) + '</span>' : ''}</h3><span class="right"></span>${a ? `<a href="#/affaires/${a.id}/heures" onclick="fermerModal()">→ ${esc(a.numero)} ${esc(a.nom)}</a>` : aid === '__aucune' ? pill('Hors affaire') : pill('Non rattaché', 'warn')}</div>
<table class="t mt"><thead><tr><th>Personne</th><th class="num">Travail</th><th class="num">Trajet</th><th class="num">Trajet supp.</th><th>Panier</th><th>Zone</th></tr></thead><tbody>${(b.equipe || []).map(q => { const m = Pointage.minutes(q); const sid = Pointage.trouverSalarie(q); return `<tr><td>${esc(q.nom)}${!sid ? ' ' + pill('?', 'warn') : ''}</td><td class="num">${hm(m.work)}</td><td class="num">${hm(m.trajet)}</td><td class="num">${m.supp ? hm(m.supp) : ''}</td><td>${q.panier ? '✓' : ''}${q.gd ? ' GD' : ''}</td><td>${esc(q.zone || '')}</td></tr>`; }).join('')}</tbody></table>
${(b.vehicules || []).length ? `<div class="small mt"><b>Véhicules :</b> ${b.vehicules.map(v => esc(v.nom) + ' — ' + fmtN(v.kmJour) + ' km (compteur ' + fmtN(v.km) + ')').join(' · ')}</div>` : ''}${(b.engins || []).filter(e => e.nom).length ? `<div class="small"><b>Engins :</b> ${b.engins.filter(e => e.nom).map(e => esc(e.nom) + ' ' + fmtN(e.heures) + ' h').join(' · ')}</div>` : ''}${(b.locations || []).length ? `<div class="small"><b>Locations :</b> ${b.locations.map(l => esc([l.four, l.mat, l.qte ? l.qte + ' h' : ''].filter(Boolean).join(' '))).join(' · ')}</div>` : ''}
${b.intemp && b.intemp.arret ? `<div class="small"><b>Intempérie :</b> ${esc(b.intemp.type || '')} ${esc(b.intemp.motif || '')} ${fmtN(b.intemp.heures)} h</div>` : ''}${txt('Avancement', b.obs)}${txt('Stocks', b.stocks)}${txt('Sécurité', b.securite)}${txt('Sous-traitance', b.soustraitance)}${txt('Remarques', b.remarques)}
${(b.photos || []).filter(p => /^data:image\//.test(p)).length ? `<div class="split mt">${b.photos.filter(p => /^data:image\//.test(p)).map(p => `<img src="${p}" style="height:90px;border-radius:6px">`).join('')}</div>` : ''}</div>`; }).join('');
  const frais = (d.frais || []).length ? `<h3>Frais</h3><table class="t">${d.frais.map(x => `<tr><td>${esc(x.qui || '')}</td><td>${esc(x.cat || '')}</td><td>${esc([x.four, x.objet].filter(Boolean).join(' — '))}</td><td class="num">${fmtE(x.montant)}</td><td>${esc(x.moyen || '')}</td></tr>`).join('')}</table>` : '';
  const inc = (d.incidents || []).length ? `<h3 class="mt">Incidents</h3>${d.incidents.map(x => `<div class="small">${esc([x.type, x.qui, x.heure, x.grav, x.desc].filter(Boolean).join(' — '))}</div>`).join('')}` : '';
  const abs = (d.absents || []).length ? `<div class="small mt"><b>Absents :</b> ${d.absents.map(a => esc(a.nom + ' (' + (a.motif || '') + ')')).join(', ')}</div>` : '';
  const al = [...(r.manques || []).map(m => ({ n: 'warn', t: 'À rattacher : ' + m.label })), ...(r.alertes || [])];
  modal({ titre: 'Journée du ' + fmtD(d.date) + ' — ' + (d.declarant || 'chef d\'équipe'), taille: 'xwide', corps: `${al.length ? `<div class="note mb">${al.map(x => `<div>⚠ ${esc(x.t)}</div>`).join('')}</div>` : ''}<div class="small mut mb">Fichier ${esc(r.fichier || '')} — reçu le ${fmtD((r.importeLe || '').slice(0, 10))} — ${r.stats?.lignes || 0} ligne(s) d'heures créées</div>${blocs}${frais}${inc}${abs}`,
    boutons: [...(L ? [] : [{ t: 'Annuler le classement', cls: 'danger', f: async () => { if (!(await confirmer('Retirer cette journée et tout ce qu\'elle a créé (heures, frais, journal, km) ? Le fichier pourra être réimporté.'))) return false; Pointage.retirer(r.id); DB.d.pointages = DB.d.pointages.filter(x => x.id !== r.id); DB.commit('Pointage retiré', d.date + ' ' + (d.declarant || '')); App.render(); } }, { t: 'Reclasser', f: () => { Pointage.classerRec(r); DB.commit('Pointage reclassé', d.date); toast(r.etat === 'classe' ? 'Journée classée' : 'Toujours des éléments à rattacher', r.etat === 'classe' ? 'ok' : 'warn'); App.render(); } }]), { t: 'Fermer' }] });
}
function fermerModal() { document.querySelectorAll('.modal-bg').forEach(m => m.remove()); }

function editerFrais(x) {
  const F = [{ k: 'affaireId', l: 'Affaire', t: 'select', opts: () => optsAffaires(), w: 12 }, { k: 'date', l: 'Date', t: 'date', w: 4 }, { k: 'cat', l: 'Catégorie', w: 4 }, { k: 'qui', l: 'Payé par', w: 4 }, { k: 'ttc', l: 'Montant TTC', t: 'number', w: 4 }, { k: 'ht', l: 'Montant HT', t: 'number', w: 4 }, { k: 'rembourse', l: 'Remboursé', t: 'check', w: 4 }, { k: 'objet', l: 'Objet', w: 12 }];
  const rec = DB.d.pointages.find(p => p.id === x.pointageId); const ph = Pointage.photo(rec, x.photo);
  modal({ titre: 'Frais — ' + (x.four || x.cat), taille: 'wide', corps: formHTML(F, x) + (ph ? `<img src="${ph}" style="max-width:100%;max-height:360px;margin-top:10px;border-radius:6px">` : ''), boutons: [{ t: 'Supprimer', cls: 'danger', f: () => { DB.d.frais = DB.d.frais.filter(y => y !== x); DB.commit('Frais supprimé'); App.render(); } }, { t: 'Annuler' }, { t: 'Enregistrer', cls: 'pri', f: el => { lireForm(el, F, x); DB.commit('Frais', x.objet || x.cat); App.render(); } }] });
}
function editerLocation(x) {
  const F = [{ k: 'affaireId', l: 'Affaire', t: 'select', opts: () => optsAffaires(), w: 12 }, { k: 'four', l: 'Loueur / sous-traitant', w: 6 }, { k: 'mat', l: 'Matériel', w: 6 }, { k: 'qte', l: 'Quantité / heures', t: 'number', w: 4 }, { k: 'pu', l: 'Prix unitaire HT', t: 'number', w: 4 }, { k: 'facturee', l: 'Facture fournisseur saisie', t: 'check', w: 4 }, { k: 'note', l: 'Précision', w: 12 }];
  modal({ titre: 'Location du ' + fmtD(x.date), taille: 'wide', corps: formHTML(F, x), boutons: [{ t: 'Supprimer', cls: 'danger', f: () => { DB.d.locations = DB.d.locations.filter(y => y !== x); DB.commit('Location supprimée'); App.render(); } }, { t: 'Annuler' }, { t: 'Enregistrer', cls: 'pri', f: el => { lireForm(el, F, x); DB.commit('Location', x.mat || x.four); App.render(); } }] });
}
function nouvelleAffaireDepuisPointage(b, apres) {
  const F = [{ k: 'nom', l: 'Nom du chantier', req: 1, w: 8 }, { k: 'numero', l: 'N° d\'affaire', w: 4, hint: 'Vide : numéro automatique' }, { k: 'clientId', l: 'Client', t: 'select', opts: optsClients, req: 1, w: 6 }, { k: 'ville', l: 'Ville / lieu', w: 6 }, { k: 'statut', l: 'Statut', t: 'select', opts: STATUTS_AFF, vide: false, w: 6 }];
  modal({ titre: 'Nouvelle affaire depuis le pointage', taille: 'wide', corps: formHTML(F, { nom: b.nom, numero: b.code, ville: b.lieu, statut: 'En cours' }), boutons: [{ t: 'Annuler' }, { t: 'Créer', cls: 'pri', f: el => { if (!verifier(el, F)) return false; const r = lireForm(el, F); if (!r.numero) r.numero = prochainNumero('Affaire'); r.type = r.type || 'Phyto-épuration'; const a = DB.add('affaires', r, 'affaire'); apres(a.id); } }] });
}

/* ---------- Réglages › Pointage ---------- */
function reglagesPointage(R) {
  const P = Pointage.R(); const sw = (cle, on) => `<button class="switch ${on ? 'on' : ''}" role="switch" aria-checked="${!!on}" data-psw="${cle}"></button>`;
  const row = (k, l, d) => `<div class="setrow"><div class="tx"><b>${l}</b><span>${d}</span></div>${sw(k, P[k])}</div>`;
  const F = [{ k: 'frequence', l: 'Vérifier les dossiers toutes les (minutes)', t: 'number', w: 4 }, { k: 'seuilJour', l: 'Alerte journée au-delà de (h)', t: 'number', w: 4 }, { k: 'seuilSemaine', l: 'Alerte semaine au-delà de (h)', t: 'number', w: 4 }, { k: 'franchise', l: 'Franchise de trajet (min par trajet)', t: 'number', w: 4, hint: 'Comme dans Pointage Chantier (1 h 15 = 75)' }, { k: 'trajetCout', l: 'Coût du trajet dans le réalisé', t: 'select', vide: false, opts: [['supp', 'Trajet supplémentaire seulement'], ['tout', 'Tout le trajet'], ['aucun', 'Aucun']], w: 4 }, { k: 'tvaFrais', l: 'TVA des tickets (%)', t: 'number', w: 4, hint: '10 % appliqué aux repas et hébergements' }, { k: 'panier', l: 'Indemnité de panier (€ / jour)', t: 'number', w: 4, hint: '0 = non comptée dans le coût' }, { k: 'grandDep', l: 'Grand déplacement (€ / jour)', t: 'number', w: 4 }];
  const nc = Object.values(P.corresp.chantiers).length + Object.values(P.corresp.personnes).length + Object.values(P.corresp.materiel).length;
  const corps = `<div class="card"><h2>Pointage Chantier — réception des fiches</h2><p class="mut small">Les chefs d'équipe envoient leurs journées avec « Envoyer à Didier ». Enregistrez le fichier reçu dans le dossier de réception (ou laissez-le dans Téléchargements) : Roseau Gestion le lit, classe les heures dans les affaires puis range le fichier.</p>
${Platform.bureau ? `${row('surveiller', 'Classement automatique', 'Vérifie les dossiers au démarrage puis régulièrement')}${row('telechargements', 'Surveiller aussi Téléchargements', 'Seulement les fichiers nommés pointage_….xlsx ou .json')}${row('ranger', 'Ranger les fichiers lus', 'Déplacés dans « Pointages classés / mois » (ou un sous-dossier « Classés » d\'un dossier ajouté)')}
<div class="setrow"><div class="tx"><b>Dossier de réception</b><span>Documents / Roseau Gestion / Pointages à classer</span></div><button class="btn" id="psOpen">Ouvrir</button></div>
<div class="setrow"><div class="tx"><b>Autres dossiers surveillés</b><span>${(P.dossiers || []).map(d => esc(d) + ` <a href="#" data-psdel="${esc(d)}">retirer</a>`).join('<br>') || 'Par exemple un dossier Google Drive pour ordinateur partagé avec les chefs d\'équipe'}</span></div><button class="btn" id="psAdd">+ Ajouter un dossier</button></div>` : '<p class="note">Sur la page Claude, les fiches s\'importent avec le bouton « Importer des fiches » de la page Pointage.</p>'}</div>
<div class="card"><h2>Ce qui est classé</h2>${row('classerFrais', 'Frais (tickets)', 'Dans les dépenses de l\'affaire, montant HT dans le réalisé')}${row('classerKm', 'Kilomètres des véhicules', 'Relevés et compteur du matériel')}${row('classerLocations', 'Locations et sous-traitances', 'Dans l\'engagé de l\'affaire, à valoriser')}${row('classerJournal', 'Journal de chantier', 'Avancement, intempéries, incidents, remarques, photos')}${row('classerAbsences', 'Absences', 'Ajoutées aux salariés et au planning')}${row('garderPhotos', 'Garder les photos', 'Tickets et photos de chantier (le fichier de données grossit)')}</div>
<div class="card"><h2>Calculs et alertes</h2><div id="fPt">${formHTML(F, P)}</div><div class="actions mt"><button class="btn pri" id="psSave">Enregistrer et reclasser</button></div></div>
<div class="card"><h2>Correspondances retenues</h2><p class="small mut">${nc} correspondance(s) mémorisée(s) entre les noms des fiches et Roseau Gestion.</p><button class="btn" id="psRaz" ${nc ? '' : 'disabled'}>Oublier les correspondances</button></div>`;
  App.apres(() => {
    $$('[data-psw]').forEach(b => b.onclick = () => { P[b.dataset.psw] = !P[b.dataset.psw]; DB.commit('Réglage pointage ' + b.dataset.psw); App.render(); });
    $('#psSave').onclick = () => { lireForm($('#fPt'), F, P); P.frequence = Math.max(1, num(P.frequence) || 2); const n = Pointage.reclasserTout(); DB.commit('Réglages pointage'); toast('Enregistré — ' + n + ' journée(s) reclassée(s)', 'ok'); App.render(); };
    $('#psRaz').onclick = async () => { if (!(await confirmer('Oublier toutes les correspondances ? Les journées concernées repasseront « à rattacher ».'))) return; P.corresp = { chantiers: {}, personnes: {}, materiel: {} }; Pointage.reclasserTout(); App.render(); };
    const o = $('#psOpen'); if (o) o.onclick = () => window.roseau.pointageOuvrir();
    const a = $('#psAdd'); if (a) a.onclick = async () => { const d = await window.roseau.choisirDossier('Dossier où arrivent les fiches de pointage'); if (d && !P.dossiers.includes(d)) { P.dossiers.push(d); DB.commit('Dossier pointage', d); App.render(); } };
    $$('[data-psdel]').forEach(x => x.onclick = e => { e.preventDefault(); P.dossiers = P.dossiers.filter(d => d !== x.dataset.psdel); DB.commit('Dossier pointage retiré'); App.render(); });
  });
  return corps;
}

/* ---------- Fiche affaire › Journal de chantier ---------- */
const TYPES_JOURNAL = ['Avancement', 'Intempérie', 'Incident', 'Accident', 'Sécurité', 'Stocks', 'Sous-traitance', 'Remarque', 'Photos', 'Visite', 'Réunion'];
function ongletJournalChantier(a) {
  const st = ongletJournalChantier.f || (ongletJournalChantier.f = { type: '' }); const L = lectureSeule();
  const J = (DB.d.journalChantier || []).filter(j => j.affaireId === a.id && (!st.type || j.type === st.type)).sort((x, y) => y.date.localeCompare(x.date));
  const coul = { Intempérie: 'info', Incident: 'warn', Accident: 'bad', Sécurité: 'warn', Avancement: 'ok' };
  const parJour = {}; J.forEach(j => (parJour[j.date] = parJour[j.date] || []).push(j));
  App.apres(() => { $('#jcT').onchange = e => { st.type = e.target.value; App.render(); }; const b = $('#jcAdd'); if (b) b.onclick = () => ajouterJournal(a.id); $$('[data-jcdel]').forEach(x => x.onclick = async () => { if (!(await confirmer('Supprimer cette entrée du journal ?'))) return; DB.d.journalChantier = DB.d.journalChantier.filter(j => j.id !== x.dataset.jcdel); DB.commit('Journal de chantier'); App.render(); }); $$('[data-jcph]').forEach(im => im.onclick = () => modal({ titre: 'Photo du chantier', taille: 'xwide', corps: `<img src="${im.src}" style="max-width:100%">`, boutons: [{ t: 'Fermer' }] })); });
  return `<div class="toolbar"><select id="jcT"><option value="">Toutes les entrées</option>${TYPES_JOURNAL.map(t => `<option ${t === st.type ? 'selected' : ''}>${t}</option>`).join('')}</select><span class="mut small">Rempli automatiquement par les fiches de Pointage Chantier : avancement, intempéries, incidents, remarques et photos.</span><span class="right"></span>${L ? '' : '<button class="btn pri" id="jcAdd">+ Entrée</button>'}</div>
${Object.keys(parJour).length ? Object.entries(parJour).map(([d, es]) => `<div class="card mb"><h3 style="margin:0 0 6px">${new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3>${es.map(j => { const rec = j.pointageId ? DB.d.pointages.find(p => p.id === j.pointageId) : null; return `<div class="split" style="align-items:flex-start;padding:5px 0;border-top:1px solid var(--line)"><span style="min-width:110px">${pill(j.type, coul[j.type] || '')}</span><div style="flex:1"><div style="white-space:pre-wrap">${esc(j.texte)}</div>${(j.photos || []).length ? `<div class="split mt">${j.photos.map(r => Pointage.photo(rec, r) || r).filter(x => /^data:image\//.test(x)).map(x => `<img src="${x}" data-jcph style="height:80px;border-radius:6px;cursor:zoom-in">`).join('')}</div>` : ''}<div class="small mut">${esc(j.auteur || '')}${rec ? ` · <a href="#" onclick="event.preventDefault();detailPointage('${rec.id}')">fiche du ${fmtD(rec.date)}</a>` : ''}</div></div>${L || j.pointageId ? '' : `<button class="btn sm ghost" data-jcdel="${j.id}">Supprimer</button>`}</div>`; }).join('')}</div>`).join('') : '<div class="empty">Aucune entrée. Les fiches de pointage reçues pour ce chantier alimenteront le journal.</div>'}`;
}
function ajouterJournal(affaireId) {
  const F = [{ k: 'date', l: 'Date', t: 'date', w: 4 }, { k: 'type', l: 'Type', t: 'select', vide: false, opts: TYPES_JOURNAL, w: 4 }, { k: 'auteur', l: 'Auteur', w: 4 }, { k: 'texte', l: 'Texte', t: 'textarea', req: 1, w: 12 }];
  modal({ titre: 'Journal de chantier', taille: 'wide', corps: formHTML(F, { date: today(), type: 'Visite', auteur: DB.user?.nom || '' }), boutons: [{ t: 'Annuler' }, { t: 'Ajouter', cls: 'pri', f: el => { if (!verifier(el, F)) return false; const r = lireForm(el, F); DB.d.journalChantier.push(Object.assign({ id: uid(), affaireId }, r)); DB.commit('Journal de chantier', r.type); App.render(); } }] });
}
