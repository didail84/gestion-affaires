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
