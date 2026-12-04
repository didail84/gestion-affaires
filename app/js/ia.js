/* Roseau Gestion — assistant IA : Gemini (application) ou Claude (page Claude) */
'use strict';
const IA = {
  async dispo() {
    if (Platform.bureau) return !!DB.d.reglages.cleGemini;
    try { return !!(window.claude && await window.claude.use('sample')); } catch (e) { return false; }
  },
  moteur() { return Platform.bureau ? 'Gemini' : 'Claude'; },
  /* prompt : texte ; fichier : {mime, b64} facultatif (photo ou PDF de facture) */
  async demander(prompt, { fichier, fichiers, json = false } = {}) {
    if (Platform.bureau) {
      if (!DB.d.reglages.cleGemini) throw new Error('Clé Gemini absente : collez-la dans Réglages › Intelligence artificielle.');
      const r = await window.roseau.gemini({ cle: DB.d.reglages.cleGemini, modele: DB.d.reglages.modeleGemini || 'gemini-2.5-flash', prompt, fichier, fichiers, json });
      if (r.erreur) throw new Error(r.erreur);
      return r.texte;
    }
    if (fichiers?.length) { const sample0 = window.claude && await window.claude.use('sample'); if (!sample0) throw new Error('L\'assistant n\'est pas disponible sur cette page.'); const lim = await sample0.limits?.(); if (!lim?.images) throw new Error('Lecture d\'image indisponible sur cette page.'); const blobs = fichiers.map(f => { const bin = atob(f.b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: f.mime }); }); return (await sample0(prompt, { modelTier: 'default', images: blobs })).text; }
    const sample = window.claude && await window.claude.use('sample');
    if (!sample) throw new Error('L\'assistant n\'est pas disponible sur cette page.');
    const opts = { modelTier: 'default' };
    if (fichier && fichier.mime.startsWith('image/')) {
      const lim = await sample.limits?.(); if (!lim?.images) throw new Error('Lecture d\'image indisponible sur cette page.');
      const bin = atob(fichier.b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      opts.images = [new Blob([u], { type: fichier.mime })];
    } else if (fichier) throw new Error('Sur la page Claude, seules les photos (JPG, PNG) peuvent être lues. Les PDF se lisent dans l\'application.');
    const r = await sample(prompt, opts);
    return r.text;
  },
  /* Image générée (photomontage) : application de bureau uniquement */
  async image(prompt, fichier) {
    if (!Platform.bureau) throw new Error('Le photomontage se fait dans l\'application de bureau (génération d\'images Gemini).');
    if (!DB.d.reglages.cleGemini) throw new Error('Clé Gemini absente : collez-la dans Réglages › Intelligence artificielle.');
    const r = await window.roseau.gemini({ cle: DB.d.reglages.cleGemini, modele: DB.d.reglages.modeleImage || 'gemini-2.5-flash-image', prompt, fichier, image: true });
    if (r.erreur) throw new Error(r.erreur + ' — vérifiez que votre clé autorise la génération d\'images (modèle ' + (DB.d.reglages.modeleImage || 'gemini-2.5-flash-image') + ').');
    if (!r.image) throw new Error('Gemini n\'a pas renvoyé d\'image. ' + (r.texte || ''));
    return r.image;
  },
  extraireJSON(t) {
    const m = String(t).replace(/```json|```/g, '').match(/[\[{][\s\S]*[\]}]/);
    if (!m) throw new Error('Réponse de l\'IA illisible.');
    return JSON.parse(m[0]);
  },
  /* Résumé des données pour répondre aux questions */
  contexte() {
    const aff = DB.d.affaires.map(a => { const b = bilanAffaire(a); return { numero: a.numero, nom: a.nom, client: nomDe('clients', a.clientId), statut: a.statut, type: a.type, vendu: r2(b.vendu), prevu: r2(b.prevu.total), realise: r2(b.reel.total), engage: r2(b.engage), avancement: r2(b.avancement), margeProjetee: r2(b.margeProjetee), facture: r2(b.facture), encaisse: r2(b.encaisse) }; });
    const fac = DB.d.factures.filter(f => f.statut !== 'Brouillon').map(f => ({ numero: f.numero, type: f.type, client: nomDe('clients', f.clientId), date: f.date, echeance: f.echeance, net: totauxFacture(f).net, reste: resteFacture(f), etat: etatPaiement(f) }));
    const dev = DB.d.devis.map(d => ({ numero: d.numero, affaire: nomDe('affaires', d.affaireId), statut: d.statut, date: d.date, ht: totauxDevis(d).ht, marge: r2(totauxDevis(d).tauxMarge) }));
    return JSON.stringify({ date: today(), entreprise: DB.d.entreprise.nom, affaires: aff, factures: fac, devis: dev, alertes: alertes().map(a => a.t).slice(0, 30) });
  }
};

function ouvrirAssistant(question) {
  modal({
    titre: 'Assistant ' + IA.moteur(), taille: 'wide',
    corps: `<p class="mut small">Posez une question sur vos affaires, devis, factures ou marges. Les réponses de l'IA sont des aides à la décision : vérifiez les chiffres importants.</p>
<div class="chips mb">${['Quels chantiers dépassent leur budget ?', 'Quelles factures relancer en priorité ?', 'Quelle est ma marge moyenne par type de chantier ?', 'Résume l\'état de mon carnet de commandes'].map(q => `<span class="chip" data-q="${esc(q)}">${esc(q)}</span>`).join('')}</div>
<textarea id="iaQ" placeholder="Votre question…">${esc(question || '')}</textarea><div class="actions mt"><button class="btn pri" id="iaGo">Demander</button><span class="mut small" id="iaEtat"></span></div><div class="ia-out mt" id="iaOut"></div>`,
    onOpen: el => {
      el.querySelectorAll('[data-q]').forEach(c => c.onclick = () => { el.querySelector('#iaQ').value = c.dataset.q; el.querySelector('#iaGo').click(); });
      el.querySelector('#iaGo').onclick = async () => {
        const q = el.querySelector('#iaQ').value.trim(); if (!q) return;
        const out = el.querySelector('#iaOut'); const st = el.querySelector('#iaEtat'); st.textContent = 'Réflexion en cours…'; out.textContent = '';
        try {
          const rep = await IA.demander(`Tu es l'assistant de gestion d'une entreprise de travaux (phyto-épuration, bassins, aménagements, bois). Réponds en français, de façon précise et concise, en t'appuyant uniquement sur les données ci-dessous (montants en euros HT sauf mention). Si une donnée manque, dis-le.\n\nDONNÉES :\n${IA.contexte()}\n\nQUESTION : ${q}`);
          out.textContent = rep; st.textContent = 'Réponse de ' + IA.moteur();
        } catch (e) { st.textContent = ''; out.textContent = e.message; }
      };
    }
  });
}
/* Devis assisté : description du chantier → lignes de la bibliothèque */
function devisAssiste(d, apres) {
  modal({
    titre: 'Préparer le devis avec l\'IA', taille: 'wide',
    corps: `<p class="mut small">Décrivez le chantier avec vos mots (dimensions, contraintes, prestations). L'IA propose des lignes prises dans votre bibliothèque d'ouvrages, avec des quantités <b>estimées</b> à contrôler.</p>
<textarea id="iaDesc" style="min-height:120px" placeholder="Ex. : filtre planté de roseaux pour 150 EH, deux étages de 225 m² chacun, terrain argileux, évacuation des déblais à 15 km, poste de relevage, accès difficile…"></textarea>
<div class="actions mt"><button class="btn pri" id="iaGo">Proposer les lignes</button><span class="mut small" id="iaEtat"></span></div><div id="iaRes" class="mt"></div>`,
    onOpen: (el, close) => {
      el.querySelector('#iaGo').onclick = async () => {
        const st = el.querySelector('#iaEtat'); st.textContent = 'Analyse en cours…';
        const biblio = DB.d.ouvrages.map(o => ({ code: o.code, designation: o.designation, unite: o.unite, famille: o.famille }));
        try {
          const rep = await IA.demander(`Tu es économiste de la construction spécialisé en phyto-épuration, bassins, génie végétal et aménagements extérieurs. À partir de la description, construis un devis en utilisant UNIQUEMENT les codes de la bibliothèque. Calcule les quantités de façon réaliste (cubatures, surfaces, pertes déjà gérées par la bibliothèque).
Réponds uniquement en JSON : {"lots":[{"titre":"...","lignes":[{"code":"...","qte":nombre,"justification":"calcul court"}]}],"manques":["prestations utiles absentes de la bibliothèque"]}
BIBLIOTHÈQUE : ${JSON.stringify(biblio)}
DESCRIPTION : ${el.querySelector('#iaDesc').value}`, { json: true });
          const res = IA.extraireJSON(rep); st.textContent = '';
          const html = (res.lots || []).map(lot => `<h3>${esc(lot.titre)}</h3><table class="t"><tbody>${(lot.lignes || []).map(l => { const o = DB.d.ouvrages.find(x => x.code === l.code); return `<tr><td class="mono">${esc(l.code)}</td><td>${o ? esc(o.designation) : '<span class="bad-t">Code inconnu (ignoré)</span>'}</td><td class="num">${fmtN(l.qte)} ${esc(o?.unite || '')}</td><td class="mut small">${esc(l.justification || '')}</td></tr>`; }).join('')}</tbody></table>`).join('');
          el.querySelector('#iaRes').innerHTML = `<div class="split mb"><span class="badge-ia">Estimation ${IA.moteur()}</span><span class="mut small">Quantités à vérifier avant envoi</span></div>${html}${(res.manques || []).length ? `<div class="alert warn mt">À ajouter à la main : ${esc(res.manques.join(' ; '))}</div>` : ''}<div class="actions mt"><button class="btn pri" id="iaIns">Insérer dans le devis</button></div>`;
          el.querySelector('#iaIns').onclick = () => {
            for (const lot of res.lots || []) {
              const lignes = (lot.lignes || []).map(l => { const o = DB.d.ouvrages.find(x => x.code === l.code); if (!o) return null; const li = ligneDepuisOuvrage(o, r2(num(l.qte))); li.ia = true; li.noteIA = l.justification || ''; return li; }).filter(Boolean);
              if (lignes.length) d.lots.push({ id: uid(), titre: lot.titre, lignes });
            }
            DB.upd('devis', d, 'devis (IA)'); close(); apres?.(); toast('Lignes insérées : contrôlez les quantités marquées « IA »', 'ok');
          };
        } catch (e) { st.textContent = e.message; }
      };
    }
  });
}
/* Lecture d'une facture fournisseur (photo ou PDF) */
async function lireFactureFournisseur() {
  const f = await Platform.openFile('image/*,application/pdf'); if (!f) return null;
  const data = await readFileB64(f); const b64 = data.split(',')[1]; const mime = f.type || 'application/pdf';
  const rep = await IA.demander(`Lis cette facture fournisseur française et réponds uniquement en JSON : {"fournisseur":"","numero":"","date":"AAAA-MM-JJ","echeance":"AAAA-MM-JJ ou vide","montantHT":nombre,"tauxTVA":nombre,"montantTTC":nombre,"categorie":"Matériaux|Location matériel|Sous-traitance|Transport|Divers","lignes":[{"designation":"","qte":nombre,"pu":nombre}]}`, { fichier: { mime, b64 }, json: true });
  return { ...IA.extraireJSON(rep), fichier: { nom: f.name, data } };
}
