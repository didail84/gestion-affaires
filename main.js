// Roseau Gestion — application de bureau (Electron)
'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, Notification } = require('electron');
const PKG = require('./package.json');
const path = require('path');
const fs = require('fs');

const BANC = process.argv.includes('--banc-essai');
const DOSSIER = () => BANC ? path.join(require('os').tmpdir(), 'roseau-banc-' + process.pid) : path.join(app.getPath('documents'), 'Roseau Gestion');
const FICHIER = () => path.join(DOSSIER(), 'roseau-gestion-donnees.json');
const SAUVEGARDES = () => path.join(DOSSIER(), 'Sauvegardes');
let fenetre;

function creerFenetre() {
  fenetre = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1100, minHeight: 700, title: 'Roseau Gestion', backgroundColor: '#f4f3ef',
    icon: path.join(__dirname, 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    show: !BANC, webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  if (BANC) require('./tests/demarrage.js')(fenetre, app);
  fenetre.loadFile(path.join(__dirname, 'app', 'index.html'));
  fenetre.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  fenetre.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
}

const menu = [
  ...(process.platform === 'darwin' ? [{ label: 'Roseau Gestion', submenu: [{ role: 'about', label: 'À propos' }, { type: 'separator' }, { role: 'hide', label: 'Masquer' }, { role: 'quit', label: 'Quitter' }] }] : []),
  { label: 'Fichier', submenu: [{ label: 'Ouvrir le dossier des données', click: () => shell.openPath(DOSSIER()) }, { type: 'separator' }, process.platform === 'darwin' ? { role: 'close', label: 'Fermer' } : { role: 'quit', label: 'Quitter' }] },
  { label: 'Édition', submenu: [{ role: 'undo', label: 'Annuler' }, { role: 'redo', label: 'Rétablir' }, { type: 'separator' }, { role: 'cut', label: 'Couper' }, { role: 'copy', label: 'Copier' }, { role: 'paste', label: 'Coller' }, { role: 'selectAll', label: 'Tout sélectionner' }] },
  { label: 'Affichage', submenu: [{ role: 'reload', label: 'Recharger' }, { role: 'resetZoom', label: 'Taille normale' }, { role: 'zoomIn', label: 'Agrandir' }, { role: 'zoomOut', label: 'Réduire' }, { type: 'separator' }, { role: 'togglefullscreen', label: 'Plein écran' }, { role: 'toggleDevTools', label: 'Outils de développement' }] }
];

app.whenReady().then(() => {
  fs.mkdirSync(SAUVEGARDES(), { recursive: true });
  Menu.setApplicationMenu(Menu.buildFromTemplate(menu));
  require('./socle-main.js').installer({ app, ipcMain, shell, dialog, Notification, PKG, fenetre: () => fenetre });
  creerFenetre();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) creerFenetre(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

/* Données : lecture, écriture atomique, copie de sécurité quotidienne */
ipcMain.handle('load', () => { try { return fs.existsSync(FICHIER()) ? fs.readFileSync(FICHIER(), 'utf8') : null; } catch (e) { return null; } });
function infoSauvegardes(nas) {
  const r = {};
  try { const l = fs.readdirSync(SAUVEGARDES()).filter(f => /^sauvegarde-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort(); if (l.length) r.derniereSauvegarde = l.at(-1).slice(11, 21); } catch (e) { /* dossier absent */ }
  try { if (nas && fs.existsSync(nas)) { const l = fs.readdirSync(nas).filter(f => /^roseau-gestion-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort(); if (l.length) r.derniereNAS = l.at(-1).slice(15, 25); } } catch (e) { /* NAS injoignable */ }
  return r;
}
function copieNAS(nas, json, forcer) {
  if (!nas || !fs.existsSync(nas)) return { erreur: 'Dossier du NAS introuvable : vérifiez qu\'il est bien connecté.' };
  const info = infoSauvegardes(nas); const jour = new Date().toISOString().slice(0, 10);
  if (!forcer && info.derniereNAS && (Date.now() - new Date(info.derniereNAS + 'T12:00:00')) / 864e5 < 7) return info;
  fs.writeFileSync(path.join(nas, `roseau-gestion-${jour}.json`), json, 'utf8');
  const l = fs.readdirSync(nas).filter(f => /^roseau-gestion-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  l.slice(0, Math.max(0, l.length - 12)).forEach(f => fs.unlinkSync(path.join(nas, f)));
  return infoSauvegardes(nas);
}
ipcMain.handle('info', () => { let nas = ''; try { nas = JSON.parse(fs.readFileSync(FICHIER(), 'utf8')).reglages?.dossierNAS || ''; } catch (e) { /* pas encore de données */ } return infoSauvegardes(nas); });
ipcMain.handle('choisirDossier', async (e, titre) => { const r = await dialog.showOpenDialog(fenetre, { properties: ['openDirectory', 'createDirectory'], title: titre || 'Dossier du NAS pour les copies de sauvegarde' }); return r.canceled ? null : r.filePaths[0]; });
ipcMain.handle('copieNAS', (e, nas, json) => { try { return copieNAS(nas, json, true); } catch (err) { return { erreur: err.message }; } });
ipcMain.handle('preparerEmail', async (e, { html, nomPdf, a, cc, objet, corps }) => {
  try {
    const dir = path.join(DOSSIER(), 'Envois'); fs.mkdirSync(dir, { recursive: true });
    const fichier = path.join(dir, nomPdf.replace(/[\\/:*?"<>|]/g, '-'));
    const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
    const tmp = path.join(app.getPath('temp'), 'roseau-mail-' + Date.now() + '.html'); fs.writeFileSync(tmp, html, 'utf8');
    await w.loadFile(tmp); fs.writeFileSync(fichier, await w.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true })); w.destroy(); fs.unlink(tmp, () => { });
    const q = [cc && 'cc=' + encodeURIComponent(cc), 'subject=' + encodeURIComponent(objet || ''), 'body=' + encodeURIComponent((corps || '') + '\n\n(Pièce jointe : ' + path.basename(fichier) + ')')].filter(Boolean).join('&');
    await shell.openExternal('mailto:' + encodeURIComponent(a || '').replace(/%40/g, '@') + '?' + q);
    shell.showItemInFolder(fichier);
    return { fichier };
  } catch (err) { return { erreur: 'Préparation de l\'e-mail impossible : ' + err.message }; }
});
ipcMain.handle('save', (e, json) => {
  const tmp = FICHIER() + '.tmp';
  fs.writeFileSync(tmp, json, 'utf8'); fs.renameSync(tmp, FICHIER());
  const jour = new Date().toISOString().slice(0, 10); const cop = path.join(SAUVEGARDES(), `sauvegarde-${jour}.json`);
  if (!fs.existsSync(cop)) {
    fs.writeFileSync(cop, json, 'utf8');
    let garder = 30; try { garder = JSON.parse(json).reglages?.sauvegardesGardees || 30; } catch (e) { /* valeur par défaut */ }
    const liste = fs.readdirSync(SAUVEGARDES()).filter(f => /^sauvegarde-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    liste.slice(0, Math.max(0, liste.length - garder)).forEach(f => fs.unlinkSync(path.join(SAUVEGARDES(), f)));
  }
  let nas = ''; try { nas = JSON.parse(json).reglages?.dossierNAS || ''; } catch (err) { /* lecture des réglages impossible */ }
  if (nas) { try { return copieNAS(nas, json, false); } catch (err) { return infoSauvegardes(''); } }
  return infoSauvegardes('');
});
ipcMain.handle('openDataDir', () => shell.openPath(DOSSIER()));
ipcMain.handle('openExternal', (e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });

/* Enregistrer un fichier (export, document) */
ipcMain.handle('saveFile', async (e, nom, contenu) => {
  const r = await dialog.showSaveDialog(fenetre, { defaultPath: path.join(app.getPath('downloads'), nom) });
  if (r.canceled || !r.filePath) return false;
  fs.writeFileSync(r.filePath, typeof contenu === 'string' ? contenu : Buffer.from(contenu));
  shell.showItemInFolder(r.filePath);
  return true;
});

/* PDF : rendu dans une fenêtre cachée puis enregistrement */
ipcMain.handle('pdf', async (e, html, nom) => {
  const r = await dialog.showSaveDialog(fenetre, { defaultPath: path.join(app.getPath('documents'), nom.endsWith('.pdf') ? nom : nom + '.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return false;
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
  const tmp = path.join(app.getPath('temp'), 'roseau-' + Date.now() + '.html');
  fs.writeFileSync(tmp, html, 'utf8');
  await w.loadFile(tmp);
  const data = await w.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true });
  fs.writeFileSync(r.filePath, data); w.destroy(); fs.unlink(tmp, () => { });
  shell.openPath(r.filePath);
  return true;
});

/* Intelligence artificielle : Gemini */
ipcMain.handle('gemini', async (e, { cle, modele, prompt, fichier, fichiers, json, image }) => {
  try {
    const parts = [{ text: prompt }];
    for (const f of [...(fichier ? [fichier] : []), ...(fichiers || [])]) parts.push({ inline_data: { mime_type: f.mime, data: f.b64 } });
    const body = { contents: [{ role: 'user', parts }], generationConfig: { temperature: image ? 0.6 : 0.2, ...(json ? { responseMimeType: 'application/json' } : {}), ...(image ? { responseModalities: ['TEXT', 'IMAGE'] } : {}) } };
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modele)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cle }, body: JSON.stringify(body) });
    const d = await res.json();
    if (!res.ok) return { erreur: d.error?.message || ('Erreur ' + res.status) };
    const out = d.candidates?.[0]?.content?.parts || [];
    const img = out.find(p => p.inline_data || p.inlineData); const id = img && (img.inline_data || img.inlineData);
    return { texte: out.map(p => p.text || '').join(''), image: id ? { mime: id.mime_type || id.mimeType, b64: id.data } : null };
  } catch (err) { return { erreur: 'Connexion à Gemini impossible : ' + err.message }; }
});

/* Données publiques du site : uniquement des services publics connus */
const HOTES_GEO = ['data.geopf.fr', 'apicarto.ign.fr', 'georisques.gouv.fr', 'www.georisques.gouv.fr', 'geoservices.brgm.fr', 'api-adresse.data.gouv.fr'];
ipcMain.handle('geo', async (e, url, format) => {
  try {
    const u = new URL(url); if (u.protocol !== 'https:' || !HOTES_GEO.includes(u.hostname)) return { erreur: 'Service non autorisé : ' + u.hostname };
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
    const res = await fetch(url, { headers: { 'User-Agent': 'Roseau-Gestion', Accept: format === 'text' ? 'text/html,text/plain,*/*' : 'application/json' }, signal: ctl.signal }); clearTimeout(t);
    if (!res.ok) return { erreur: 'Réponse ' + res.status, status: res.status };
    return format === 'text' ? { texte: await res.text() } : { json: await res.json() };
  } catch (err) { return { erreur: err.name === 'AbortError' ? 'Délai dépassé' : err.message }; }
});

/* Mises à jour : dernière release GitHub */
ipcMain.handle('checkUpdate', async (e, depot, version) => {
  try {
    const res = await fetch(`https://api.github.com/repos/${depot}/releases/latest`, { headers: { 'User-Agent': 'Roseau-Gestion', Accept: 'application/vnd.github+json' } });
    if (res.status === 404) return { nouvelle: false };
    if (!res.ok) return { erreur: 'GitHub ' + res.status };
    const r = await res.json(); const v = String(r.tag_name || '').replace(/^v/i, '');
    const plus = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) > (y[i] || 0)) return true; if ((x[i] || 0) < (y[i] || 0)) return false; } return false; };
    return { nouvelle: plus(v, version), version: v, notes: r.body || '', url: r.html_url };
  } catch (err) { return { erreur: err.message }; }
});

/* Pointage Chantier : fiches reçues des chefs d'équipe (dossiers surveillés) */
const RECEPTION = () => path.join(DOSSIER(), 'Pointages à classer');
const CLASSES = () => path.join(DOSSIER(), 'Pointages classés');
const fichiersVus = new Map(); // chemin -> dossier de rangement autorisé
function listerFiches(dossier, filtreNom) {
  try {
    return fs.readdirSync(dossier, { withFileTypes: true }).filter(f => f.isFile() && /\.(xlsx|json)$/i.test(f.name) && !f.name.startsWith('~$') && !f.name.startsWith('.') && (!filtreNom || filtreNom.test(f.name)))
      .map(f => { const chemin = path.join(dossier, f.name); const st = fs.statSync(chemin); return { chemin, nom: f.name, taille: st.size, mtime: Math.round(st.mtimeMs) }; })
      .filter(f => f.taille > 0 && f.taille < 40 * 1024 * 1024 && Date.now() - f.mtime > 1500);
  } catch (e) { return []; }
}
ipcMain.handle('pointageScan', (e, { dossiers = [], telechargements = true } = {}) => {
  fs.mkdirSync(RECEPTION(), { recursive: true });
  const sources = [{ d: RECEPTION(), filtre: null, range: CLASSES() }];
  if (telechargements) sources.push({ d: app.getPath('downloads'), filtre: /^pointage[_ -]/i, range: CLASSES() });
  for (const d of dossiers) if (typeof d === 'string' && d && fs.existsSync(d)) sources.push({ d, filtre: null, range: path.join(d, 'Classés') });
  const fichiers = [];
  for (const s of sources) for (const f of listerFiches(s.d, s.filtre)) {
    if (fichiers.length >= 40) break;
    try { f.b64 = fs.readFileSync(f.chemin).toString('base64'); fichiersVus.set(f.chemin, s.range); fichiers.push(f); } catch (err) { /* fichier en cours d'écriture : repris au prochain passage */ }
  }
  return { dossiers: sources.map(s => s.d), fichiers };
});
ipcMain.handle('pointageRanger', (e, chemin, mois) => {
  const base = fichiersVus.get(chemin); if (!base) return { erreur: 'Fichier inconnu' };
  try {
    const dest = path.join(base, /^\d{4}-\d{2}$/.test(mois || '') ? mois : 'divers'); fs.mkdirSync(dest, { recursive: true });
    const ext = path.extname(chemin), nom = path.basename(chemin, ext); let cible = path.join(dest, nom + ext), i = 2;
    while (fs.existsSync(cible)) cible = path.join(dest, nom + ' (' + (i++) + ')' + ext);
    try { fs.renameSync(chemin, cible); } catch (err) { fs.copyFileSync(chemin, cible); fs.unlinkSync(chemin); }
    fichiersVus.delete(chemin); return { ok: true, cible };
  } catch (err) { return { erreur: err.message }; }
});
ipcMain.handle('pointageOuvrir', () => { fs.mkdirSync(RECEPTION(), { recursive: true }); return shell.openPath(RECEPTION()); });
