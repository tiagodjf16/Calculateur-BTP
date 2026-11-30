<script id="presences-js">
/* =====================================================================
   PRÉSENCES : répondre en un geste (joueurs et parents), voir et relancer (coachs et bureau)
   Espace joueur
   - en haut de chaque onglet : son nom, « Ma licence » (la carte de licence, avec « Se déconnecter ») et les onglets
     À venir, Entraînement, Compos, Messages, Résultats ; plus de barre d'onglets en bas de l'écran ;
   - onglet « À venir », celui qui s'ouvre : les entraînements, les matchs et les convocations des trois prochaines semaines,
     chacun avec deux gros boutons « Présent » / « Absent » ; une absence peut avoir son motif (malade, blessé…) ; en haut,
     le nombre de réponses attendues (aussi en pastille sur l'onglet) ;
   - onglet « Entraînement » : les créneaux de chaque semaine et les prochaines séances, avec les mêmes boutons ;
   - convoqué : « Convoqué », le rendez-vous et le mot du coach (la réponse vaut pour la convocation et pour la dispo) ;
     les autres matchs de la catégorie ce jour-là ne sont plus demandés ;
   - pas de convocation : « Disponible ? » ; plusieurs équipes de la catégorie jouent le même jour (U15 R2, U15 2…) :
     une seule question pour la journée, la réponse va aux coachs de chacun de ces matchs ;
   - « Match » devient « Résultats », sans sa question (elle est dans « À venir »).
   Espace club
   - Entraînements : sur chaque séance et chaque match, les présents, les absents (avec leur motif) et ceux qui n'ont pas
     répondu, en clair ; match avec convocation publiée : seulement les convoqués ; « Relancer » écrit dans le groupe de
     l'équipe le nom de ceux qui n'ont pas répondu ; « Écrire à l'équipe » ouvre ce groupe dans la messagerie ;
   - Accueil : « Présences des 7 prochains jours », équipe par équipe ; une ligne mène aux noms.
   Les réponses restent celles de l'application (presences/<compte> ; clés « ent:… », « dispo:… », numéro de la compo).
   Ajouté sans modifier le script de l'application.
   ===================================================================== */
(function(){
  "use strict";
  if (typeof S === "undefined" || typeof window.rendreJoueur !== "function") return;
  const H = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const auj = () => { try { return aujourdhui(); } catch(e){ return new Date().toISOString().slice(0, 10); } };
  const jd2 = s => new Date(s + "T12:00:00");
  const isoD = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const plusJ = (s, n) => { const d = jd2(s); d.setDate(d.getDate() + n); return isoD(d); };
  const lundi = s => { const d = jd2(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoD(d); };
  const hTxt = h => h ? String(h).slice(0, 5).replace(":", "h") : "";
  const JC = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."], JL = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  const MC = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const ML = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const jourTxt = s => { const d = jd2(s); return `${JL[d.getDay()]} ${d.getDate() === 1 ? "1er" : d.getDate()} ${ML[d.getMonth()]}`; };
  const pl = (n, s, p) => `${n} ${n > 1 ? (p || s + "s") : s}`;
  const dire = (t, err) => { try { toast(t, err); } catch(e){} };
  /* un nom reconnu même écrit dans l'autre ordre ou sans accents */
  const cleNom = n => { try { return slug(n).split("-").filter(Boolean).sort().join("-"); } catch(e){ return String(n || "").toLowerCase(); } };
  const court = n => { let p = "", f = ""; try { [p, f] = decoupeNom(String(n || "")); } catch(e){ [p, f] = String(n || "").split(/\s+(.*)/); }
    p = String(p || "").trim(); f = String(f || "").trim(); return p ? (f ? `${p} ${f.charAt(0).toUpperCase()}.` : p) : (f || "?"); };
  const moiNom = () => { try { const r = monRole(); return (r && r.joueurNom) || (S.moi && S.moi.name) || ""; } catch(e){ return ""; } };
  const monEq = () => { try { return monEquipe() || ""; } catch(e){ return ""; } };
  const eqDe3 = m => { try { return eqDe(m); } catch(e){ return m.equipe || ""; } };
  const estJoue = m => { try { return joue(m); } catch(e){ return typeof m.bp === "number" && typeof m.bc === "number"; } };
  const estPlateau = m => !!m && /^(pl|fal)-/.test(String(m.id || ""));
  const carte = q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  const stade = () => { try { return C().stade || "Stade Gustave Jaume"; } catch(e){ return "Stade Gustave Jaume"; } };
  /* « STADE MUNICIPAL 2, 07800 CHARMES SUR RHONE » → « Stade Municipal 2, 07800 Charmes sur Rhone » */
  const PETITS = new Set(["de", "du", "des", "la", "le", "les", "sur", "sous", "et", "en", "au", "aux", "d", "l"]);
  const joliAdr = s => {
    s = String(s || "").replace(/\s*,\s*/g, ", ").replace(/\s+/g, " ").trim();
    const l = s.replace(/[^A-Za-zÀ-ÿ]/g, ""), m = l.replace(/[^A-ZÀ-Þ]/g, "").length;
    if (!l || m / l.length < .6) return s;
    return s.toLowerCase().replace(/[a-zà-ÿ]+/g, (w, i) => i && PETITS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1));
  };

  /* ---------- les réponses ---------- */
  const reponses = cle => { const out = []; Object.entries(S.presences || {}).forEach(([uid, d]) => { const r = d && d[cle]; if (r && r.reponse) out.push({ uid, ...r }); }); return out; };
  /* plusieurs clés (convocation et dispo d'un même match) : une réponse par compte, la plus récente */
  const reponsesDe = cles => { const m = new Map(); cles.forEach(k => reponses(k).forEach(r => { const a = m.get(r.uid); if (!a || (+r.maj || 0) > (+a.maj || 0)) m.set(r.uid, r); })); return [...m.values()]; };
  const maReponse = cles => { const d = (S.moiId && S.presences && S.presences[S.moiId]) || {}; let b = null;
    cles.forEach(k => { const r = d[k]; if (r && r.reponse && (!b || (+r.maj || 0) > (+b.maj || 0))) b = r; }); return b; };
  const convoque = (c, nom) => !!c && !!nom && (c.convoquesListe || []).some(j => j && cleNom(j.nom) === cleNom(nom));
  /* la convocation publiée d'un match (s'il y en a plusieurs, celle où l'on est) */
  const compoDuMatch = (m, nom) => {
    const l = (S.compos || []).filter(c => c && c.publie && (c.matchId ? c.matchId === m.id : (c.equipe === m.equipe && c.date === m.date)));
    return (nom && l.find(c => convoque(c, nom))) || l[0] || null;
  };
  /* qui a répondu quoi, rangé par les noms attendus (l'effectif, ou les convoqués : alors eux seuls) */
  function presencesDe(cles, attendus, seulement){
    const rep = reponsesDe(cles), oui = [], non = [], sans = [], vus = new Set();
    const parNom = new Map(rep.map(r => [cleNom(r.nom), r]));
    attendus.forEach(n => { const k = cleNom(n); if (vus.has(k)) return; vus.add(k); const r = parNom.get(k);
      if (!r) sans.push({ nom: n }); else (r.reponse === "present" ? oui : non).push({ nom: n, r }); });
    if (!seulement) rep.forEach(r => { const k = cleNom(r.nom); if (vus.has(k)) return; vus.add(k); (r.reponse === "present" ? oui : non).push({ nom: r.nom || "?", r }); });
    return { oui, non, sans };
  }
  async function repondre(cles, reponse, motif){
    if (!S.db || !S.moiId){ dire("Connecte-toi pour répondre.", true); return; }
    const avant = S.presences[S.moiId], doc = JSON.parse(JSON.stringify(avant || {})), nom = moiNom(), maj = Date.now();
    cles.forEach(k => { doc[k] = { reponse, motif: motif || "", nom, maj }; });
    S.presences[S.moiId] = doc;                                              // tout de suite à l'écran
    try { rendreJoueur(); } catch(e){}
    const ok = await ecrire(() => S.db.doc("presences/" + S.moiId).set(doc),
      reponse === "present" ? "✅ C'est noté : présent." : motif ? `❌ C'est noté : absent (${motif.toLowerCase()}).` : "❌ C'est noté : absent.");
    if (ok) S.presences[S.moiId] = doc;
    else if (avant) S.presences[S.moiId] = avant; else delete S.presences[S.moiId];
    try { rendreJoueur(); } catch(e){}
    if (ok) try { majAdmin(); } catch(e){}
  }

  /* ---------- espace joueur : les rendez-vous des trois prochaines semaines ---------- */
  function evenements(){
    const eq = monEq(), moi = moiNom(), a = auj(), fin = plusJ(a, 21), dans = d => !!d && d >= a && d <= fin, evs = [];
    const sous = window.ACCES_COACH ? ACCES_COACH.sousDuJoueur(eq, moi) : "", entEq = window.ACCES_COACH ? ACCES_COACH.entDe(eq, sous) : eq;   // son équipe (U15 · 2)
    const sonMatch = m => !sous || eqDe3(m) === sous || eqDe3(m) === m.equipe;
    if (eq){
      for (let k = 0; k < 4; k++){
        let l = []; try { l = seancesSemaine(entEq, plusJ(a, 7 * k)); } catch(e){}
        l.forEach(s => { if (dans(s.date) && !evs.some(x => x.cles[0] === s.cle)) evs.push({ type: "ent", date: s.date, heure: s.heure, lieu: s.lieu, cles: [s.cle] }); });
      }
      // les matchs de l'équipe (ou de la catégorie : U15 R2, U15 2…) et ses plateaux, jour par jour
      const jours = new Map();
      [...(S.matchs || []).filter(m => m && (m.equipe === eq || eqDe3(m) === eq) && !estJoue(m) && dans(m.date) && sonMatch(m)),
       ...(S.matchsAnimation || []).filter(p => p && /^pl-/.test(String(p.id)) && (p.equipe === eq || eqDe3(p) === eq) && dans(p.date))]
        .forEach(m => { if (!jours.has(m.date)) jours.set(m.date, []); jours.get(m.date).push(m); });
      jours.forEach((ms, date) => {
        ms.sort((x, y) => String(x.heure || "").localeCompare(String(y.heure || "")));
        const l = ms.map(m => { const c = compoDuMatch(m, moi); return { m, c, conv: c ? convoque(c, moi) : null }; });
        const convs = l.filter(x => x.conv);
        if (convs.length){                                                   // convoqué : seulement ces matchs-là
          convs.forEach(x => evs.push({ type: "match", date, heure: x.m.heure, m: x.m, compo: x.c, conv: true, cles: [x.c.id, "dispo:" + x.m.id] }));
          return;
        }
        const libres = l.filter(x => !x.c);
        if (l.length === 1) evs.push({ type: "match", date, heure: ms[0].heure, m: ms[0], compo: l[0].c, conv: l[0].c ? false : null, cles: libres.length ? ["dispo:" + ms[0].id] : [] });
        else evs.push({ type: "jour", date, heure: ms[0].heure, l, cles: libres.map(x => "dispo:" + x.m.id) });
      });
    }
    // les convocations publiées où il est : plateaux de l'école de foot, matchs saisis à la main, une autre équipe
    (S.compos || []).filter(c => c && c.publie && dans(c.date) && convoque(c, moi)
      && !evs.some(x => (x.compo && x.compo.id === c.id) || (c.matchId && x.m && x.m.id === c.matchId))).forEach(c => {
      const m = c.matchId ? ((S.matchs || []).find(x => x.id === c.matchId) || (S.matchsAnimation || []).find(x => x.id === c.matchId) || null) : null;
      evs.push({ type: "convoc", date: c.date, heure: c.heure || (m && m.heure) || "", m, compo: c, conv: true, autre: !!eq && c.equipe !== eq,
        cles: [c.id].concat(m ? ["dispo:" + m.id] : []) });
    });
    return evs.sort((x, y) => (x.date + (x.heure || "")).localeCompare(y.date + (y.heure || "")));
  }
  const MOTIFS = ["Malade", "Blessé", "Pas disponible", "Autre"];
  const nomEq = m => { const e = eqDe3(m); return e && e !== m.equipe ? e : (m.equipe || ""); };
  function carteEv(e){
    const r = e.cles.length ? maReponse(e.cles) : null, rep = r && r.reponse, d = jd2(e.date), c = e.compo, m = e.m;
    let ico = "🏃", titre = "Entraînement", sous = "", lieu = e.lieu || "", extra = "";
    if (e.type === "jour"){
      const nbPl = e.l.filter(x => estPlateau(x.m)).length, n = e.l.length;
      ico = "⚽"; titre = nbPl === n ? `${n} plateaux de l'équipe` : nbPl ? `${n} rendez-vous de l'équipe` : `${n} matchs de la catégorie`;
      extra = `<ul class="pj-jour">${e.l.map(x => { const m = x.m, pt = estPlateau(m), eqn = nomEq(m);
          const quoi = pt ? (m.adv ? "Plateau chez " + m.adv : m.dom ? "Plateau à domicile" : "Plateau") : `${eqn !== e.equipe ? eqn + " : " : ""}${m.dom ? "reçoit" : "à"} ${m.adv || ""}`;
          return `<li><b>${H(quoi)}</b><span>${H(hTxt(m.heure))}${m.adresse ? " · " + H(joliAdr(m.adresse)) : ""}</span>${x.c ? `<small>Convocation publiée : tu n'y es pas</small>` : ""}</li>`; }).join("")}</ul>
        ${e.cles.length ? `<p class="pj-question">Disponible ce jour-là ? ${nbPl === n ? "Ton éducateur te dira où tu joues." : "Ta réponse va au coach de chaque match."}</p>` : `<p class="pj-pasconv">Tu n'es pas convoqué ce jour-là.</p>`}`;
    } else if (e.type !== "ent"){
      if (m && !estPlateau(m)){
        ico = "⚽"; titre = m.dom ? "Match à domicile" : "Match à l'extérieur";
        sous = [m.adv ? "contre " + m.adv : "", nomEq(m) !== e.equipe ? nomEq(m) : (m.comp || "")].filter(Boolean).join(" · ");
        lieu = m.adresse || (m.dom ? stade() : (c && c.lieu) || "");
      } else if (m){
        ico = "⚽"; titre = /brassage/i.test(m.comp || "") ? "Brassage" : "Plateau";
        sous = m.dom ? "à domicile" : (m.adv ? "chez " + m.adv : "");
        lieu = m.adresse || (c && c.lieu) || (m.dom ? stade() : "");
      } else { ico = "📋"; titre = "Convocation"; sous = (c && c.adv) || ""; lieu = (c && c.lieu) || ""; }
      if (e.autre && c && c.equipe) sous = (sous ? sous + " · " : "") + "avec l'équipe " + c.equipe;
      if (c && e.conv) extra = `<div class="pj-conv"><b>📋 Tu es convoqué</b>${c.rdvHeure || c.rdvLieu ? `<span>Rendez-vous${c.rdvHeure ? " à " + H(hTxt(c.rdvHeure)) : ""}${c.rdvLieu ? " · " + H(c.rdvLieu) : ""}</span>` : ""}${c.message ? `<q>${H(c.message)}</q>` : ""}</div>`;
      else if (c && e.conv === false) extra = `<p class="pj-pasconv">Convocation publiée : tu n'es pas sur la liste de ce match.</p>`;
      else extra = `<p class="pj-question">Disponible pour ce ${titre === "Plateau" || titre === "Brassage" ? titre.toLowerCase() : "match"} ?</p>`;
    }
    // l'équipe : présents et absents (pour un match avec convocation, les convoqués)
    let nbOui = 0, nbNon = 0;
    if (e.cles.length){ const p = presencesDe(e.cles, c && e.conv ? (c.convoquesListe || []).map(j => j && j.nom).filter(Boolean) : [], !!(c && e.conv)); nbOui = p.oui.length; nbNon = p.non.length; }
    const cles = H(JSON.stringify(e.cles));
    const boutons = e.cles.length ? `<div class="pj-rep" data-pj-cles="${cles}">
        <button type="button" class="pj-oui${rep === "present" ? " on" : ""}" data-pj-rep="present" aria-pressed="${rep === "present"}"><span aria-hidden="true">✓</span>Présent</button>
        <button type="button" class="pj-non${rep === "absent" ? " on" : ""}" data-pj-rep="absent" aria-pressed="${rep === "absent"}"><span aria-hidden="true">✕</span>Absent</button></div>
      ${rep === "absent" ? `<div class="pj-motifs" data-pj-cles="${cles}"><span>Pourquoi ? <i>(facultatif)</i></span>${MOTIFS.map(mo => `<button type="button" class="${r.motif === mo ? "on" : ""}" data-pj-motif="${H(mo)}" aria-pressed="${r.motif === mo}">${H(mo)}</button>`).join("")}</div>` : ""}` : "";
    return `<article class="pj-ev${e.cles.length && !rep ? " attente" : ""}${rep ? " r-" + rep : ""}">
      <div class="pj-date" aria-hidden="true"><small>${JC[d.getDay()]}</small><b>${d.getDate()}</b><small>${MC[d.getMonth()]}</small></div>
      <div class="pj-corps">
        <p class="pj-type"><span class="pj-ico" aria-hidden="true">${ico}</span><span class="pj-t">${H(titre)}${e.heure && e.type !== "jour" ? ` · ${H(hTxt(e.heure))}` : ""}</span>${e.cles.length && !rep ? `<em>Réponse attendue</em>` : ""}</p>
        <p class="pj-sr">${H(jourTxt(e.date))}</p>
        ${sous ? `<p class="pj-sous">${H(sous)}</p>` : ""}
        ${lieu ? `<p class="pj-lieu"><a href="${carte(lieu)}" target="_blank" rel="noopener">📍 ${H(joliAdr(lieu))}</a></p>` : ""}
        ${extra}${boutons}
        ${nbOui || nbNon ? `<p class="pj-equipe">Déjà ${[nbOui ? pl(nbOui, "présent") : "", nbNon ? pl(nbNon, "absent") : ""].filter(Boolean).join(" et ")} dans l'équipe</p>` : ""}
      </div></article>`;
  }
  /* ---------- espace joueur : en haut, son nom et les onglets ; plus de barre en bas ---------- */
  function semaines(evs){
    const ici = lundi(auj()), g = new Map();
    evs.forEach(e => { const l = lundi(e.date), k = l === ici ? "Cette semaine" : l === plusJ(ici, 7) ? "La semaine prochaine" : `Semaine du ${jourTxt(l).replace(/^lundi /, "")}`;
      if (!g.has(k)) g.set(k, []); g.get(k).push(e); });
    return [...g].map(([k, l]) => `<h3 class="pj-sem">${H(k)}</h3><div class="pj-liste">${l.map(carteEv).join("")}</div>`).join("");
  }
  function rendreAgenda(){
    const z = document.getElementById("joueur"); if (!z) return;
    const eq = monEq(), evs = evenements().map(e => ({ ...e, equipe: eq })), attente = evs.filter(e => e.cles.length && !maReponse(e.cles));
    z.innerHTML = `<div class="pj">
      <div class="pj-resume ${attente.length ? "attente" : "ok"}" role="status">${attente.length
        ? `<b>${pl(attente.length, "réponse attendue", "réponses attendues")}</b><small>Touche « Présent » ou « Absent » sous chaque rendez-vous : ton coach voit ta réponse tout de suite.</small>`
        : evs.length ? `<b>✓ Tout est à jour</b><small>Tu as répondu pour tous les rendez-vous à venir. Tu peux changer d'avis à tout moment.</small>`
        : `<b>Rien de prévu pour l'instant</b><small>Les entraînements et les matchs des trois prochaines semaines s'afficheront ici.</small>`}</div>
      ${!eq ? `<p class="pj-note">Ton équipe n'est pas encore indiquée sur ton compte : demande à ton coach ou au bureau.</p>` : ""}
      ${semaines(evs)}
      <div class="carte pj-notif" id="bloc-notif"></div>
    </div>`;
    try { rendreNotif(); } catch(e){}
  }
  /* « Entraînement » : les créneaux de chaque semaine, puis les prochaines séances avec Présent / Absent */
  const JOURS_L = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  function rendreEntrainements(){
    const z = document.getElementById("joueur"); if (!z) return;
    const eq = monEq(), evs = evenements().filter(e => e.type === "ent").map(e => ({ ...e, equipe: eq })), attente = evs.filter(e => !maReponse(e.cles));
    let cr = []; try { cr = (creneauxDe(window.ACCES_COACH ? ACCES_COACH.entDe(eq, ACCES_COACH.sousDuJoueur(eq, moiNom())) : eq) || []).slice(); } catch(e){}
    cr.sort((a, b) => (+a.jour || 0) - (+b.jour || 0) || String(a.heure || "").localeCompare(String(b.heure || "")));
    z.innerHTML = `<div class="pj">
      <div class="pj-cr"><b class="pj-cr-t">Chaque semaine</b>${cr.length
        ? `<ul>${cr.map(c => `<li><b>${H(JOURS_L[+c.jour || 0] || "")}</b><span>${H(hTxt(c.heure || "18:00"))}</span><small>${H(c.lieu || stade())}</small></li>`).join("")}</ul>`
        : `<p>${eq ? `Aucun créneau d'entraînement enregistré pour ${H(eq)} : ton coach les ajoute dans l'espace club.` : "Ton équipe n'est pas encore indiquée sur ton compte : demande à ton coach ou au bureau."}</p>`}</div>
      ${evs.length ? `<div class="pj-resume ${attente.length ? "attente" : "ok"}" role="status">${attente.length
        ? `<b>${attente.length > 1 ? attente.length + " entraînements attendent" : "1 entraînement attend"} ta réponse</b><small>Touche « Présent » ou « Absent » : ton coach voit ta réponse tout de suite.</small>`
        : `<b>✓ Tu as répondu pour tous les entraînements à venir</b><small>Tu peux changer d'avis à tout moment.</small>`}</div>` : ""}
      ${semaines(evs)}
      <div class="carte pj-notif" id="bloc-notif"></div>
    </div>`;
    try { rendreNotif(); } catch(e){}
  }
  const nbAttente = () => { try { return evenements().filter(e => e.cles.length && !maReponse(e.cles)).length; } catch(e){ return 0; } };

  const ICO = {
    agenda: '<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4M8.5 15.5l2.2 2.2 4.8-4.8"/>',
    entrainement: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.4 1.6M9.8 3h4.4M12 3v3"/>',
    compos: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M4 12h16"/><circle cx="12" cy="12" r="3"/>',
    messages: '<path d="M4 5h16v11H9.5L4 20z"/><path d="M8 9.5h8M8 12.5h5"/>',
    match: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8.5 20.5h7M10 17h4v3.5h-4z"/>',
  };
  /* « Messages » : quand la messagerie du site est ouverte à ce compte (comme elle le décide) */
  const mgActive = () => !!(S.heberge && S.compte && !S.compte.doitChanger && ["joueur", "entraineur", "bureau"].includes(S.compte.role));
  const ONGLETS_PJ = () => [["agenda", "À venir"], ["entrainement", "Entraînement"], ["compos", "Compos"], ...(mgActive() ? [["messages", "Messages"]] : []), ["match", "Résultats"]];
  /* la zone du haut, juste au-dessus du contenu (la messagerie veut être seule dans #joueur) */
  function zoneHaut(){
    const z = document.getElementById("joueur"); if (!z || !z.parentNode) return null;
    let h = document.getElementById("pj-haut");
    if (!h){ h = document.createElement("div"); h.id = "pj-haut"; h.className = "wrap"; }
    if (h.nextElementSibling !== z) z.parentNode.insertBefore(h, z);
    return h;
  }
  function rendreHaut(on){
    const h = zoneHaut(); if (!h) return;
    const eq = monEq(), nom = moiNom(), n = nbAttente();
    h.hidden = false;
    h.innerHTML = `<div class="pj-tete"><span class="pj-av" aria-hidden="true">${H((nom || "?").split(/\s+/).filter(Boolean).map(x => x[0]).join("").slice(0, 2).toUpperCase())}</span>
        <div class="pj-qui"><b>${H(nom || "Mon espace")}</b><small>${H(eq || "Équipe à indiquer")}</small></div>
        <button type="button" class="pj-licence-bt" data-pj-licence aria-expanded="${!!S.ui.pjLicence}">${S.ui.pjLicence ? "Masquer la licence" : "Ma licence"}</button></div>
      <nav class="pj-onglets" aria-label="Espace joueur">${ONGLETS_PJ().map(([k, l]) => {
        const actif = k === on, attr = k === "messages" ? "data-mg-onglet-joueur" : `data-a="onglet-joueur" data-k="${k}"`;
        return `<button type="button" class="pj-ong${actif ? " actif" : ""}" ${attr}${actif ? ' aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg><span>${l}</span>${k === "agenda" && n
          ? `<b class="pj-pastille" aria-label="${pl(n, "réponse attendue", "réponses attendues")}">${n}</b>` : ""}</button>`;
      }).join("")}</nav>`;
    // la pastille des messages non lus, que la messagerie vient de mettre sur son propre onglet
    const src = document.querySelector("#nav-joueur [data-mg-onglet-joueur] .mg-badge"), dst = h.querySelector("[data-mg-onglet-joueur]");
    if (src && dst && !src.hidden) dst.appendChild(src.cloneNode(true));
  }
  /* les onglets du haut de la page (ordinateur) et du menu : mêmes noms, sans doublon à l'écran */
  function majNav(on){
    const z = document.getElementById("nav-joueur"); if (!z || !z.querySelector('[data-a="onglet-joueur"]')) return;
    const match = z.querySelector('[data-a="onglet-joueur"][data-k="match"]');
    if (match){ const t = [...match.childNodes].find(x => x.nodeType === 3 && x.textContent.trim()); if (t) t.textContent = "Résultats"; }
    let ag = z.querySelector('[data-a="onglet-joueur"][data-k="agenda"]');
    if (!ag){ z.querySelector('[data-a="onglet-joueur"]').insertAdjacentHTML("beforebegin", `<button role="tab" type="button" aria-selected="false" data-a="onglet-joueur" data-k="agenda">À venir</button>`);
      ag = z.querySelector('[data-a="onglet-joueur"][data-k="agenda"]'); }
    z.querySelectorAll('[data-a="onglet-joueur"],[data-mg-onglet-joueur]').forEach(b => b.setAttribute("aria-selected", String(b.dataset.k ? b.dataset.k === on : on === "messages")));
    const tous = z.querySelectorAll('[data-a="onglet-joueur"],[data-mg-onglet-joueur]'), dernier = tous[tous.length - 1];
    if (match && dernier && dernier !== match) dernier.after(match);         // « Résultats » en dernier
  }
  /* onglet « Résultats » : la question du match est dans « À venir » */
  function nettoyerResultats(){
    const z = document.getElementById("joueur"); if (!z) return;
    const h = [...z.children].find(x => x.matches("h2.sous") && /match du week-end/i.test(x.textContent));
    if (!h) return;
    const s = h.nextElementSibling; if (s && (s.matches(".info-carte") || s.matches("p.vide"))) s.remove();
    h.remove();
  }
  const avantJoueur = window.rendreJoueur;
  window.rendreJoueur = function(){
    if (!S.ui.ongletJoueur) S.ui.ongletJoueur = "agenda";
    const r = avantJoueur.apply(this, arguments);
    try {
      const on = S.ui.ongletJoueur, ok = typeof niveau === "function" && !!niveau() && !!S.db;
      document.body.classList.toggle("pj-licence-cachee", ok && !S.ui.pjLicence);
      if (!ok){ const h = document.getElementById("pj-haut"); if (h) h.hidden = true; return r; }
      majNav(on); rendreHaut(on);
      if (on === "agenda") rendreAgenda();
      else if (on === "entrainement") rendreEntrainements();
      else if (on === "match") nettoyerResultats();
      if (on === "compos" || on === "match"){                                // les notifications en bas, comme dans « À venir »
        const z = document.getElementById("joueur"), bn = z && z.querySelector("#bloc-notif");
        if (bn){ bn.classList.add("pj-notif"); bn.removeAttribute("style"); z.appendChild(bn); }
      }
    } catch(err){ if (window.console) console.warn("présences", err); }
    return r;
  };
  // l'application démarre sur « Match » : c'est « À venir » qui s'ouvre (déjà affiché ? on le refait)
  if (S.ui && (!S.ui.ongletJoueur || S.ui.ongletJoueur === "match")) S.ui.ongletJoueur = "agenda";
  try { if (document.querySelector('#nav-joueur [data-a="onglet-joueur"]')) rendreJoueur(); } catch(e){}
  /* le menu du téléphone (bouton en haut) : « Ma licence » aussi */
  if (typeof window.contenuMenuMobile === "function"){
    const avantCM = window.contenuMenuMobile;
    window.contenuMenuMobile = function(){
      const h = avantCM.apply(this, arguments);
      try { if (document.body.classList.contains("sur-joueur") && niveau() && S.db)
        return h.replace('<a class="lien" href="#accueil">Voir le site</a>', '<button type="button" class="lien" data-pj-licence="voir">Ma licence</button><a class="lien" href="#accueil">Voir le site</a>'); } catch(e){}
      return h;
    };
  }
  const clesDe = el => { try { return JSON.parse(el.closest("[data-pj-cles]").dataset.pjCles) || []; } catch(e){ return []; } };
  document.addEventListener("click", ev => {
    const t = ev.target && ev.target.closest ? ev.target : null; if (!t) return;
    const b = t.closest("[data-pj-rep]");
    if (b){ const cles = clesDe(b); if (!cles.length) return;
      const avant = maReponse(cles);
      if (avant && avant.reponse === b.dataset.pjRep) return;                // c'était déjà ça
      repondre(cles, b.dataset.pjRep, ""); return; }
    const mo = t.closest("[data-pj-motif]");
    if (mo){ const cles = clesDe(mo); if (!cles.length) return;
      const avant = maReponse(cles), m = avant && avant.motif === mo.dataset.pjMotif ? "" : mo.dataset.pjMotif;   // retoucher le motif l'enlève
      repondre(cles, "absent", m); return; }
    const li = t.closest("[data-pj-licence]");
    if (li){
      ev.preventDefault(); S.ui.pjLicence = li.dataset.pjLicence === "voir" ? true : !S.ui.pjLicence;
      try { rendreJoueur(); } catch(e){}
      if (S.ui.pjLicence) setTimeout(() => { const c = document.getElementById("jr-carte"); if (c) c.scrollIntoView({ block: "start", behavior: "smooth" }); }, 50);
    }
  });

  /* =====================================================================
     ESPACE CLUB
     ===================================================================== */
  const effectifNoms = eq => { try { return ((window.ACCES_COACH ? ACCES_COACH.joueursDe(eq) : effectifDe(eq)) || []).map(j => j && j.nom).filter(Boolean); } catch(e){ return []; } };
  function blocPresences(p, o){
    const noms = (l, motif) => l.length ? l.map(x => `<span class="pr-n">${H(court(x.nom))}${motif && x.r && x.r.motif ? ` <i>${H(x.r.motif.toLowerCase())}</i>` : ""}</span>`).join("") : `<span class="pr-vide">personne</span>`;
    const relance = p.sans.length ? `<button type="button" class="btn bleu petit" data-pr-relancer="${H(o.eq)}" data-pr-quoi="${H(o.quoi)}" data-pr-noms="${H(JSON.stringify(p.sans.map(x => court(x.nom))))}">📣 ${p.sans.length > 1 ? `Relancer les ${p.sans.length} sans réponse` : `Relancer ${H(court(p.sans[0].nom))}`}</button>` : "";
    return `<div class="pr">
      ${o.conv ? `<p class="pr-info">📋 Convocation publiée : ${pl(o.conv, "convoqué")}.</p>` : ""}
      <div class="pr-g ok"><b>✅ Présents <span>${p.oui.length}</span></b><div>${noms(p.oui)}</div></div>
      <div class="pr-g non"><b>❌ Absents <span>${p.non.length}</span></b><div>${noms(p.non, true)}</div></div>
      ${o.sansListe ? `<p class="pr-info">Pour voir qui n'a pas répondu, ajoute les joueurs de l'équipe dans l'onglet « Effectifs ».</p>`
        : `<div class="pr-g att"><b>⏳ Sans réponse <span>${p.sans.length}</span></b><div>${noms(p.sans)}</div></div>`}
      ${o.passe ? "" : `<div class="pr-act">${relance}<button type="button" class="btn contour petit" data-pr-ecrire="${H(o.eq)}">💬 Écrire à l'équipe</button></div>`}
    </div>`;
  }
  const quoiEnt = s => `l'entraînement de ${jourTxt(s.date)} à ${hTxt(s.heure)}`;
  const quand = (d, h) => `${jourTxt(d)}${h ? " à " + hTxt(h) : ""}`;
  const quoiMatch = m => estPlateau(m) ? `le plateau${m.adv ? " chez " + m.adv : m.dom ? " à domicile" : ""} (${quand(m.date, m.heure)})`
    : `le match ${m.dom ? "contre" : "à"} ${m.adv || ""} (${quand(m.date, m.heure)})`;
  function evPresences(eq, a, sous){
    const eff = effectifNoms(sous || eq);
    if (a.ent) return { p: presencesDe([a.ent.cle], eff), quoi: quoiEnt(a.ent), conv: 0, sansListe: !eff.length };
    if (a.c){ const l = (a.c.convoquesListe || []).map(j => j && j.nom).filter(Boolean);
      return { p: presencesDe([a.c.id].concat(a.c.matchId ? ["dispo:" + a.c.matchId] : []), l, true), quoi: `la convocation de ${quand(a.c.date, a.c.heure)}`, conv: l.length, sansListe: !l.length }; }
    const m = a.m, c = compoDuMatch(m);
    if (c){ const l = (c.convoquesListe || []).map(j => j && j.nom).filter(Boolean); return { p: presencesDe([c.id, "dispo:" + m.id], l, true), quoi: quoiMatch(m), conv: l.length, sansListe: !l.length }; }
    return { p: presencesDe(["dispo:" + m.id], eff), quoi: quoiMatch(m), conv: 0, sansListe: !eff.length };
  }
  /* les plateaux de l'équipe et ses convocations sans match du calendrier (école de foot, tournois…) */
  function extrasEquipe(eq, jours){
    const pls = (S.matchsAnimation || []).filter(p => p && /^pl-/.test(String(p.id)) && (p.equipe === eq || eqDe3(p) === eq) && jours.includes(p.date));
    const lies = new Set([...(S.matchs || []).filter(m => m && m.equipe === eq).map(m => m.id), ...pls.map(p => p.id)]);
    const convs = (S.compos || []).filter(c => c && c.publie && c.equipe === eq && jours.includes(c.date)
      && !(c.matchId ? lies.has(c.matchId) : (S.matchs || []).some(m => m && m.equipe === eq && m.date === c.date)));
    return [...pls.map(p => ({ d: p.date, h: p.heure, m: p })), ...convs.map(c => ({ d: c.date, h: c.heure, c }))];
  }
  const JS3 = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
  function carteExtra(ev){
    const j = jd2(ev.d), passe = ev.d < auj();
    let titre, sous;
    if (ev.m){ const p = ev.m; titre = `⚽ ${/brassage/i.test(p.comp || "") ? "Brassage" : "Plateau"}${p.heure ? " · " + hTxt(p.heure) : ""}`; sous = p.dom ? "À domicile" : p.adv ? "Chez " + p.adv : ""; }
    else { const c = ev.c; titre = `📋 Convocation${c.heure ? " · " + hTxt(c.heure) : ""}`; sous = [c.adv, c.lieu].filter(Boolean).join(" · "); }
    return `<article class="ent-carte ent-match ${passe ? "passe" : ""}" ${ev.m ? `data-pres-pl="${H(ev.m.id)}"` : `data-pres-c="${H(ev.c.id)}"`} data-pres-d="${H(ev.d + (ev.h || ""))}">
      <div class="ent-date ${ev.d === auj() ? "auj" : ""}"><small>${JS3[(j.getDay() + 6) % 7]}</small><b>${j.getDate()}</b></div>
      <div class="ent-corps"><div class="ent-quoi"><b>${H(titre)}</b><small>${H(sous)}</small></div><div class="en-jauge"></div></div></article>`;
  }
  /* Entraînements : chaque séance et chaque match, les présences en clair */
  if (typeof window.panEntrainements === "function" && typeof ONG !== "undefined"){
    const avantPE = window.panEntrainements;
    window.panEntrainements = function(){
      const h = avantPE.apply(this, arguments);
      return ONG.transformer(h, r => {
        const eq = window.ACCES_COACH ? ACCES_COACH.eqEntrainement() : S.ui.eq, cat = window.ACCES_COACH ? ACCES_COACH.categorieDe(eq) : eq;
        const l0 = plusJ(lundi(auj()), 7 * (+S.ui.semaineEnt || 0)), jours = Array.from({ length: 7 }, (_, k) => plusJ(l0, k));
        const seance = cle => { let l = []; try { l = seancesSemaine(eq, cle.split(":").pop()); } catch(e){} return l.find(x => x.cle === cle) || null; };
        // les plateaux et les convocations seules, à leur place dans la semaine
        const extras = extrasEquipe(cat, jours);
        if (extras.length){
          let liste = r.querySelector(".ent-liste");
          if (!liste){ const v = r.querySelector(".ong-vide, .ent-vide"); if (v){ v.insertAdjacentHTML("afterend", `<div class="ent-liste"></div>`); v.remove(); } liste = r.querySelector(".ent-liste"); }
          const tri = a => { if (a.dataset.presD) return a.dataset.presD;
            if (a.dataset.presCle){ const s = seance(a.dataset.presCle); return a.dataset.presCle.split(":").pop() + ((s && s.heure) || ""); }
            const m = (S.matchs || []).find(x => x.id === a.dataset.presM); return m ? m.date + (m.heure || "") : ""; };
          if (liste) extras.forEach(ev => { const k = ev.d + (ev.h || ""), apres = [...liste.children].find(a => tri(a) > k);
            if (apres) apres.insertAdjacentHTML("beforebegin", carteExtra(ev)); else liste.insertAdjacentHTML("beforeend", carteExtra(ev)); });
          const js = r.querySelectorAll(".ent-jours > span"); jours.forEach((d, k) => { if (js[k] && extras.some(e => e.d === d)) js[k].classList.add("a"); });
        }
        r.querySelectorAll("[data-pres-cle],[data-pres-m],[data-pres-pl],[data-pres-c]").forEach(a => {
          let ev = null;
          if (a.dataset.presCle){ const s = seance(a.dataset.presCle); if (s) ev = { ent: s }; }
          else if (a.dataset.presM){ const m = (S.matchs || []).find(x => x.id === a.dataset.presM); if (m) ev = { m }; }
          else if (a.dataset.presPl){ const m = (S.matchsAnimation || []).find(x => x.id === a.dataset.presPl); if (m) ev = { m }; }
          else { const c = (S.compos || []).find(x => x && x.id === a.dataset.presC); if (c) ev = { c }; }
          if (!ev) return;
          const { p, quoi, conv, sansListe } = evPresences(eq, ev), total = Math.max(1, p.oui.length + p.non.length + p.sans.length);
          const j = a.querySelector(".en-jauge");
          if (j) j.innerHTML = `<i class="v" style="width:${p.oui.length / total * 100}%"></i><i class="r" style="width:${p.non.length / total * 100}%"></i>`;
          a.querySelectorAll(".en-compte,.en-avs,.en-det").forEach(x => x.remove());
          const html = blocPresences(p, { passe: a.classList.contains("passe"), conv, sansListe, eq: cat, quoi });
          if (j) j.insertAdjacentHTML("afterend", html); else { const c = a.querySelector(".ent-corps"); if (c) c.insertAdjacentHTML("beforeend", html); }
          const dem = a.querySelector('[data-a="prevenir-match"]'), act = a.querySelector(".pr-act");   // « Demander les dispos » avec les autres actions
          if (dem && act) act.appendChild(dem); else if (dem && a.classList.contains("passe")) dem.remove();
        });
      });
    };
  }
  /* Accueil : les présences des 7 prochains jours, équipe par équipe */
  function evsEquipe(eq, a, fin, sous){
    const dans = d => !!d && d >= a && d <= fin, evs = [], entEq = sous && window.ACCES_COACH ? ACCES_COACH.entDe(eq, sous) : eq;
    for (let k = 0; k < 2; k++){ let l = []; try { l = seancesSemaine(entEq, plusJ(a, 7 * k)); } catch(e){}
      l.forEach(s => { if (dans(s.date) && !evs.some(x => x.ent && x.ent.cle === s.cle)) evs.push({ d: s.date, h: s.heure, ent: s }); }); }
    (S.matchs || []).filter(m => m && m.equipe === eq && dans(m.date) && !estJoue(m) && (!window.ACCES_COACH || ACCES_COACH.matchPermis(m))
      && (!sous || eqDe3(m) === sous || eqDe3(m) === m.equipe)).forEach(m => evs.push({ d: m.date, h: m.heure, m }));
    evs.push(...extrasEquipe(eq, Array.from({ length: 7 }, (_, k) => plusJ(a, k))).filter(x => dans(x.d)));
    return evs.sort((x, y) => (x.d + (x.h || "")).localeCompare(y.d + (y.h || "")));
  }
  function blocSemaine(){
    if (typeof peutCoacher !== "function" || !peutCoacher()) return "";
    const a = auj(), fin = plusJ(a, 6), ici = lundi(a);
    let eqs = []; try { eqs = mesEquipesCoach() || []; } catch(e){}
    if (!eqs.length){ try { eqs = equipesAutorisees() || []; } catch(e){} }
    // « U15 · 2 » : ses séances, ses matchs et ses joueurs ; une catégorie entière : toute la catégorie
    const unites = [...new Map(eqs.map(n => { const cat = window.ACCES_COACH ? ACCES_COACH.categorieDe(n) : n, sous = cat !== n ? n : "";
      return [n, { nom: n, cat, sous }]; })).values()];
    const l = unites.map(u => ({ eq: u.nom, cat: u.cat, sous: u.sous, evs: evsEquipe(u.cat, a, fin, u.sous) })).filter(x => x.evs.length);
    if (!l.length) return "";
    const ligne = (eq, ev, avecEq) => { const u = l.find(x => x.eq === eq) || { cat: eq, sous: "" };
      const { p, sansListe } = evPresences(u.cat, ev, u.sous), d = jd2(ev.d), sem = Math.round((jd2(lundi(ev.d)) - jd2(ici)) / 6048e5);
      return `<li><button type="button" class="pa-l" data-pa-voir="${H(u.cat)}" data-pa-sous="${H(u.sous || "*")}" data-pa-sem="${sem}">
        <span class="pa-q">${avecEq ? `<b class="pa-eqn">${H(eq)}</b>` : ""}<span><b>${JC[d.getDay()]} ${d.getDate()}</b> ${H(ev.ent ? "🏃 Entraînement" : ev.c ? "📋 Convocation" : `⚽ ${estPlateau(ev.m) ? "Plateau" : "Match"}${ev.m.adv ? " · " + ev.m.adv : ""}`)}${ev.h ? " · " + H(hTxt(ev.h)) : ""}</span></span>
        <span class="pa-c"><b class="ok" title="Présents"><span aria-hidden="true">✅</span> ${p.oui.length}</b><b class="non" title="Absents"><span aria-hidden="true">❌</span> ${p.non.length}</b>${sansListe ? "" : `<b class="att${p.sans.length ? "" : " zero"}" title="Sans réponse"><span aria-hidden="true">⏳</span> ${p.sans.length}</b>`}</span>
        <span class="pa-fl" aria-hidden="true">›</span></button></li>`; };
    let corps;
    if (l.length <= 3) corps = l.map(x => `<article class="pa-eq"><header><b>${H(x.eq)}</b><button type="button" class="btn contour petit" data-pr-ecrire="${H(x.cat)}">💬 Écrire à l'équipe</button></header>
        <ul>${x.evs.slice(0, 4).map(ev => ligne(x.eq, ev, false)).join("")}</ul></article>`).join("");
    else {                                                                   // beaucoup d'équipes : le prochain rendez-vous de chacune
      const li = l.map(x => ligne(x.eq, x.evs[0], true));
      corps = `<article class="pa-eq pa-toutes"><ul>${li.slice(0, 6).join("")}</ul>${li.length > 6 ? `<details class="pa-plus"><summary>Voir les ${li.length - 6} autres équipes</summary><ul>${li.slice(6).join("")}</ul></details>` : ""}</article>`;
    }
    return `<section class="pa" aria-labelledby="pa-t"><h3 class="pa-t" id="pa-t">Présences des 7 prochains jours</h3>
      <p class="pa-s"><span aria-hidden="true">✅</span> présents · <span aria-hidden="true">❌</span> absents · <span aria-hidden="true">⏳</span> sans réponse. Touche une ligne pour voir les noms et relancer.</p>${corps}</section>`;
  }
  if (typeof window.panTableau === "function"){
    const avantPT = window.panTableau;
    window.panTableau = function(){ const h = avantPT.apply(this, arguments); let b = ""; try { b = blocSemaine(); } catch(e){ if (window.console) console.warn("présences", e); } return b + h; };
  }
  /* la messagerie : le groupe de l'équipe */
  const mgPrete = () => !!(S.heberge && S.compte);
  async function mgApi(params, corps){
    let r; try { r = await fetch((window.ASFP_API || "/api") + "/messagerie.php?" + new URLSearchParams(params).toString(), { method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }); } catch(e){ throw new Error("pas de connexion internet"); }
    let d = null; try { d = await r.json(); } catch(e){}
    if (!r.ok || !d || typeof d !== "object") throw new Error((d && d.erreur) || (r.status === 403 ? "tu n'as pas accès à ce groupe" : "la messagerie ne répond pas"));
    return d;
  }
  function ecrireEquipe(eq){
    if (!mgPrete()){ dire("La messagerie s'ouvre sur le site en ligne, une fois connecté.", true); return; }
    const clic = attr => { const b = document.createElement("button"); b.type = "button"; b.hidden = true; Object.entries(attr).forEach(([k, v]) => b.setAttribute(k, v)); document.body.appendChild(b); b.click(); b.remove(); };
    clic({ "data-mg-ouvrir": "" });
    setTimeout(() => clic({ "data-mg-groupe": eq }), 250);
  }
  async function relancer(bt){
    const eq = bt.dataset.prRelancer, quoi = bt.dataset.prQuoi; let noms = []; try { noms = JSON.parse(bt.dataset.prNoms); } catch(e){}
    if (!noms.length) return;
    if (!mgPrete()){ dire("La relance passe par la messagerie du site en ligne.", true); return; }
    const liste = noms.join(", "), texte = `📣 ${quoi.charAt(0).toUpperCase() + quoi.slice(1)} : il manque la réponse de ${liste}${/\.$/.test(liste) ? "" : "."} Merci de répondre dans l'espace joueur, onglet « À venir » : Présent ou Absent.`;
    if (!confirm(`Envoyer ce message dans le groupe ${eq} de la messagerie ?\n\n${texte}`)) return;
    bt.disabled = true;
    try { const o = await mgApi({ ouvrir: 1 }, { equipe: eq }); if (!o.id) throw new Error("réponse inattendue du serveur");
      await mgApi({ envoyer: 1 }, { conv: +o.id, texte }); dire(`📣 Relance envoyée dans le groupe ${eq}.`); }
    catch(err){ dire("Relance non envoyée : " + err.message + ".", true); }
    finally { bt.disabled = false; }
  }
  document.addEventListener("click", ev => {
    const t = ev.target && ev.target.closest ? ev.target : null; if (!t) return;
    const v = t.closest("[data-pa-voir]");
    if (v){
      S.ui.eq = v.dataset.paVoir; S.ui.sousEq = v.dataset.paSous || "*"; S.ui.semaineEnt = +v.dataset.paSem || 0;
      const b = document.createElement("button"); b.type = "button"; b.hidden = true; b.setAttribute("data-a", "onglet"); b.dataset.k = "entrainements";
      (document.getElementById("espace") || document.body).appendChild(b); b.click(); b.remove();         // comme un onglet touché
      window.scrollTo(0, 0); return;
    }
    const w = t.closest("[data-pr-ecrire]"); if (w){ ecrireEquipe(w.dataset.prEcrire); return; }
    const rl = t.closest("[data-pr-relancer]"); if (rl){ relancer(rl); return; }
  });
})();
</script>
