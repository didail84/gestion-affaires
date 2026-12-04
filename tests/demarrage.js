'use strict';
/* « electron . --banc-essai » : ouvre Roseau Gestion dans une fenêtre cachée, avec un dossier de données
   temporaire et vide, et vérifie que l'interface démarre sans erreur (code 0), sinon code 1. */
module.exports = function demarrage(win, app) {
  const erreurs = [];
  win.webContents.on('console-message', (ev) => { const lvl = ev.level, msg = ev.message; if (lvl === 3 || lvl === 'error') erreurs.push(String(msg).slice(0, 300)); });
  win.webContents.once('did-finish-load', async () => {
    await new Promise((r) => setTimeout(r, 4000));
    let etat = {};
    try { etat = await win.webContents.executeJavaScript('({nav: document.querySelectorAll("#nav a, #nav button, #nav [data-k]").length, vue: (document.querySelector("#view")||{}).innerHTML ? document.querySelector("#view").innerHTML.length : 0, socle: !!(window.Socle && Socle.pret), dg: typeof DG === "object"})'); } catch (e) { erreurs.push(String(e)); }
    const bloquantes = erreurs.filter((m) => /Uncaught|is not defined|is not a function|Cannot read prop/i.test(m));
    const ok = !bloquantes.length && etat.socle && etat.dg;
    console.log((ok ? '✔' : '✘') + ' Démarrage de Roseau Gestion ' + app.getVersion() + ' : ' + JSON.stringify(etat));
    bloquantes.forEach((m) => console.log('  ✘ ' + m));
    setTimeout(() => app.exit(ok ? 0 : 1), 50);
  });
};
