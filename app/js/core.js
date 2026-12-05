/* Roseau Gestion — cœur : utilitaires, stockage, interface commune */
'use strict';
const APP = { nom: 'Roseau Gestion', version: '1.5.0', depot: 'didail84/gestion-affaires', schema: 1 };

/* ---------- Utilitaires ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const r2 = n => Math.round((Number(n) || 0) * 100 + Number.EPSILON * 100) / 100;
const num = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const nf2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const nfq = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });
const fmtE = n => nf2.format(r2(n)).replace(/ /g, ' ') + ' €';
const fmtE0 = n => nf0.format(Math.round(num(n))).replace(/ /g, ' ') + ' €';
const fmtN = n => nfq.format(num(n)).replace(/ /g, ' ');
const fmtP = (n, d = 1) => (isFinite(n) ? num(n).toFixed(d).replace('.', ',') : '—') + ' %';
const today = () => new Date().toISOString().slice(0, 10);
const fmtD = d => d ? d.slice(0, 10).split('-').reverse().join('/') : '';
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const addMonths = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setMonth(x.getMonth() + n); return x.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const endOfMonth = d => { const x = new Date(d + 'T12:00:00'); x.setMonth(x.getMonth() + 1, 0); return x.toISOString().slice(0, 10); };
const clone = o => JSON.parse(JSON.stringify(o));
const sum = (arr, f = x => x) => arr.reduce((s, x) => s + num(f(x)), 0);
const byId = (coll, id) => (DB.d[coll] || []).find(x => x.id === id);
const nomDe = (coll, id, champ = 'nom') => byId(coll, id)?.[champ] || '';
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
async function sha256(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); }

/* ---------- Plateforme : application de bureau ou page Claude ---------- */
const Platform = {
  bureau: !!window.roseau,
  async load() {
    if (this.bureau) return await window.roseau.load();
    try { return localStorage.getItem('roseau-gestion') || null; } catch (e) { return null; }
  },
  async save(json) {
    if (this.bureau) { const r = await window.roseau.save(json); if (r && typeof r === 'object' && typeof Statut !== 'undefined') Statut.info = r; return r; }
    try { localStorage.setItem('roseau-gestion', json); } catch (e) { /* stockage indisponible : la sauvegarde exportée reste la référence */ }
  },
  async saveFile(nom, contenu, mime = 'application/octet-stream') {
    if (this.bureau) return await window.roseau.saveFile(nom, contenu);
    try {
      const dl = window.claude && await window.claude.use('downloads');
      if (dl) { await dl.save({ filename: nom, data: new Blob([contenu], { type: mime }) }); return true; }
    } catch (e) { /* repli sur le lien de téléchargement */ }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([contenu], { type: mime })); a.download = nom; document.body.appendChild(a); a.click(); a.remove();
    return true;
  },
  async pdf(html, nom) {
    if (this.bureau) return await window.roseau.pdf(html, nom);
    // Page Claude : aperçu du document, puis téléchargement en HTML imprimable (Ctrl+P > Enregistrer en PDF)
    const f = nom.replace(/\.pdf$/i, '') + '.html';
    modal({ titre: 'Aperçu — ' + nom.replace(/\.pdf$/i, ''), taille: 'xwide', corps: '<iframe id="apDoc" style="width:100%;height:68vh;border:1px solid var(--line);border-radius:6px;background:#fff"></iframe><p class="small mut mt">Sur la page Claude, le document se télécharge en HTML : ouvrez-le puis Fichier › Imprimer › Enregistrer en PDF. L\'application de bureau crée directement le PDF.</p>',
      onOpen: el => { el.querySelector('#apDoc').srcdoc = html; }, boutons: [{ t: 'Fermer' }, { t: 'Télécharger le document', cls: 'pri', f: () => { this.saveFile(f, html, 'text/html'); return false; } }] });
    return false;
  },
  async openFile(accept) {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept || '';
      i.onchange = () => res(i.files[0] || null); i.click();
    });
  }
};
const readFileText = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(f, 'utf-8'); });
const readFileB64 = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(f); });

/* ---------- Base de données locale ---------- */
const COLLS = ['users', 'clients', 'fournisseurs', 'articles', 'salaries', 'materiel', 'soustraitants', 'ouvrages', 'modeles', 'affaires', 'devis', 'factures', 'commandes', 'facturesFournisseurs', 'mouvements', 'contrats', 'taches', 'heures', 'journal', 'pointages', 'frais', 'locations', 'journalChantier'];
const DB = {
  d: null, user: null, dirty: false,
  vide() {
    const d = { meta: { app: APP.nom, schema: APP.schema, cree: new Date().toISOString() }, entreprise: {}, reglages: {}, compteurs: {} };
    COLLS.forEach(c => d[c] = []);
    return d;
  },
  completer(d) {
    COLLS.forEach(c => { if (!Array.isArray(d[c])) d[c] = []; });
    d.entreprise = Object.assign({
      nom: 'Compagnie des Forestiers', service: 'Secteur Ressource en eau', adresse: '', cp: '', ville: '', tel: '', email: '', web: '',
      siret: '', tvaIntra: '', ape: '', rcs: '', capital: '', forme: 'SAS', iban: '', bic: '', banque: '',
      assureur: '', police: '', zoneCouverture: 'France métropolitaine', logo: '', couleur: '#2f6b4f',
      conditionsPaiement: '30 jours fin de mois', escompte: 'Pas d\'escompte pour paiement anticipé.',
      piedDevis: 'Devis valable pour la durée indiquée. Les travaux non prévus feront l\'objet d\'un avenant.', mentionsLibres: ''
    }, d.entreprise || {});
    d.reglages = Object.assign({
      theme: 'clair', fraisChantier: 8, fraisGeneraux: 15, benefice: 10, tauxMO: 42, tvaDefaut: 20, tauxRetenue: 5,
      validiteDevis: 30, acompteDefaut: 30, delaiPaiement: 30, seuilMarge: 15, seuilDepassement: 90,
      numDevis: 'DEV-{AAAA}-{NNNN}', numFacture: 'FAC-{AAAA}-{NNNN}', numAvoir: 'AV-{AAAA}-{NNNN}', numCommande: 'CDE-{AAAA}-{NNNN}', numAffaire: 'AFF-{AAAA}-{NNN}', numContrat: 'CTR-{AAAA}-{NNN}',
      hausseAnnuelle: 3, euroParKm: 0.6,
      cleGemini: '', modeleGemini: 'gemini-2.5-flash', modeleImage: 'gemini-2.5-flash-image', verifMaj: true, sauvegardesGardees: 30,
      accent: 'roseau', densite: 'normale', dossierNAS: '', derniereCopieNAS: '', verrouMin: 15,
      auto: { relances: true, situationMois: true, revision: false, alerteMarge: true, echeances: true },
      relancesJours: [7, 15, 30], jourSituation: 25,
      profils: [
        { id: 'p_part', nom: 'Particuliers', types: ['Particulier'], fc: 8, fg: 15, benef: 12 },
        { id: 'p_coll', nom: 'Collectivités et bureaux d\'études', types: ['Collectivité', 'Bureau d\'études'], fc: 8, fg: 15, benef: 8 },
        { id: 'p_ent', nom: 'Entreprises', types: ['Entreprise', 'Promoteur', 'Association'], fc: 8, fg: 15, benef: 10 }
      ],
      index: { TP01: [], BT01: [] }, emailModele: 'Bonjour,\n\nVeuillez trouver ci-joint {document} n° {numero} concernant « {objet} ».\n\nRestant à votre disposition,\n\n{signature}', signatureMail: ''
    }, d.reglages || {});
    d.reglages.auto = Object.assign({ relances: true, situationMois: true, revision: false, alerteMarge: true, echeances: true }, d.reglages.auto || {});
    d.compteurs = d.compteurs || {};
    return d;
  },
  async init() {
    const raw = await Platform.load();
    if (raw) { try { this.d = this.completer(JSON.parse(raw)); return true; } catch (e) { console.error(e); } }
    this.d = this.completer(this.vide());
    return false;
  },
  _save: null,
  commit(action, objet) {
    if (action) this.d.journal.unshift({ id: uid(), date: new Date().toISOString(), user: this.user?.nom || '—', action, objet: objet || '' });
    if (this.d.journal.length > 3000) this.d.journal.length = 3000;
    this.dirty = true; if (typeof Statut !== 'undefined') Statut.maj();
    if (!this._save) this._save = debounce(async () => {
      this.d.meta.modifie = new Date().toISOString();
      await Platform.save(JSON.stringify(this.d));
      this.dirty = false; if (typeof Statut !== 'undefined') Statut.maj();
    }, 600);
    this._save();
  },
  add(coll, rec, label) { rec.id = rec.id || uid(); rec.cree = rec.cree || new Date().toISOString(); this.d[coll].push(rec); this.commit('Création ' + (label || coll), rec.numero || rec.nom || rec.designation || ''); return rec; },
  upd(coll, rec, label) { rec.modifie = new Date().toISOString(); this.commit('Modification ' + (label || coll), rec.numero || rec.nom || rec.designation || ''); return rec; },
  del(coll, id, label) { const i = this.d[coll].findIndex(x => x.id === id); if (i >= 0) { const r = this.d[coll][i]; this.d[coll].splice(i, 1); this.commit('Suppression ' + (label || coll), r.numero || r.nom || r.designation || ''); } }
};

/* Numérotation continue par année (obligation légale pour les factures) */
function prochainNumero(type, date) {
  const R = DB.d.reglages; const motif = R['num' + type] || (type.toUpperCase() + '-{AAAA}-{NNNN}');
  const an = (date || today()).slice(0, 4); const cle = type + '-' + an;
  const n = (DB.d.compteurs[cle] || 0) + 1; DB.d.compteurs[cle] = n;
  return motif.replace('{AAAA}', an).replace('{AA}', an.slice(2)).replace(/\{(N+)\}/, (m, g) => String(n).padStart(g.length, '0'));
}

/* ---------- Droits d'accès ---------- */
const ROLES = {
  admin: { nom: 'Administrateur', zones: '*' },
  conducteur: { nom: 'Conducteur de travaux', zones: ['tableau', 'affaires', 'clients', 'devis', 'ao', 'contrats', 'bibliotheque', 'achats', 'stock', 'ressources', 'heures', 'planning', 'factures', 'rentabilite', 'rapports'] },
  compta: { nom: 'Comptabilité', zones: ['tableau', 'affaires', 'clients', 'factures', 'paiements', 'achats', 'tresorerie', 'rentabilite', 'rapports'] },
  lecture: { nom: 'Consultation seule', zones: ['tableau', 'affaires', 'clients', 'devis', 'factures', 'rentabilite', 'rapports'], lecture: true }
};
const peut = zone => { const r = ROLES[DB.user?.role || 'admin']; return r.zones === '*' || r.zones.includes(zone); };
const lectureSeule = () => !!ROLES[DB.user?.role || 'admin'].lecture;

/* ---------- Interface : notifications, fenêtres, formulaires ---------- */
function toast(msg, type = '') {
  const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg; $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), type === 'bad' ? 6000 : 3200);
}
function modal({ titre, corps, boutons = [], taille = '', onOpen, fermer = true }) {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${taille}"><div class="modal-h"><h2>${esc(titre)}</h2><button class="x" data-x>×</button></div><div class="modal-b">${corps}</div>${boutons.length ? '<div class="modal-f"></div>' : ''}</div>`;
  const close = () => bg.remove();
  bg.querySelector('[data-x]').onclick = close;
  if (fermer) bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
  const f = bg.querySelector('.modal-f');
  boutons.forEach(b => { const btn = document.createElement('button'); btn.className = 'btn ' + (b.cls || ''); btn.textContent = b.t; btn.onclick = async () => { const r = await b.f?.(bg.querySelector('.modal-b'), close); if (r !== false) close(); }; f.appendChild(btn); });
  $('#modals').appendChild(bg);
  const first = bg.querySelector('.modal-b input:not([type=checkbox]),.modal-b select,.modal-b textarea'); if (first) setTimeout(() => first.focus(), 30);
  onOpen?.(bg.querySelector('.modal-b'), close);
  return { el: bg, close };
}
function demanderTexte(titre, label, def = '') { return new Promise(res => modal({ titre, corps: `<div class="fld w12"><label>${esc(label)}</label><input id="dtx" value="${esc(def)}"></div>`, boutons: [{ t: 'Annuler', f: () => res(null) }, { t: 'Valider', cls: 'pri', f: el => res(el.querySelector('#dtx').value) }] })); }
function confirmer(msg, titre = 'Confirmer') { return new Promise(res => modal({ titre, corps: `<p>${esc(msg)}</p>`, boutons: [{ t: 'Annuler', f: () => res(false) }, { t: 'Confirmer', cls: 'pri', f: () => res(true) }] })); }

/* Champs : {k, l, t, opts, w, hint, req, min, step, ph} */
function champ(f, v) {
  const val = v ?? f.def ?? '';
  const w = f.w ? ' w' + f.w : '';
  const id = 'f_' + f.k.replace(/\W/g, '_');
  let input;
  const ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
  switch (f.t) {
    case 'select': {
      const opts = (typeof f.opts === 'function' ? f.opts() : f.opts) || [];
      input = `<select id="${id}" name="${f.k}">${f.vide !== false ? '<option value="">—</option>' : ''}${opts.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}"${String(ov) === String(val) ? ' selected' : ''}>${esc(ol)}</option>`; }).join('')}</select>`; break;
    }
    case 'textarea': input = `<textarea id="${id}" name="${f.k}"${ph}>${esc(val)}</textarea>`; break;
    case 'check': return `<div class="fld chk${w}"><input type="checkbox" id="${id}" name="${f.k}"${val ? ' checked' : ''}><label for="${id}">${esc(f.l)}</label></div>`;
    case 'number': input = `<input id="${id}" name="${f.k}" type="text" inputmode="decimal" class="num" value="${esc(val === '' ? '' : String(val).replace('.', ','))}"${ph}>`; break;
    case 'html': return `<div class="fld${w}">${f.l ? `<label>${esc(f.l)}</label>` : ''}${f.html}</div>`;
    default: input = `<input id="${id}" name="${f.k}" type="${f.t || 'text'}" value="${esc(val)}"${ph}${f.list ? ` list="${f.list}"` : ''}>`;
  }
  return `<div class="fld${w}"><label for="${id}">${esc(f.l)}${f.req ? ' *' : ''}</label>${input}${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ''}</div>`;
}
const formHTML = (fields, rec = {}) => `<div class="form">${fields.map(f => champ(f, getPath(rec, f.k))).join('')}</div>`;
function getPath(o, p) { return p.split('.').reduce((a, k) => a?.[k], o); }
function setPath(o, p, v) { const ks = p.split('.'); let x = o; ks.slice(0, -1).forEach(k => { x[k] = x[k] || {}; x = x[k]; }); x[ks.at(-1)] = v; }
function lireForm(el, fields, rec = {}) {
  for (const f of fields) {
    if (f.t === 'html') continue;
    const i = el.querySelector(`[name="${f.k}"]`); if (!i) continue;
    let v = f.t === 'check' ? i.checked : i.value.trim();
    if (f.t === 'number') v = v === '' ? '' : num(v);
    setPath(rec, f.k, v);
  }
  return rec;
}
function verifier(el, fields) {
  for (const f of fields) if (f.req) { const i = el.querySelector(`[name="${f.k}"]`); if (i && !i.value.trim()) { i.focus(); toast('Champ obligatoire : ' + f.l, 'bad'); return false; } }
  return true;
}
/* Fenêtre d'édition générique */
function editer({ coll, rec, fields, titre, label, apres, taille }) {
  const neuf = !rec?.id; const r = rec ? clone(rec) : {};
  modal({
    titre: titre || (neuf ? 'Nouveau' : 'Modifier'), taille, corps: formHTML(fields, r),
    boutons: [
      ...(!neuf && !lectureSeule() ? [{ t: 'Supprimer', cls: 'danger', f: async () => { if (!(await confirmer('Supprimer définitivement cet élément ?'))) return false; DB.del(coll, rec.id, label); toast('Supprimé'); apres?.(null); App.render(); } }] : []),
      { t: 'Annuler' },
      ...(lectureSeule() ? [] : [{ t: 'Enregistrer', cls: 'pri', f: el => {
        if (!verifier(el, fields)) return false;
        lireForm(el, fields, r);
        if (neuf) DB.add(coll, r, label); else { Object.assign(rec, r); DB.upd(coll, rec, label); }
        toast('Enregistré', 'ok'); apres?.(neuf ? r : rec); App.render();
      } }])
    ]
  });
}

/* Tableau triable et filtrable */
function tableau({ cols, rows, onRow, onDbl, id, vide = 'Aucun élément', pied }) {
  const tid = id || 'tb' + uid();
  const st = tableau.etat[tid] || (tableau.etat[tid] = { col: null, dir: 1 });
  let lignes = rows.slice();
  if (st.col != null && cols[st.col]) { const c = cols[st.col]; const g = c.tri || c.v; lignes.sort((a, b) => { const x = g(a), y = g(b); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'fr', { numeric: true })) * st.dir; }); }
  const html = `<div class="tw"><table class="t" data-tid="${tid}"><thead><tr>${cols.map((c, i) => `<th class="sort ${c.num ? 'num' : ''}" data-i="${i}" style="${c.w ? 'width:' + c.w : ''}">${esc(c.l)}${st.col === i ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
  <tbody>${lignes.length ? lignes.map((r, ri) => `<tr class="${onRow ? 'click' : ''}" data-ri="${ri}">${cols.map(c => `<td class="${c.num ? 'num' : ''}">${c.h ? c.h(r) : esc(c.v(r))}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}" class="empty">${esc(vide)}</td></tr>`}</tbody>
  ${pied ? `<tfoot><tr>${pied.map(p => `<td class="${p?.num ? 'num' : ''}">${p?.h ?? esc(p ?? '')}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
  App.apres(() => {
    const t = document.querySelector(`[data-tid="${tid}"]`); if (!t) return;
    t.querySelectorAll('th.sort').forEach(th => th.onclick = () => { const i = +th.dataset.i; if (st.col === i) st.dir *= -1; else { st.col = i; st.dir = 1; } App.render(); });
    if (onRow) t.querySelectorAll('tbody tr[data-ri]').forEach(tr => tr.onclick = e => { if (e.target.closest('button,a,input,select')) return; onRow(lignes[+tr.dataset.ri]); });
    if (onDbl) t.querySelectorAll('tbody tr[data-ri]').forEach(tr => tr.ondblclick = e => { if (e.target.closest('button,a,input,select')) return; onDbl(lignes[+tr.dataset.ri]); });
  });
  return html;
}
tableau.etat = {};

const pill = (t, cls = '') => `<span class="pill ${cls}">${esc(t)}</span>`;
const kpi = (l, v, s = '', cls = '') => `<div class="card kpi"><div class="l">${esc(l)}</div><div class="v ${cls}">${v}</div><div class="s">${s}</div></div>`;
const bar = (p, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></div>`;

/* Champ à saisie semi-automatique */
function autocomplete(input, source, onPick) {
  let list = null, idx = 0, items = [];
  const close = () => { list?.remove(); list = null; };
  const show = () => {
    const q = norm(input.value); items = source(q).slice(0, 40); close(); if (!items.length) return;
    list = document.createElement('div'); list.className = 'ac-list';
    list.innerHTML = items.map((it, i) => `<div data-i="${i}" class="${i === 0 ? 'on' : ''}">${it.html}</div>`).join('');
    input.parentElement.style.position = 'relative'; input.parentElement.appendChild(list); idx = 0;
    list.querySelectorAll('div[data-i]').forEach(d => d.onmousedown = e => { e.preventDefault(); onPick(items[+d.dataset.i]); close(); });
  };
  input.addEventListener('input', show);
  input.addEventListener('focus', () => { if (input.value.length >= 1) show(); });
  input.addEventListener('blur', () => setTimeout(close, 150));
  input.addEventListener('keydown', e => {
    if (!list) return; const ds = list.querySelectorAll('div[data-i]');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ds[idx]?.classList.remove('on'); idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + ds.length) % ds.length; ds[idx].classList.add('on'); ds[idx].scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); onPick(items[idx]); close(); }
    if (e.key === 'Escape') close();
  });
}

/* ---------- Exports Excel / CSV ---------- */
function exportCSV(nom, entetes, lignes) {
  const q = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const txt = '﻿' + [entetes, ...lignes].map(l => l.map(v => typeof v === 'number' ? String(r2(v)).replace('.', ',') : q(v)).join(';')).join('\r\n');
  Platform.saveFile(nom + '.csv', txt, 'text/csv');
}
/* Classeur Excel (format XML Excel 2003, ouvert directement par Excel et LibreOffice) */
function exportExcel(nom, feuilles) {
  const x = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const cell = v => typeof v === 'number' ? `<Cell ss:StyleID="n"><Data ss:Type="Number">${r2(v)}</Data></Cell>` : `<Cell><Data ss:Type="String">${x(v)}</Data></Cell>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles><Style ss:ID="h"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#2F6B4F" ss:Pattern="Solid"/></Style><Style ss:ID="n"><NumberFormat ss:Format="#,##0.00"/></Style></Styles>
${feuilles.map(f => `<Worksheet ss:Name="${x(f.nom).slice(0, 31)}"><Table>${f.entetes.map(() => '<Column ss:Width="110"/>').join('')}<Row>${f.entetes.map(e => `<Cell ss:StyleID="h"><Data ss:Type="String">${x(e)}</Data></Cell>`).join('')}</Row>${f.lignes.map(l => `<Row>${l.map(cell).join('')}</Row>`).join('')}</Table></Worksheet>`).join('')}
</Workbook>`;
  Platform.saveFile(nom + '.xls', xml, 'application/vnd.ms-excel');
}
