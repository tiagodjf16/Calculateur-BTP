<script id="acces-js">
/* =====================================================================
   ACCÈS DES COACHS : chaque coach est rattaché à ses équipes et ne voit que ses joueurs et ses équipes
   - un coach sans équipe ne voit plus toutes les équipes du club (ce que faisait l'application) : aucune,
     avec un message pour demander au bureau de lui en attribuer une ; à l'accueil, « Tes équipes : … » ;
   - onglets d'un coach : « Foot animation » seulement pour l'école de foot (et seulement ses catégories),
     « Vétérans » seulement pour l'équipe vétérans, « Stages » (coordonnées des familles) seulement si le bureau
     le coche pour lui ; un onglet que le bureau a coché pour ce coach reste ouvert ;
   - Effectifs : l'import du fichier Footclubs (il range les licences dans toutes les équipes du club) est réservé au bureau ;
   - Accès et rôles : les coachs sans équipe sont signalés ; créer un coach demande son équipe ;
   - une compo porte le nom de son équipe (U15 · 2) : éditeur, liste des compos, page publique des compos (un choix par équipe) ;
   - « Mes joueurs » : dans Effectifs, chaque équipe de la catégorie choisit ses joueurs parmi ceux de la catégorie (enregistré
     sur chaque joueur, champ sousEquipe) ; ses créneaux d'entraînement sont les siens (entrainements/u15-2) ; seuls ses joueurs
     voient ses entraînements et ses matchs dans leur espace, et seuls eux sont comptés dans ses présences ; dans les compos,
     ils viennent en premier ;
   - catégories à plusieurs équipes (U13 · D1 à D4, U15 · R2, 2 et 3, U17 · D2 et 2) : le bureau peut cocher l'équipe du coach ;
     il voit alors tous les joueurs de la catégorie (effectif, entraînements, licences), mais seulement les matchs et les
     compos de son équipe (accueil, Compos, Entraînements).
   Le filtrage se fait à l'écran : pour que le serveur ne transmette à un coach que les données de ses équipes,
   il faut aussi modifier le dossier api du serveur.
   Ajouté sans modifier le script de l'application (quelques lignes de l'application appellent ACCES_COACH).
   ===================================================================== */
(function(){
  "use strict";
  if (typeof S === "undefined" || typeof ONGLETS === "undefined") return;
  const H = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dire = (t, err) => { try { toast(t, err); } catch(e){} };
  const OPT = ["stages"];                                                    // à cocher un par un par le bureau
  const ROLES_COACH = ["entraineur", "joueur_entraineur"];
  const EQUIPE_TABS = ["compos", "entrainements", "effectifs", "suivi-licences", "animation", "veterans"];
  const estEcoleTout = n => /^\s*u\s?6\s*(à|a|-)\s*u\s?11\s*$/i.test(String(n || ""));
  const estVet = n => /v[ée]t[ée]ran/i.test(String(n || ""));
  const coachSeul = () => { try { return !S.ui.apercu && !S.editeur && !!peutCoacher() && !peutBureau(); } catch(e){ return false; } };
  const mesEq = () => { try { return equipesAutorisees() || []; } catch(e){ return []; } };
  const toutes = () => { try { return toutesEquipes() || []; } catch(e){ return []; } };
  const sansEquipe = () => coachSeul() && toutes().length > 0 && (S.matchs || []).length > 0 && !mesEq().length;
  const TOUTES_CATS = typeof CATS_AN !== "undefined" && Array.isArray(CATS_AN) ? CATS_AN.slice() : [];
  const catsDe = eqs => TOUTES_CATS.filter(([c]) => eqs.some(e => estEcoleTout(e) || c === e || c.startsWith(e + " ")));
  const coche = (p, k) => !!(p && Array.isArray(p.onglets) && p.onglets.length && p.onglets.includes(k));
  /* les équipes d'une catégorie qui en a plusieurs (U13 · D1…, U15 · R2, U15 · 2…), d'après les matchs de championnat */
  const eqDeM = m => { try { return eqDe(m); } catch(e){ return (m && m.equipe) || ""; } };
  const rangSous = n => { const t = String(n); let x;
    if ((x = t.match(/·\s*R(\d)/i))) return +x[1]; if ((x = t.match(/·\s*D(\d)/i))) return 10 + +x[1]; if ((x = t.match(/·\s*(\d+)\s*$/))) return 20 + +x[1]; return 50; };
  let memoSous = null, memoListe = null;
  const sousEquipes = () => {
    const l = S.matchs || [];
    if (memoSous && memoListe === l) return memoSous;
    let ch = l; try { ch = matchsAvecEquipe(l); } catch(e){}
    const map = new Map();
    ch.forEach(m => { if (!m || /^(vet|pl|fal)-/.test(String(m.id || ""))) return; const d = eqDeM(m); if (!d || d === m.equipe) return;
      if (!map.has(m.equipe)) map.set(m.equipe, new Set()); map.get(m.equipe).add(d); });
    memoSous = new Map([...map].filter(([, x]) => x.size > 1).map(([c, x]) => [c, [...x].sort((a, b) => rangSous(a) - rangSous(b) || a.localeCompare(b))]));
    memoListe = l;
    return memoSous;
  };
  const categorieDe = n => { for (const [c, l] of sousEquipes()) if (l.includes(n)) return c; return n; };
  const estSous = n => categorieDe(n) !== n;
  /* ce que le bureau a coché pour ce coach (équipes ou catégories) */
  const mesChoix = () => { let q = null; try { q = mesPerms(); } catch(e){} return q && Array.isArray(q.equipes) ? q.equipes : []; };
  /* un match est-il celui de son équipe ? (coach rattaché à une équipe d'une catégorie qui en a plusieurs) */
  const matchPermis = m => {
    if (!m || !coachSeul()) return true;
    const l = mesChoix(), cat = m.equipe, subs = l.filter(n => estSous(n) && categorieDe(n) === cat);
    if (!subs.length || l.includes(cat)) return true;
    const d = eqDeM(m);
    return d === cat || subs.includes(d);                                       // un match sans équipe précisée : toute la catégorie
  };
  /* un compte de coach (pas du bureau) et les équipes qu'il gère, comme les calcule l'application */
  const roleDe = c => { try { return roleAffiche(c) || c.role || ""; } catch(e){ return c.role || ""; } };
  const estCoachCompte = c => { const r = roleDe(c); return /entraineur/.test(r) && !/bureau/.test(r); };
  const equipesDuCompte = c => {
    let q = null; try { q = permsDe(c.id); } catch(e){}
    const t = toutes(), l = q && Array.isArray(q.equipes) && q.equipes.length ? [...new Set(q.equipes.map(categorieDe))].filter(n => t.includes(n)) : [];
    return l.length ? l : (c.equipe && t.includes(c.equipe) ? [c.equipe] : []);
  };

  /* les onglets qu'un compte de coach verra vraiment (mêmes règles que ACCES_COACH.onglets) */
  const ongletsDuCompte = c => {
    let q = null; try { q = permsDe(c.id); } catch(e){}
    const ch = q && Array.isArray(q.onglets) && q.onglets.length ? q.onglets : null, eqs = equipesDuCompte(c);
    return ONGLETS.filter(o => o[2] === "entraineur").filter(o => {
      const k = o[0];
      if (ch && k !== "tableau" && !ch.includes(k)) return false;
      if (OPT.includes(k)) return !!(ch && ch.includes(k));
      if (k === "animation") return !!(ch && ch.includes(k)) || catsDe(eqs).length > 0;
      if (k === "veterans") return !!(ch && ch.includes(k)) || eqs.some(estVet);
      return true;
    });
  };
  const nomOng = k => { try { return nomOnglet(k); } catch(e){ return k; } };

  /* le nom d'équipe d'une compo : l'équipe de son match (U15 · 2), sinon celui enregistré avec la compo, sinon la catégorie */
  const nomEquipeCompo = c => {
    if (!c) return "";
    const m = c.matchId ? (S.matchs || []).find(x => x.id === c.matchId) : null;
    if (m){ const d = eqDeM(m); if (d && d !== m.equipe && categorieDe(d) === c.equipe) return d; }
    return (c.equipeNom && categorieDe(c.equipeNom) === c.equipe) ? c.equipeNom : (c.equipe || "");
  };

  window.ACCES_COACH = {
    optIn: OPT,
    coachSeul,
    categorieDe,
    matchPermis,
    sousEquipes,
    nomEquipeCompo,
    /* les onglets à cocher un par un, pour le compte dont la fenêtre « Accès » est ouverte */
    optInPour(id){ const c = (S.comptes || []).find(x => String(x.id) === String(id)); return c && c.role !== "bureau" ? OPT : []; },
    /* appelé par ongletsVisibles() : les onglets d'un coach suivent ses équipes */
    onglets(l, p){
      if (!coachSeul()) return l;
      const eqs = mesEq();
      return l.filter(o => {
        const k = o[0];
        if (OPT.includes(k)) return coche(p, k);
        if (k === "animation") return coche(p, k) || catsDe(eqs).length > 0;
        if (k === "veterans") return coche(p, k) || eqs.some(estVet);
        return true;
      });
    },
  };

  /* Foot animation : un éducateur ne voit que les catégories de ses équipes (le temps de dessiner l'onglet) */
  if (typeof window.panAnimation === "function" && TOUTES_CATS.length){
    const avantAn = window.panAnimation;
    window.panAnimation = function(){
      if (!coachSeul()) return avantAn.apply(this, arguments);
      const l = catsDe(mesEq());
      if (!l.length) return avantAn.apply(this, arguments);                // ouvert à la main par le bureau : toutes les catégories
      CATS_AN.splice(0, CATS_AN.length, ...l);
      try { return avantAn.apply(this, arguments); } finally { CATS_AN.splice(0, CATS_AN.length, ...TOUTES_CATS); }
    };
  }

  /* Compos : les compos des matchs de son équipe ; Entraînements : les matchs de son équipe (les séances : toute la catégorie) */
  const compoPermise = c => { if (!c || !c.matchId) return true; const m = (S.matchs || []).find(x => x.id === c.matchId); return !m || matchPermis(m); };
  if (typeof window.panCompos === "function" && typeof ONG !== "undefined"){
    const avantCo = window.panCompos;
    window.panCompos = function(){
      const h = avantCo.apply(this, arguments);
      if (!coachSeul() || !mesChoix().some(estSous)) return h;
      return ONG.transformer(h, r => {
        r.querySelectorAll("[data-c]").forEach(a => { const c = (S.compos || []).find(x => x && x.id === a.dataset.c); if (c && !compoPermise(c)) a.remove(); });
        const reste = [...r.querySelectorAll("[data-c]")].map(a => (S.compos || []).find(x => x && x.id === a.dataset.c)).filter(Boolean);
        r.querySelectorAll('[data-a="compo-filtre"]').forEach(b => { const sp = b.querySelector("span"); if (sp) sp.textContent = String(b.dataset.k ? reste.filter(c => c.equipe === b.dataset.k).length : reste.length); });
      });
    };
  }
  if (typeof window.panEntrainements === "function" && typeof ONG !== "undefined"){
    const avantEn = window.panEntrainements;
    window.panEntrainements = function(){
      const h = avantEn.apply(this, arguments);
      if (!coachSeul() || !mesChoix().some(estSous)) return h;
      return ONG.transformer(h, r => { r.querySelectorAll("[data-pres-m]").forEach(a => { const m = (S.matchs || []).find(x => x.id === a.dataset.presM); if (m && !matchPermis(m)) a.remove(); }); });
    };
  }

  /* une compo commence avec l'équipe du coach (U15 · 2) ; l'éditeur l'affiche ; elle est enregistrée avec la compo */
  if (typeof window.nouvelleCompo === "function"){
    const avantNC = window.nouvelleCompo;
    window.nouvelleCompo = function(){
      const c = avantNC.apply(this, arguments);
      try { if (c){ const l = mesChoix().filter(n => estSous(n) && categorieDe(n) === c.equipe); if (l.length === 1) c.equipeNom = l[0]; } } catch(e){}   // coach ou bureau : l'équipe qui lui est cochée
      return c;
    };
  }
  if (typeof window.enregistrerCompo === "function"){
    const avantEC = window.enregistrerCompo;
    window.enregistrerCompo = function(){
      try { const c = S.ui.compo; if (c){ const n = nomEquipeCompo(c); if (n && n !== c.equipe) c.equipeNom = n; else delete c.equipeNom; } } catch(e){}
      return avantEC.apply(this, arguments);
    };
  }
  const nommerEditeur = h => {
    const c = S.ui.compo, n = nomEquipeCompo(c);
    if (!c || !n || n === c.equipe || typeof ONG === "undefined") return h;
    return ONG.transformer(h, r => {
      r.querySelectorAll('select[data-c="equipe"] option').forEach(o => { if (o.value === c.equipe || (!o.value && o.textContent.trim() === c.equipe)) o.textContent = n; });
      const t = r.querySelector(".mb-tete > b"); if (t && t.textContent.trim() === c.equipe) t.textContent = n;
    });
  };
  ["panCompoEditeur", "panCompoMobile"].forEach(k => {
    if (typeof window[k] !== "function") return;
    const avant = window[k];
    window[k] = function(){ const h = avant.apply(this, arguments); try { return nommerEditeur(h); } catch(e){ return h; } };
  });

  /* =====================================================================
     MES JOUEURS : les joueurs d'une équipe de la catégorie (U15 · 2), choisis parmi ceux de la catégorie
     Enregistré sur chaque joueur de l'effectif (champ « sousEquipe »). Ses entraînements (créneaux de l'équipe) et ses
     présences ne concernent qu'eux ; dans les compos, ils viennent en premier.
     ===================================================================== */
  const cleNomA = n => { try { return slug(n).split("-").filter(Boolean).sort().join("-"); } catch(e){ return String(n || "").toLowerCase(); } };
  const effCat = cat => { try { return effectifDe(cat) || []; } catch(e){ return []; } };
  /* les équipes de la catégorie qu'il peut gérer : un coach, les siennes ; le bureau, toutes */
  const sousDispo = cat => { const subs = sousEquipes().get(cat) || []; if (!coachSeul()) return subs; const l = mesChoix(); return l.includes(cat) ? subs : subs.filter(n => l.includes(n)); };
  const categorieEntiere = cat => !coachSeul() || mesChoix().includes(cat) || !mesChoix().some(n => estSous(n) && categorieDe(n) === cat);
  /* l'équipe de la catégorie sur laquelle il travaille (Entraînements) : la sienne, ou celle choisie ; sinon toute la catégorie */
  const sousActive = () => {
    const cat = S.ui.eq, l = sousDispo(cat); if (!l.length) return "";
    if (S.ui.sousEq && l.includes(S.ui.sousEq)) return S.ui.sousEq;
    return categorieEntiere(cat) ? "" : l[0];
  };
  const vueEffectifs = () => { const l = sousDispo(S.ui.eq); if (!l.length || S.ui.sousEq === "*") return ""; return sousActive(); };
  const rosterDe = sous => effCat(categorieDe(sous)).filter(j => j && j.sousEquipe === sous);
  /* les joueurs d'une équipe : ceux choisis pour elle (sinon, tant qu'il n'y en a pas, toute la catégorie) */
  const joueursDe = eq => { if (estSous(eq)){ const r = rosterDe(eq); return r.length ? r : effCat(categorieDe(eq)); } return effCat(eq); };
  const eqEntrainement = () => sousActive() || S.ui.eq;
  /* l'équipe d'un joueur de la catégorie (U15 · 2), d'après son nom */
  const sousDuJoueur = (cat, nom) => { if (!cat || !nom) return ""; const k = cleNomA(nom), j = effCat(cat).find(x => x && cleNomA(x.nom) === k);
    return j && j.sousEquipe && categorieDe(j.sousEquipe) === cat ? j.sousEquipe : ""; };
  /* les créneaux d'entraînement qu'il suit : ceux de son équipe s'il y en a, sinon ceux de la catégorie */
  const entDe = (cat, sous) => { try { return sous && (creneauxDe(sous) || []).length ? sous : cat; } catch(e){ return cat; } };
  Object.assign(window.ACCES_COACH, { sousActive, eqEntrainement, joueursDe, rosterDe, sousDuJoueur, entDe });

  /* enregistrer : ajouter ou retirer des joueurs de l'équipe (chaque document d'effectif touché est écrit une fois) */
  async function enregistrerRoster(sous, ajouts, retraits){
    const cat = categorieDe(sous), parDoc = new Map();
    const touche = (id, val) => {
      let d = null; try { d = docDuJoueur(cat, id); } catch(e){} if (!d || !d.cle) return;
      if (!parDoc.has(d.cle)){ const o = (S.effectifs || {})[d.cle] || { equipe: d.equipe, joueurs: d.joueurs }; parDoc.set(d.cle, { ...o, joueurs: [...(o.joueurs || [])] }); }
      const doc = parDoc.get(d.cle);
      doc.joueurs = doc.joueurs.map(j => { if (!j || j.id !== id) return j; const x = { ...j }; if (val) x.sousEquipe = val; else delete x.sousEquipe; return x; });
    };
    ajouts.forEach(id => touche(id, sous)); retraits.forEach(id => touche(id, ""));
    for (const [cle, doc] of parDoc){
      const ok = await ecrire(() => S.db.doc("effectifs/" + cle).set(doc));
      if (!ok) return false;
      S.effectifs = { ...(S.effectifs || {}), [cle]: doc };
    }
    return true;
  }

  /* Effectifs : « Toute la catégorie » ou « Mes joueurs » d'une équipe */
  const choisis = () => (S.ui.acChoix = S.ui.acChoix || {});
  function vueRoster(sous){
    const cat = categorieDe(sous), tous = effCat(cat).filter(j => j && j.nom).sort((a, b) => String(a.nom).localeCompare(String(b.nom)));
    const mien = tous.filter(j => j.sousEquipe === sous), autres = tous.filter(j => j.sousEquipe !== sous), ch = choisis();
    const ini = n => H(String(n || "?").split(/\s+/).filter(Boolean).map(x => x[0]).join("").slice(0, 2).toUpperCase());
    return `<section class="ac-roster" data-ac-sous="${H(sous)}">
      <h3 class="ong-titre">Mes joueurs · ${H(sous)}<span class="ong-nb">${mien.length}</span></h3>
      <p class="ac-roster-txt">Ce sont eux qui voient les entraînements de ${H(sous)} dans leur espace, eux que suivent tes présences, et eux que tu retrouves en premier pour tes convocations. Tu peux en retirer ou en ajouter quand tu veux.</p>
      ${mien.length ? `<div class="ac-roster-l">${mien.map(j => `<div class="ac-roster-j"><span class="ac-av" aria-hidden="true">${ini(j.nom)}</span><b>${H(j.nom)}</b>
          <button type="button" class="ac-retirer" data-ac-retirer="${H(j.id)}" aria-label="Retirer ${H(j.nom)} de ${H(sous)}">Retirer</button></div>`).join("")}</div>`
        : `<p class="ac-roster-vide">Aucun joueur pour l'instant : coche tes joueurs ci-dessous, puis touche « Ajouter ».</p>`}
      <details class="ac-roster-ajout" ${mien.length ? "" : "open"} data-ac-ajout>
        <summary>+ Ajouter des joueurs de ${H(cat)}</summary>
        <input type="search" class="eff-cherche" placeholder="🔍 Rechercher un nom" data-ac-cherche>
        <div class="ac-roster-choix">${autres.map(j => `<label class="ac-choix"><input type="checkbox" data-ac-choix="${H(j.id)}" ${ch[j.id] ? "checked" : ""}>
            <span>${H(j.nom)}</span>${j.sousEquipe ? `<small>${H(j.sousEquipe)}</small>` : ""}</label>`).join("") || `<p class="quoi">Tous les joueurs de ${H(cat)} sont déjà dans ${H(sous)}.</p>`}</div>
        <div class="btns"><button type="button" class="btn bleu" data-ac-ajouter>Ajouter les joueurs cochés</button></div>
      </details>
    </section>`;
  }
  if (typeof window.panEffectifs === "function" && typeof ONG !== "undefined"){
    const avantR = window.panEffectifs;
    window.panEffectifs = function(){
      const h = avantR.apply(this, arguments);
      try {
        const cat = S.ui.eq, subs = sousDispo(cat); if (!subs.length) return h;
        const vue = vueEffectifs(), n = s => rosterDe(s).length;
        return ONG.transformer(h, r => {
          const barre = r.querySelector(".eqb"); if (!barre) return;
          const onglets = `<div class="ac-vues" role="tablist" aria-label="Joueurs">
            <button type="button" role="tab" class="ac-vue ${vue ? "" : "on"}" aria-selected="${!vue}" data-ac-vue="*">Toute la catégorie ${H(cat)}<span>${effCat(cat).length}</span></button>
            ${subs.map(s => `<button type="button" role="tab" class="ac-vue ${vue === s ? "on" : ""}" aria-selected="${vue === s}" data-ac-vue="${H(s)}">${H(s)} · mes joueurs<span>${n(s)}</span></button>`).join("")}</div>`;
          barre.insertAdjacentHTML("afterend", onglets);
          if (!vue) return;
          // l'onglet « Mes joueurs » : à la place de la liste de toute la catégorie
          [...r.querySelectorAll(".ong-eff-tete, .effl, .eff-vide, .ong-vide, details.pli")].forEach(x => { if (!x.closest(".ac-roster")) x.remove(); });
          r.querySelector(".ac-vues").insertAdjacentHTML("afterend", vueRoster(vue));
        });
      } catch(e){ return h; }
    };
  }
  document.addEventListener("click", async ev => {
    const t = ev.target && ev.target.closest ? ev.target : null; if (!t) return;
    const v = t.closest("[data-ac-vue]");
    if (v){ S.ui.sousEq = v.dataset.acVue; S.ui.acChoix = {}; try { rendrePanneau(); } catch(e){} return; }
    const x = t.closest("[data-ac-retirer]");
    if (x){
      const z = x.closest("[data-ac-sous]"), sous = z && z.dataset.acSous; if (!sous) return;
      x.disabled = true;
      const j = rosterDe(sous).find(y => y.id === x.dataset.acRetirer);
      if (await enregistrerRoster(sous, [], [x.dataset.acRetirer])) dire(`${j ? j.nom : "Joueur"} retiré de ${sous}.`);
      try { rendrePanneau(); } catch(e){}
      return;
    }
    const a = t.closest("[data-ac-ajouter]");
    if (a){
      const z = a.closest("[data-ac-sous]"), sous = z && z.dataset.acSous; if (!sous) return;
      const ids = Object.keys(choisis()).filter(k => choisis()[k]);
      if (!ids.length){ dire("Coche d'abord les joueurs à ajouter.", true); return; }
      const tous = effCat(categorieDe(sous)), ailleurs = tous.filter(j => ids.includes(j.id) && j.sousEquipe && j.sousEquipe !== sous);
      if (ailleurs.length && !confirm(`${ailleurs.map(j => `${j.nom} (${j.sousEquipe})`).join(", ")} ${ailleurs.length > 1 ? "sont déjà dans une autre équipe : ils passeront" : "est déjà dans une autre équipe : il passera"} dans ${sous}.\n\nContinuer ?`)) return;
      a.disabled = true;
      if (await enregistrerRoster(sous, ids, [])){ S.ui.acChoix = {}; dire(`${ids.length > 1 ? ids.length + " joueurs ajoutés" : "1 joueur ajouté"} à ${sous}.`); }
      try { rendrePanneau(); } catch(e){}
    }
  });
  document.addEventListener("change", ev => {
    const t = ev.target; if (!t || !t.matches || !t.matches("[data-ac-choix]")) return;
    choisis()[t.dataset.acChoix] = t.checked;
  });
  document.addEventListener("input", ev => {
    const t = ev.target; if (!t || !t.matches || !t.matches("[data-ac-cherche]")) return;
    const q = cleNomA(t.value), z = t.closest(".ac-roster-ajout");
    if (z) z.querySelectorAll(".ac-choix").forEach(l => { l.hidden = !!q && !q.split("-").every(m => cleNomA(l.textContent).includes(m)); });
  });

  /* Entraînements : de quelle équipe on parle (la sienne ; le bureau choisit) */
  if (typeof window.panEntrainements === "function" && typeof ONG !== "undefined"){
    const avantEq = window.panEntrainements;
    window.panEntrainements = function(){
      const h = avantEq.apply(this, arguments);
      try {
        const cat = S.ui.eq, subs = sousDispo(cat); if (!subs.length) return h;
        const s = sousActive(), entier = categorieEntiere(cat), vides = s && !rosterDe(s).length;
        return ONG.transformer(h, r => {
          const barre = r.querySelector(".eqb"); if (!barre) return;
          const choix = subs.length > 1 || entier
            ? `<div class="ac-vues" role="tablist" aria-label="Entraînements de">${entier ? `<button type="button" role="tab" class="ac-vue ${s ? "" : "on"}" aria-selected="${!s}" data-ac-vue="*">${H(cat)} · toute la catégorie</button>` : ""}
                ${subs.map(x => `<button type="button" role="tab" class="ac-vue ${s === x ? "on" : ""}" aria-selected="${s === x}" data-ac-vue="${H(x)}">${H(x)}</button>`).join("")}</div>` : "";
          const info = s ? `<p class="ac-sous-info">Entraînements de <b>${H(s)}</b> : ${vides
              ? `choisis d'abord tes joueurs dans <button type="button" class="ac-lien" data-ac-aller-roster="${H(s)}">Effectifs › ${H(s)} · mes joueurs</button>. En attendant, toute la catégorie est comptée.`
              : `seuls tes ${rosterDe(s).length} joueurs les voient dans leur espace et sont comptés ici.`}</p>` : "";
          barre.insertAdjacentHTML("afterend", choix + info);
        });
      } catch(e){ return h; }
    };
  }
  document.addEventListener("click", ev => {
    const b = ev.target && ev.target.closest && ev.target.closest("[data-ac-aller-roster]"); if (!b) return;
    S.ui.sousEq = b.dataset.acAllerRoster;
    const x = document.createElement("button"); x.type = "button"; x.hidden = true; x.setAttribute("data-a", "onglet"); x.dataset.k = "effectifs";
    (document.getElementById("espace") || document.body).appendChild(x); x.click(); x.remove();
  });

  /* Compos : ses joueurs d'abord (liste de l'ordinateur et choix d'un joueur sur téléphone) */
  const rosterCompo = () => { const c = S.ui.compo; if (!c) return null; const n = nomEquipeCompo(c); if (!n || !estSous(n)) return null; const r = rosterDe(n); return r.length ? { nom: n, ids: new Set(r.map(j => j.id)) } : null; };
  const rangerMiens = (zone, tous, miens, ro) => {
    const titre = t => { const p = document.createElement("p"); p.className = "ac-cj-t"; p.textContent = t; return p; };
    const t1 = titre(`Mes joueurs · ${ro.nom}`); zone.prepend(t1);
    let apres = t1; miens.forEach(x => { apres.after(x); apres = x; });
    const autres = tous.filter(x => !miens.includes(x));
    if (autres.length){ const t2 = titre(`Autres joueurs de ${categorieDe(ro.nom)}`); apres.after(t2); apres = t2; autres.forEach(x => { apres.after(x); apres = x; }); }
  };
  if (typeof window.panCompoEditeur === "function" && typeof ONG !== "undefined"){
    const avantPCE = window.panCompoEditeur;
    window.panCompoEditeur = function(){
      const h = avantPCE.apply(this, arguments);
      try {
        const ro = rosterCompo(); if (!ro) return h;
        return ONG.transformer(h, r => {
          const l = r.querySelector(".cj-liste"); if (!l) return;
          const items = [...l.querySelectorAll(":scope > label.cj")];
          const miens = items.filter(x => { const i = x.querySelector("[data-conv]"); return i && ro.ids.has(i.dataset.conv); });
          if (!miens.length) return;
          rangerMiens(l, items, miens, ro, "prepend");
        });
      } catch(e){ return h; }
    };
  }
  if (typeof window.listeChoixHtml === "function" && typeof ONG !== "undefined"){
    const avantLC = window.listeChoixHtml;
    window.listeChoixHtml = function(){
      const h = avantLC.apply(this, arguments);
      try {
        const ro = rosterCompo(); if (!ro) return h;
        return ONG.transformer(h, r => {
          const bts = [...r.querySelectorAll("[data-jid]")], miens = bts.filter(b => ro.ids.has(b.dataset.jid));
          if (!miens.length) return;
          rangerMiens(r, bts, miens, ro, "prepend");
        });
      } catch(e){ return h; }
    };
  }

  /* un coach sans équipe : un message à la place des onglets d'équipe */
  const vide = () => {
    const t = "Ton compte de coach n'est rattaché à aucune équipe : tu ne vois donc aucun joueur. Demande au bureau de t'attribuer ton équipe (Réglages, puis Accès et rôles).";
    return `<div class="ac-vide">${typeof ONG !== "undefined" && ONG.vide ? ONG.vide("Aucune équipe attribuée", H(t)) : `<p>${H(t)}</p>`}</div>`;
  };
  if (typeof window.rendrePanneau === "function"){
    const avantRP = window.rendrePanneau;
    window.rendrePanneau = function(){
      try {
        if (EQUIPE_TABS.includes(S.ui.onglet) && sansEquipe()){
          const p = document.getElementById("panneau"); if (p){ p.innerHTML = vide(); return; }
        }
      } catch(e){}
      return avantRP.apply(this, arguments);
    };
  }
  /* accueil : ses équipes, ou le message s'il n'en a pas */
  if (typeof window.panTableau === "function"){
    const avantPT = window.panTableau;
    window.panTableau = function(){
      const h = avantPT.apply(this, arguments);
      try {
        if (!coachSeul() || !toutes().length) return h;
        const eqs = mesEq(), t = toutes();
        const noms = [...new Set(mesChoix().filter(n => t.includes(categorieDe(n))))], vus = noms.length ? noms : eqs;
        const cats = [...new Set(vus.filter(estSous).map(categorieDe))];
        return (eqs.length
          ? `<p class="ac-mes"><span>${vus.length > 1 ? "Tes équipes" : "Ton équipe"}</span>${vus.map(e => `<b>${H(e)}</b>`).join("")}<small>${cats.length
              ? `Tes joueurs : toute la catégorie ${H(cats.join(", "))} ; tes matchs et tes compos : ceux de ton équipe. `
              : ""}Une équipe manque ? Demande au bureau de te l'attribuer.</small></p>`
          : `<div class="ac-alerte" role="alert"><b>⚠️ Ton compte n'est rattaché à aucune équipe.</b><span>Tu ne vois donc aucun joueur. Demande au bureau de t'attribuer ton équipe (Réglages, puis Accès et rôles).</span></div>`) + h;
      } catch(e){ return h; }
    };
  }

  /* Effectifs : le fichier Footclubs (toutes les licences du club, rangées dans toutes les équipes) est importé par le bureau ;
     un coach ajoute ses joueurs un par un dans son équipe */
  if (typeof window.panEffectifs === "function" && typeof ONG !== "undefined"){
    const avantEff = window.panEffectifs;
    window.panEffectifs = function(){
      if (!coachSeul()) return avantEff.apply(this, arguments);
      if (S.ui.importLic || S.ui.effOuvert === "import"){ S.ui.importLic = null; S.ui.importCat = null; if (S.ui.effOuvert === "import") S.ui.effOuvert = null; }
      const h = avantEff.apply(this, arguments);
      return ONG.transformer(h, r => {
        r.querySelectorAll('[data-a="eff-panneau"][data-k="import"], [data-a="repartir-import-lic"], [data-fichier-licencies]').forEach(b => b.remove());
        const li = [...r.querySelectorAll('[data-ong-pli="eq-eff-aide"] li')].find(x => /Footclubs/.test(x.textContent));
        if (li) li.innerHTML = "Ajoute les joueurs avec <b>« + Ajouter un joueur »</b>. Le fichier Footclubs (tout le club) est importé par le bureau.";
      });
    };
  }
  document.addEventListener("click", ev => {
    const b = ev.target && ev.target.closest && ev.target.closest('[data-a="repartir-import-lic"], [data-a="eff-panneau"][data-k="import"]');
    if (b && coachSeul()){ ev.preventDefault(); ev.stopImmediatePropagation(); dire("L'import du fichier Footclubs est fait par le bureau.", true); }
  }, true);

  /* =====================================================================
     ACCÈS ET RÔLES (bureau)
     ===================================================================== */
  if (typeof window.panComptes === "function" && typeof ONG !== "undefined"){
    const avantPC = window.panComptes;
    window.panComptes = function(){
      const h = avantPC.apply(this, arguments);
      try {
        if (!Array.isArray(S.comptes) || !toutes().length) return h;
        const sans = S.comptes.filter(c => +c.actif && estCoachCompte(c) && !equipesDuCompte(c).length);
        return ONG.transformer(h, r => {
          r.querySelectorAll(".cpt-carte[data-cpt]").forEach(d => {
            const c = S.comptes.find(x => String(x.id) === d.dataset.cpt);
            if (!c || !estCoachCompte(c)) return;
            // « Ce qu'il peut ouvrir » : la liste exacte de ses onglets
            const dt = [...d.querySelectorAll("dt")].find(x => /^\s*Onglets\s*$/i.test(x.textContent)), dd = dt && dt.nextElementSibling;
            if (dd){ const l = ongletsDuCompte(c); dd.textContent = l.length > 1 ? `${l.length} onglets : ${l.map(o => nomOng(o[0])).join(", ")}` : "Seulement le tableau de bord"; }
            if (equipesDuCompte(c).length) return;
            d.classList.add("ac-sans-eq");
            const sm = d.querySelector(".cpt-qui small"); if (sm) sm.insertAdjacentHTML("beforeend", ` <span class="ac-etiq">⚠️ aucune équipe</span>`);
            const corps = d.querySelector(".cpt-corps");
            if (corps) corps.insertAdjacentHTML("afterbegin", `<p class="ac-cpt-alerte">⚠️ Ce coach ne voit aucun joueur tant qu'il n'a pas d'équipe. Choisis son <b>équipe principale</b> ci-dessous puis « Enregistrer », ou plusieurs équipes avec « Onglets et équipes gérées ».</p>`);
          });
          if (!sans.length) return;
          const zone = r.querySelector(".acc-chips") || r.querySelector(".acc-liste");
          if (zone) zone.insertAdjacentHTML("beforebegin", `<div class="ac-bandeau" role="alert"><b>⚠️ ${sans.length > 1 ? sans.length + " coachs n'ont" : "1 coach n'a"} aucune équipe</b>
            <span>Sans équipe, un coach ne voit aucun joueur. Touche son nom pour lui en attribuer une :</span>
            <div class="ac-noms">${sans.map(c => `<button type="button" class="btn contour petit" data-ac-voir="${H(c.id)}">${H(c.nom || "?")}</button>`).join("")}</div></div>`);
        });
      } catch(e){ return h; }
    };
  }
  document.addEventListener("click", ev => {
    const v = ev.target && ev.target.closest && ev.target.closest("[data-ac-voir]"); if (!v) return;
    const id = v.dataset.acVoir, sel = `.cpt-carte[data-cpt="${CSS.escape(id)}"]`;
    if (!document.querySelector(sel) || !["tous", "coach"].includes(S.ui.cptFiltre || "tous")){ S.ui.cptFiltre = "coach"; S.ui.cptCherche = ""; try { rendrePanneau(); } catch(e){} }
    const d = document.querySelector(sel);
    if (d){ d.open = true; d.scrollIntoView({ block: "center", behavior: "smooth" }); const s = d.querySelector('[data-cpt-champ="equipe"]'); if (s) setTimeout(() => s.focus({ preventScroll: true }), 350); }
  });
  /* nouveau coach : son équipe d'abord */
  document.addEventListener("submit", ev => {
    const f = ev.target && ev.target.closest && ev.target.closest('form[data-form="compte-staff"]'); if (!f) return;
    const role = (f.querySelector('[name="role"]') || {}).value, s = f.querySelector('[name="equipe"]');
    if (ROLES_COACH.includes(role) && s && !s.value){
      ev.preventDefault(); ev.stopImmediatePropagation();
      dire("Choisis l'équipe de ce coach : sans équipe, il ne verrait aucun joueur.", true); s.focus();
    }
  }, true);
  /* fiche d'un compte : enregistrer un coach sans équipe demande confirmation */
  document.addEventListener("click", ev => {
    const b = ev.target && ev.target.closest && ev.target.closest('[data-a="cpt-enregistrer"],[data-a="cpt-valider"]'); if (!b) return;
    const d = b.closest("[data-cpt]"); if (!d) return;
    const role = (d.querySelector('[data-cpt-champ="role"]') || {}).value, eq = (d.querySelector('[data-cpt-champ="equipe"]') || {}).value;
    if (!ROLES_COACH.includes(role) || eq) return;
    let q = null; try { q = permsDe(d.dataset.cpt); } catch(e){}
    if (q && Array.isArray(q.equipes) && q.equipes.some(n => toutes().includes(n))) return;
    if (!confirm("Ce coach n'a aucune équipe : il ne verra aucun joueur.\n\nEnregistrer quand même ?")){ ev.preventDefault(); ev.stopImmediatePropagation(); }
  }, true);
  /* cocher une équipe de la catégorie décoche « toute la catégorie » (et l'inverse) : il ne reste que ce qui a été choisi */
  document.addEventListener("change", ev => {
    const t = ev.target; if (!t || !t.matches || !t.matches("[data-eq-perm]") || !t.checked) return;
    try {
      const n = t.dataset.eqPerm, id = t.dataset.cptId, cle = "c" + id, p = S.permissions || {}, q = p[cle] || {};
      const cpt = (S.comptes || []).find(x => String(x.id) === String(id)) || {};
      const cat = categorieDe(n), sous = n !== cat, subs = sousEquipes().get(sous ? cat : n);
      if (!subs) return;
      const base = Array.isArray(q.equipes) && q.equipes.length ? q.equipes : (cpt.equipe ? [cpt.equipe] : []);
      const garde = sous ? base.filter(x => x !== cat) : base.filter(x => !subs.includes(x));
      S.permissions = { ...p, [cle]: { ...q, equipes: [...new Set([...garde, n])] } };
      const fen = t.closest(".modale") || document;
      fen.querySelectorAll("input[data-eq-perm]").forEach(i => { if (i !== t && (sous ? i.dataset.eqPerm === cat : subs.includes(i.dataset.eqPerm))) i.checked = false; });
    } catch(err){}
  }, true);
  /* la fenêtre « Onglets et équipes gérées » d'un coach : ce que veulent dire les cases */
  if (typeof window.modaleAccesHtml === "function" && typeof ONG !== "undefined"){
    const avantMA = window.modaleAccesHtml;
    window.modaleAccesHtml = function(){
      const h = avantMA.apply(this, arguments);
      try {
        const c = (S.comptes || []).find(x => String(x.id) === String(S.ui.cptAcces));
        if (!c || c.role === "joueur") return h;                                // coachs et bureau : les mêmes cases d'équipes
        const coach = estCoachCompte(c);
        let pq = null; try { pq = permsDe(c.id); } catch(e){}
        const choix = pq && Array.isArray(pq.equipes) ? pq.equipes : [];
        const subs = sousEquipes();
        return ONG.transformer(h, r => {
          const q = r.querySelector(".bloc-equipes .quoi");
          if (q) q.insertAdjacentHTML("beforeend", coach
            ? ` <b class="ac-note-eq">Il ne voit que les joueurs de ces équipes ; sans équipe cochée, il n'en voit aucun.</b>`
              + (subs.size ? `<span class="ac-note-sous">${H([...subs.keys()].join(", "))} : coche l'équipe du coach (1, 2, 3…). Il verra tous les joueurs de la catégorie, mais seulement les matchs et les compos de son équipe.</span>` : "")
            : ` <b class="ac-note-eq">Un membre du bureau voit toutes les équipes. S'il en coche, il ne voit que celles-là dans Compos, Entraînements et Effectifs.</b>`
              + (subs.size ? `<span class="ac-note-sous">${H([...subs.keys()].join(", "))} : coche toute la catégorie, ou seulement son équipe (1, 2, 3…).</span>` : ""));
          r.querySelectorAll(".eq-cases input[data-eq-perm]").forEach(i => {
            const cat = i.dataset.eqPerm, l = subs.get(cat); if (!l) return;
            const lab = i.closest("label"); if (!lab) return;
            const sp = lab.querySelector("span"); if (sp) sp.textContent = `${cat} · toute la catégorie`;
            const grp = document.createElement("div"); grp.className = "ac-grp"; lab.before(grp); grp.appendChild(lab);
            grp.insertAdjacentHTML("beforeend", `<span class="ac-ou">ou son équipe :</span>${l.map(n => `<label class="eq-case ac-sous"><input type="checkbox" data-eq-perm="${H(n)}" data-cpt-id="${H(c.id)}" ${choix.includes(n) ? "checked" : ""}><span>${H(n)}</span></label>`).join("")}`);
          });
          const st = coach && r.querySelector('input[data-perm="stages"]'), sm = st && st.closest("label") && st.closest("label").querySelector("small");
          if (sm) sm.insertAdjacentHTML("beforeend", `<em class="ac-note"> · coordonnées des familles : à cocher seulement pour qui organise le stage</em>`);
        });
      } catch(e){ return h; }
    };
  }
  // des écrans peuvent avoir été dessinés avant ce module (données arrivées pendant le chargement de la page) : on les refait
  try { if (S.db && typeof rendrePublic === "function") rendrePublic(); } catch(e){}
  try { if (S.db && location.hash === "#espace" && typeof rendreEspace === "function") rendreEspace(); } catch(e){}
})();
</script>
