// Pont sécurisé entre l'interface et le système
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('roseau', {
  load: () => ipcRenderer.invoke('load'),
  save: json => ipcRenderer.invoke('save', json),
  saveFile: (nom, contenu) => ipcRenderer.invoke('saveFile', nom, contenu),
  pdf: (html, nom) => ipcRenderer.invoke('pdf', html, nom),
  gemini: params => ipcRenderer.invoke('gemini', params),
  checkUpdate: (depot, version) => ipcRenderer.invoke('checkUpdate', depot, version),
  openExternal: url => ipcRenderer.invoke('openExternal', url),
  openDataDir: () => ipcRenderer.invoke('openDataDir'),
  info: () => ipcRenderer.invoke('info'),
  choisirDossier: titre => ipcRenderer.invoke('choisirDossier', titre),
  copieNAS: (nas, json) => ipcRenderer.invoke('copieNAS', nas, json),
  preparerEmail: params => ipcRenderer.invoke('preparerEmail', params),
  geo: (url, format) => ipcRenderer.invoke('geo', url, format),
  pointageScan: opts => ipcRenderer.invoke('pointageScan', opts),
  pointageRanger: (chemin, mois) => ipcRenderer.invoke('pointageRanger', chemin, mois),
  pointageOuvrir: () => ipcRenderer.invoke('pointageOuvrir')
});

/* Socle 2.0 : base commune, liens entre logiciels, sauvegardes du socle */

contextBridge.exposeInMainWorld('socleDisque', {
  electron: true,
  listerSauvegardes: (l) => ipcRenderer.invoke('socle:listerSauvegardes', l),
  ecrireSauvegarde: (l, f, t, m) => ipcRenderer.invoke('socle:ecrireSauvegarde', l, f, t, m),
  lireSauvegarde: (l, id) => ipcRenderer.invoke('socle:lireSauvegarde', l, id),
  supprimerSauvegarde: (l, id) => ipcRenderer.invoke('socle:supprimerSauvegarde', l, id),
  copierVers: (d, l, f, t) => ipcRenderer.invoke('socle:copierVers', d, l, f, t),
  choisirDossier: () => ipcRenderer.invoke('socle:choisirDossier'),
  lireBase: () => ipcRenderer.invoke('socle:lireBase'),
  ecrireBase: (t) => ipcRenderer.invoke('socle:ecrireBase', t),
  enregistrerSous: (n, c) => ipcRenderer.invoke('socle:enregistrerSous', n, c),
  ouvrirExterne: (u) => ipcRenderer.invoke('socle:ouvrirExterne', u),
  notifier: (t, x) => ipcRenderer.invoke('socle:notifier', t, x),
  ouvrirLien: (u) => ipcRenderer.invoke('socle:ouvrirLien', u),
  surLien: (fn) => ipcRenderer.on('socle:lien', (e, url) => fn(url))
});
