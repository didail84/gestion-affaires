/* Roseau Gestion — banc d'essai du moteur de calcul (npm test).
   Charge core.js, calc.js et devis-global.js sans écran, puis vérifie des devis recalculés à la main,
   les prix lissés, les distances, et 300 devis tirés au hasard. Un seul cas faux = code de sortie 1.
   ROSEAU_FAUX=1 fausse volontairement un cas pour vérifier que le banc le détecte. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = {console, Intl, Math, Date, JSON, Number, String, Object, Array, Set, Map, isFinite, parseFloat, crypto: globalThis.crypto, TextEncoder, setTimeout, clearTimeout};
ctx.window = ctx; ctx.document = {querySelector: () => null, querySelectorAll: () => []}; ctx.localStorage = {getItem: () => null, setItem() {}};
vm.createContext(ctx);
for (const f of ['core.js', 'calc.js', 'devis-global.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', f), 'utf8'), ctx, {filename: f});
const run = (code) => vm.runInContext(code, ctx);
run('DB.d = DB.completer(DB.vide()); DB.commit = () => {};');

let ok = 0, ko = 0; const echecs = [];
const cas = (nom, cond, detail) => { if (cond) ok++; else { ko++; echecs.push(nom + (detail !== undefined ? ' → obtenu ' + JSON.stringify(detail) : '')); } };
const egal = (nom, a, b) => cas(nom, JSON.stringify(a) === JSON.stringify(b), a);
const proche = (nom, a, b, tol) => cas(nom, Math.abs(a - b) <= Math.abs(b) * tol, a);

/* Devis calculé à la main (frais chantier 8 %, frais généraux 15 %, bénéfice 10 % → coefficient 1,3662)
   L1 bâche 120 m² : déboursé 9,80 × 1,10 + 0,05 h × 42 = 12,88 → PU 17,60 → 2 112,00
   L2 plantes 30 u (TVA 10 %) : 4,20 + 0,25 × 42 = 14,70 → PU 20,08 → 602,40
   L3 pompe, prix imposé 890,00 (déboursé 520,00)
   HT 3 604,40 ; TVA 20 % 600,40 + 10 % 60,24 ; TTC 4 265,04 ; déboursé 2 506,60 ; marge 1 097,80 */
const devis = (remise) => ({fc: 8, fg: 15, benef: 10, remise, lots: [
  {id: 'l1', titre: 'Étanchéité', lignes: [
    {id: 'a', type: 'ouvrage', qte: 120, tva: 20, composants: [{type: 'article', pu: 9.80, puFixe: true, qte: 1, perte: 10}, {type: 'mo', pu: 42, qte: 0.05}]},
    {id: 't', type: 'texte', designation: 'commentaire'}]},
  {id: 'l2', titre: 'Plantations', lignes: [
    {id: 'b', type: 'ouvrage', qte: 30, tva: 10, composants: [{type: 'article', pu: 4.20, puFixe: true, qte: 1}, {type: 'mo', pu: 42, qte: 0.25}]},
    {id: 'c', type: 'ouvrage', qte: 1, tva: 20, prixManuel: true, puHT: 890, composants: [{type: 'article', pu: 520, puFixe: true, qte: 1}]}]}]});
ctx.__d = devis(0);
const t = run('totauxDevis(__d)');
egal('B1 prix unitaires', [t.lignes.a.pu, t.lignes.b.pu, t.lignes.c.pu], [17.60, 20.08, 890]);
egal('B2 total HT', t.ht, 3604.40);
egal('B3 TVA par taux', [t.tva[20], t.tva[10]], [{base: 3002, montant: 600.40}, {base: 602.40, montant: 60.24}]);
egal('B4 TTC', t.ttc, 4265.04);
proche('B5 déboursé sec', t.ds.total, 2506.60, 1e-9);
proche('B6 marge', t.marge, 1097.80, 1e-9);
egal('B7 lots', t.lots.map(l => [l.titre, l.ht]), [['Étanchéité', 2112], ['Plantations', 1492.40]]);
/* Remise 5 % : 180,22 ; HT 3 424,18 ; bases 2 851,90 et 572,28 ; TVA 570,38 + 57,23 ; TTC 4 051,79 */
ctx.__d = devis(5);
const t5 = run('totauxDevis(__d)');
egal('B8 remise 5 %', [t5.remise, t5.ht, t5.tva[20].base, t5.tva[10].base, t5.totalTVA, t5.ttc], [180.22, 3424.18, 2851.90, 572.28, 627.61, process.env.ROSEAU_FAUX === '1' ? 4051.80 : 4051.79]);

/* Prix lissé : relevés 10 € (1 mois, poids 12) et 9 € (6 mois, poids 6) → 9,6667 ; +3 %/an sur 182 jours → 9,81 */
const pl = run(`DG.prixLisse([{date:'2026-11-01',prix:10},{date:'2026-06-01',prix:9},{date:'2025-01-01',prix:8}], {aujourdhui:'2026-12-01', hausse:3, dateTravaux:'2027-06-01'})`);
egal('A1 prix lissé et projeté', [pl.base, pl.prix, pl.recents], [9.6667, 9.81, 2]);
egal('A2 seulement un vieux relevé', run(`DG.prixLisse([{date:'2023-01-01',prix:7}],{aujourdhui:'2026-12-01'}).prix`), 7);
proche('A3 Paris–Marseille ≈ 661 km', run('DG.distanceKm({lat:48.8566,lon:2.3522},{lat:43.2965,lon:5.3698})'), 661, 0.01);
proche('A4 Paris–Lyon ≈ 392 km', run('DG.distanceKm({lat:48.8566,lon:2.3522},{lat:45.7640,lon:4.8357})'), 392, 0.01);
const cl = run(`DG.classer([{nom:'Marseille',categorie:'Bâches',lat:43.2965,lon:5.3698,delai:2},{nom:'Avignon',categorie:'bâches et géotextiles',lat:43.9493,lon:4.8055,delai:5},{nom:'Bois',categorie:'Bois',lat:43.88,lon:5.40}], 'bâches', {lat:43.8764,lon:5.3964}, {euroParKm:0.6})`);
egal('A5 fournisseurs classés (Apt)', cl.map(x => x.f.nom), ['Avignon', 'Marseille']);
cas('A6 transport aller-retour', Math.abs(cl[0].transport - cl[0].distance * 2 * 0.6) < 0.02, cl[0]);

/* 300 devis au hasard : les totaux se recoupent toujours */
let graine = 11; const h = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
let pb = 0;
for (let i = 0; i < 300; i++) {
  const lots = [];
  for (let k = 0; k < 1 + Math.floor(h() * 4); k++) {
    const lignes = [];
    for (let j = 0; j < 1 + Math.floor(h() * 8); j++) lignes.push({id: `x${k}_${j}`, type: 'ouvrage', qte: Math.round(h() * 300 * 100) / 100, tva: [20, 10, 5.5][Math.floor(h() * 3)],
      prixManuel: h() < 0.15, puHT: Math.round(h() * 800 * 100) / 100, composants: [{type: 'article', pu: Math.round(h() * 200 * 100) / 100, puFixe: true, qte: Math.round(h() * 3 * 100) / 100, perte: Math.floor(h() * 15)}, {type: 'mo', pu: 30 + Math.floor(h() * 25), qte: Math.round(h() * 2 * 100) / 100}]});
    lots.push({id: 'L' + k, titre: 'Lot ' + k, lignes});
  }
  ctx.__d = {fc: Math.floor(h() * 12), fg: Math.floor(h() * 20), benef: Math.floor(h() * 15), remise: Math.floor(h() * 12), lots};
  const r = run('totauxDevis(__d)');
  const bases = Object.values(r.tva).reduce((s, x) => s + x.base, 0), montants = Object.values(r.tva).reduce((s, x) => s + x.montant, 0);
  const lotsHT = r.lots.reduce((s, l) => s + l.ht, 0);
  if (Math.abs(bases - r.ht) > 0.005 || Math.abs(montants - r.totalTVA) > 0.005 || Math.abs(r.ht + r.totalTVA - r.ttc) > 0.005 || Math.abs(lotsHT - r.brutHT) > 0.005) { pb++; if (pb < 4) echecs.push('C devis n° ' + i + ' : bases ' + bases.toFixed(2) + ' / HT ' + r.ht); }
}
cas('C1 300 devis au hasard : bases de TVA = HT, TTC = HT + TVA, somme des lots = HT brut', pb === 0, pb + ' devis incohérents');

const res = {ok: ko === 0, logiciel: 'Roseau Gestion', reussis: ok, echecs: ko, details: echecs, date: new Date().toISOString()};
fs.writeFileSync(path.join(__dirname, '..', 'controle-qualite.json'), JSON.stringify(res, null, 2));
console.log((ko ? '❌' : '✅') + ' Banc d’essai Roseau Gestion : ' + ok + ' cas justes, ' + ko + ' faux');
echecs.forEach(e => console.log('   ✗ ' + e));
process.exit(ko ? 1 : 0);
