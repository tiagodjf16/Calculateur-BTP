(() => {
'use strict';

/* ---------- outils */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, c = '') => `<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const calme = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const cadre = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const euros = n => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ',')) + ' €';
const milliers = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const stock = (() => {
  let ok = false; const mem = {};
  try { localStorage.setItem('_ppf', '1'); localStorage.removeItem('_ppf'); ok = true; } catch (e) { /* aperçu sans stockage */ }
  return {
    lire(k, d) { try { const v = ok ? localStorage.getItem(k) : mem[k]; return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    ecrire(k, v) { const s = JSON.stringify(v); try { if (ok) { localStorage.setItem(k, s); return; } } catch (e) { /* plein */ } mem[k] = s; },
  };
})();
const etat = Object.assign({ profil: {}, inscriptions: [], panier: [], alertes: [], attente: [], prises: {}, score: { nous: 'Nous', eux: 'Eux', menes: [] }, geste: false, brouillon: null, reserve: null, compteur: {}, org: null }, stock.lire('ppf-proto-1', {}));
const sauve = () => stock.ecrire('ppf-proto-1', etat);

/* ---------- dates */
const jour = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const F = (o) => new Intl.DateTimeFormat('fr-FR', o);
const MOIS = F({ month: 'long' }), MOISC = F({ month: 'short' }), JSEM = F({ weekday: 'short' });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const numJour = d => (d.getDate() === 1 ? '1er' : String(d.getDate()));
function quand(e, long = true) {
  const a = jour(e.debut), b = jour(e.fin), an = a.getFullYear();
  const js = d => cap(JSEM.format(d).replace('.', '')) + '.';
  if (e.debut === e.fin) return `${js(a)} ${numJour(a)} ${MOIS.format(a)}${long ? ' ' + an : ''}`;
  const nb = Math.round((b - a) / 864e5);
  if (nb === 1 && a.getMonth() === b.getMonth()) return `${js(a)} ${numJour(a)} et ${js(b).toLowerCase()} ${numJour(b)} ${MOIS.format(b)}${long ? ' ' + an : ''}`;
  if (a.getMonth() === b.getMonth()) return `Du ${numJour(a)} au ${numJour(b)} ${MOIS.format(b)}${long ? ' ' + an : ''}`;
  return `Du ${numJour(a)} ${MOIS.format(a)} au ${numJour(b)} ${MOIS.format(b)}${long ? ' ' + an : ''}`;
}
const court = s => { const d = jour(s); return `${numJour(d)} ${MOIS.format(d)}`; };
const lendemain = s => { const d = new Date(jour(s).getTime() + 864e5); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
const jMoins = s => Math.ceil((jour(s) - new Date(new Date().toDateString())) / 864e5);

/* ---------- étapes */
const parId = id => ETAPES.find(e => e.id === id);
const restantes = e => (e.restantes == null ? null : Math.max(0, e.restantes - (etat.prises[e.id] || 0)));
const inscrit = e => etat.inscriptions.find(i => i.etape === e.id);
const inscrites = e => (e.deja || 0) + (etat.prises[e.id] || 0);
const licence = j => String(j.licence || '').replace(/\s/g, '');
// licences déjà engagées sur une étape : une même licence ne peut pas figurer dans deux équipes
const licencesPrises = id => { const m = {}; etat.inscriptions.filter(i => i.etape === id).forEach(i => (i.licences || []).forEach(l => { m[l] = i; })); return m; };

/* ---------- ce que l'organisateur ajoute ou règle (gardé sur cet appareil dans ce prototype) */
const ORG0 = () => ({ ouvert: false, etapes: [], reglages: {}, actus: [], videos: [], produits: [], prodMod: {}, resultats: [], points: [], presents: {} });
const BASE = { etapes: ETAPES.map(e => ({ ...e })), actus: ACTUS.slice(), videos: VIDEOS.slice(), produits: PRODUITS.map(p => ({ ...p })) };
const auj = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sansAccent = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
function applique() {
  etat.org = Object.assign(ORG0(), etat.org || {}); etat.compteur = etat.compteur || {};
  const o = etat.org, j = auj();
  const dejaBase = b => (b.places != null && b.restantes != null ? b.places - b.restantes : 0);
  ETAPES.length = 0;
  BASE.etapes.forEach(b => { const r = o.reglages[b.id] || {}; ETAPES.push({ ...b, ...r, deja: r.deja != null ? r.deja : dejaBase(b) }); });
  o.etapes.forEach(e => ETAPES.push({ ...e, deja: e.deja || 0, org: true }));
  ETAPES.forEach(e => {
    if (e.etat === 'termine' || e.etat === 'qualif') return;
    if (e.places != null) e.restantes = Math.max(0, e.places - e.deja);
    if (e.org && e.fin < j) e.etat = 'termine';
    else if (e.ouverture && e.ouverture > j) e.etat = 'bientot';
    else if (e.places != null) e.etat = restantes(e) > 0 ? 'ouvert' : 'complet';
  });
  const parDate = (a, b) => b.date.localeCompare(a.date);
  ACTUS.length = 0; ACTUS.push(...[...o.actus.filter(a => a.date <= j), ...BASE.actus].sort(parDate));
  VIDEOS.length = 0; VIDEOS.push(...[...o.videos, ...BASE.videos].sort(parDate));
  PRODUITS.length = 0; PRODUITS.push(...[...BASE.produits.map(p => ({ ...p, ...(o.prodMod[p.id] || {}) })), ...o.produits].filter(p => p.dispo !== false));
}
// Classement de la saison en cours : il se construit avec les points saisis par l'organisateur.
function lignes2027(c) {
  const m = new Map();
  etat.org.points.filter(p => p.circuit === c).reverse().forEach(p => {
    const k = sansAccent(p.nom), l = m.get(k) || [0, p.nom, p.club || '', '', 0, []];
    l[4] += p.pts; l[5].push(`${p.motif}${p.lieu ? ' à ' + p.lieu : ''} : ${p.pts} pt${p.pts > 1 ? 's' : ''}`); if (p.club) l[2] = p.club; m.set(k, l);
  });
  const L = [...m.values()].sort((a, b) => b[4] - a[4]);
  L.forEach((l, i) => { l[0] = i && L[i - 1][4] === l[4] ? L[i - 1][0] : i + 1; l[5] = l[5].join(' · '); });
  return L;
}
function infoEtat(e) {
  if (inscrit(e)) return { c: 'ouvert', t: 'Vous êtes inscrit' };
  const r = restantes(e);
  switch (e.etat) {
    case 'ouvert': return (e.places && r / e.places <= .1) ? { c: 'dernieres', t: 'Dernières places' } : { c: 'ouvert', t: 'Inscriptions ouvertes' };
    case 'complet': return { c: 'complet', t: 'Complet' };
    case 'bientot': return { c: 'bientot', t: `Ouvre le ${court(e.ouverture)}` };
    case 'qualif': return { c: 'qualif', t: 'Sur qualification' };
    default: return { c: 'termine', t: 'Terminée' };
  }
}
const puces = e => e.circuits.map(c => `<span class="puce ${c}">${CIRCUITS[c].nom}</span>`).join('') + `<span class="puce">${esc(e.format)}</span>` + (e.exemple ? '<span class="puce ex">Exemple</span>' : '');
const joueursPar = f => (/doublette/i.test(f) ? 2 : /t[êe]te/i.test(f) ? 1 : 3);
function blocDate(e) {
  const a = jour(e.debut), b = jour(e.fin);
  const txt = e.debut === e.fin ? String(a.getDate()) : (a.getMonth() === b.getMonth() ? `${a.getDate()}-${b.getDate()}` : `${a.getDate()}-${b.getDate()}`);
  return `<div class="date"><b class="chiffre${txt.length > 2 ? ' long' : ''}">${txt}</b><span>${MOISC.format(a).replace('.', '')}</span></div>`;
}
function carteEtape(e) {
  const i = infoEtat(e), r = restantes(e);
  let pied = `<span class="etat ${i.c}"><i></i>${i.t}</span>`;
  if (e.etat === 'ouvert' && r != null && !inscrit(e)) pied += `<span class="petit doux">${r} place${r > 1 ? 's' : ''} restante${r > 1 ? 's' : ''}</span>`;
  if (e.etat === 'termine' && e.resultats) pied = `<span class="etat termine">Résultats disponibles</span>`;
  return `<button class="carte etape ${e.etat}" data-go="etape/${e.id}">
    ${blocDate(e)}
    <div class="corps"><h4 class="affiche">${esc(e.ville)}</h4><div class="sous">${esc(e.niveau)}</div><div class="pied">${pied}</div><div class="pied">${puces(e)}</div></div>
  </button>`;
}

/* ---------- navigation */
const vue = $('#vue'), barre = $('#barre'), app = $('#app'), fixe = $('#fixe');
const ONGLETS = [['accueil', 'Accueil', 'accueil'], ['etapes', 'Étapes', 'etapes'], ['billets', 'Billets', 'billet'], ['classement', 'Classement', 'classement'], ['plus', 'Plus', 'plus']];
const pile = [];
let courante = null;
function aller(route, opt = {}) {
  if (courante && !opt.remplace && !opt.retour) pile.push({ route: courante, y: vue.scrollTop });
  if (opt.racine) pile.length = 0;
  if ($('#feuille').classList.contains('ouvert')) fermeFeuille();
  courante = route;
  rendre(opt);
}
function retour() {
  const b = etat.brouillon;
  if (courante.startsWith('inscription/') && b && b.pas > 1) { lisForm(); b.pas--; sauve(); return rendre({ retour: true, silence: true }); }
  const p = pile.pop();
  if (!p) return aller('accueil', { racine: true, retour: true });
  courante = p.route;
  rendre({ retour: true, y: p.y });
}
let nettoie = null, ongletCourant = '';
function rendre(opt = {}) {
  if (nettoie) { nettoie(); nettoie = null; }
  const [nom, ...args] = courante.split('/');
  const v = (VUES[nom] || VUES.accueil)(...args) || {};
  ongletCourant = v.onglet || 'accueil';
  try { if (location.hash !== '#' + ongletCourant) history.replaceState(null, '', '#' + ongletCourant); } catch (e) { /* aperçu */ }
  app.classList.toggle('sans-onglets', !!v.sansOnglets);
  vue.className = 'vue' + (v.pleine ? ' pleine' : '');
  vue.innerHTML = `<div class="page${opt.retour ? ' retour' : ''}${v.fixe ? ' avec-fixe' : ''}">${v.html}</div>`;
  fixe.innerHTML = v.fixe ? `<div class="fixe">${v.fixe}</div>` : '';
  dessineBarre(v);
  dessineOnglets(v.onglet);
  vue.scrollTop = opt.y || 0;
  majBarre();
  if (v.apres) nettoie = v.apres(vue) || null;
  if (!opt.silence) vue.focus({ preventScroll: true });
}
function dessineBarre(v) {
  const nb = etat.alertes.length + etat.attente.length;
  const cloche = `<button class="rond" data-act="alertes" aria-label="Mes alertes${nb ? ` (${nb})` : ''}">${ic('cloche')}${nb ? `<span class="pastille">${nb}</span>` : ''}</button>`;
  barre.dataset.image = v.pleine ? '1' : '';
  if (v.racine) {
    barre.innerHTML = `<img class="logo" src="${IMG.logo}" alt="" width="34" height="34"><span class="affiche marque">PPF <span>Tour</span></span><button class="demo" data-act="demo" aria-label="Démo : en savoir plus">Démo</button><span class="vide"></span>${v.action || ''}${cloche}<button class="rond" data-go="profil" aria-label="Mon profil">${ic('profil')}</button>`;
  } else {
    barre.innerHTML = `<button class="rond" data-act="retour" aria-label="${v.fermer ? 'Fermer' : 'Retour'}">${ic(v.fermer ? 'fermer' : 'retour')}</button><h1 class="affiche">${esc(v.titre || '')}</h1>${v.action || ''}`;
  }
}
function majBarre() {
  const img = barre.dataset.image === '1';
  const haut = vue.scrollTop < 40;
  barre.classList.toggle('pleine', !(img && haut));
  barre.classList.toggle('sur-image', img && haut);
}
vue.addEventListener('scroll', majBarre, { passive: true });
function dessineOnglets(actif) {
  const n = etat.inscriptions.length;
  $('#onglets').innerHTML = ONGLETS.map(([r, nom, icone]) => {
    const badge = r === 'billets' && n;
    return `<button data-go="${r}" data-racine="1" ${actif === r ? 'aria-current="page"' : ''}${badge ? ` aria-label="Billets (${n})"` : ''}>${ic(icone)}${badge ? `<span class="pastille">${n}</span>` : ''}<span>${nom}</span></button>`;
  }).join('');
}

/* ---------- messages et feuille */
let tToast;
function toast(msg, icone = 'ok') {
  const t = $('#toast'); t.innerHTML = `${ic(icone)}<span>${esc(msg)}</span>`; t.classList.add('ouvert');
  clearTimeout(tToast); tToast = setTimeout(() => t.classList.remove('ouvert'), 2800);
}
function copier(texte, ok) {
  // Si la copie automatique est refusée, on montre le texte pour le copier à la main.
  const non = () => feuille(`<h3 class="affiche">À copier</h3><p class="doux petit">La copie automatique n’est pas possible ici. Sélectionnez le texte puis copiez-le.</p><div class="champ"><label class="sr" for="acopier">Texte à copier</label><textarea id="acopier" readonly rows="4">${esc(texte)}</textarea></div><button class="btn2" data-act="ferme">Fermer</button>`);
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texte).then(() => { fermeFeuille(); toast(ok); }, non); else non(); } catch (e) { non(); }
}
let dernierFocus = null;
function feuille(html) {
  const f = $('#feuille'); dernierFocus = document.activeElement;
  f.innerHTML = `<span class="poignee"></span>${html}`; f.classList.add('ouvert'); $('#voile').classList.add('ouvert'); f.scrollTop = 0;
  setTimeout(() => f.focus({ preventScroll: true }), 60);
}
function fermeFeuille() {
  $('#feuille').classList.remove('ouvert'); $('#voile').classList.remove('ouvert');
  if (dernierFocus && document.contains(dernierFocus)) dernierFocus.focus({ preventScroll: true });
}
$('#voile').addEventListener('click', fermeFeuille);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#feuille').classList.contains('ouvert')) fermeFeuille(); });

/* ---------- image d'accueil : la boule tourne sur elle-même, une vue tous les 9° */
const orbite = { pos: 0, imgs: [], n: ORBITE.length };
function monteOrbite(zone) {
  const cv = $('canvas', zone), ctx = cv.getContext('2d'), N = orbite.n;
  let vivant = true, vit = 0, raf = 0, dernier = -1;
  const mod = i => ((Math.round(i) % N) + N) % N;
  // la boule roule aussi quand on fait défiler la page
  const ici = () => orbite.pos + (calme ? 0 : vue.scrollTop * N / 800);
  function charge(i) {
    if (orbite.imgs[i]) return orbite.imgs[i];
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { im.pret = true; if (vivant && mod(ici()) === i) dessine(true); };
    im.src = ORBITE[i]; orbite.imgs[i] = im; return im;
  }
  function dessine(force) {
    const i = mod(ici()); if (i === dernier && !force) return;
    let im = charge(i);
    // vue pas encore décodée : on garde celle qui est affichée ; au tout premier dessin, la plus proche déjà prête
    if (!im.pret && dernier < 0) { for (let k = 1; k < N / 2; k++) { const a = orbite.imgs[mod(i + k)], b = orbite.imgs[mod(i - k)]; if (a && a.pret) { im = a; break; } if (b && b.pret) { im = b; break; } } }
    if (im.pret) { ctx.drawImage(im, 0, 0, cv.width, cv.height); dernier = i; }
  }
  // chargement progressif : la vue courante d'abord, puis de proche en proche
  let k = 0; const ordre = [0]; for (let d = 1; d <= N / 2; d++) { ordre.push(d); if (d !== N - d) ordre.push(N - d); }
  (function suite() { if (!vivant || k >= ordre.length) return; const im = charge(mod(Math.round(orbite.pos) + ordre[k++])); if (im.pret) suite(); else { const f = im.onload; im.onload = () => { f(); setTimeout(suite, 12); }; im.onerror = () => setTimeout(suite, 12); } })();
  dessine(true);

  let x0 = 0, p0 = 0, tx = 0, tt = 0, glisse = false;
  const pas = () => zone.clientWidth * 0.31 * 2 * Math.PI / N;      // la surface de la boule suit le doigt
  function bas(e) { if (e.target.closest('button, a')) return; glisse = true; x0 = tx = e.clientX; p0 = orbite.pos; tt = e.timeStamp; vit = 0; cancelAnimationFrame(raf); try { zone.setPointerCapture(e.pointerId); } catch (er) { /* rien */ } }
  function bouge(e) {
    if (!glisse) return;
    orbite.pos = p0 + (e.clientX - x0) / pas(); dessine();
    const dt = Math.max(1, e.timeStamp - tt); vit = (e.clientX - tx) / pas() / dt; tx = e.clientX; tt = e.timeStamp;
    if (!etat.geste && Math.abs(e.clientX - x0) > 30) { etat.geste = true; sauve(); const g = $('.geste', zone); if (g) g.classList.add('vu'); }
  }
  function haut() { if (!glisse) return; glisse = false; if (calme) return; let t = performance.now(); (function inertie(now) { const dt = now - t; t = now; orbite.pos += vit * dt; vit *= Math.pow(.994, dt); dessine(); if (Math.abs(vit) > .0006 && vivant) raf = requestAnimationFrame(inertie); })(t); }
  zone.addEventListener('pointerdown', bas); zone.addEventListener('pointermove', bouge);
  zone.addEventListener('pointerup', haut); zone.addEventListener('pointercancel', haut);
  cv.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { orbite.pos += e.key === 'ArrowLeft' ? -1 : 1; dessine(); e.preventDefault(); } });
  // à l'ouverture, la boule finit de rouler puis se pose
  if (!calme && !orbite.vu) {
    orbite.vu = true; const t0 = performance.now(), d = 2800, de = -N * 0.35; orbite.pos = de;
    (function intro(now) { if (!vivant || glisse) return; const u = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - u, 3); orbite.pos = de * (1 - e); dessine(); if (u < 1) raf = requestAnimationFrame(intro); })(t0);
  }
  const roule = () => { if (vue.scrollTop < zone.offsetHeight) dessine(); };
  vue.addEventListener('scroll', roule, { passive: true });
  return () => { vivant = false; cancelAnimationFrame(raf); vue.removeEventListener('scroll', roule); };
}

/* ---------- carte de France en relief */
const VILLE_CARTE = { 'Nice Métropole': 'Nice' };
function carte3d(liste) {
  const [, , W, H] = FRANCE.viewBox;
  const svg = cls => `<svg class="${cls}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${FRANCE.path}"/></svg>`;
  const parVille = {};
  liste.forEach(e => { const k = VILLE_CARTE[e.ville] || e.ville; if (FRANCE.villes[k]) (parVille[k] = parVille[k] || []).push(e); });
  const ordre = { ouvert: 0, qualif: 1, bientot: 2, complet: 3, termine: 4 };
  const pins = Object.entries(parVille).map(([v, es]) => {
    const [x, y] = FRANCE.villes[v]; const meilleur = es.slice().sort((a, b) => ordre[a.etat] - ordre[b.etat])[0];
    return `<div class="epingle ${meilleur.etat}" data-ville="${esc(v)}" style="left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%"><button aria-label="${esc(v)} : ${es.length} étape${es.length > 1 ? 's' : ''}"><span class="nom">${esc(v)}</span><span class="tete"></span><span class="tige"></span></button></div>`;
  }).join('');
  return { html: `<div class="carte3d" id="carte3d" style="--a:-8deg"><div class="plan">${[5, 4, 3, 2, 1].map(z => `<svg class="couche" style="--z:${z}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${FRANCE.path}"/></svg>`).join('')}${svg('dessus')}${pins}</div><span class="aide">${ic('tourne', 's')} Faites pivoter la carte, touchez une ville</span></div><div id="villeChoisie"></div>`, parVille };
}
function monteCarte(racine, parVille) {
  const c = $('#carte3d', racine); if (!c) return;
  let a = -8, x0 = 0, a0 = 0, glisse = false, bouge = 0;
  c.addEventListener('pointerdown', e => { glisse = true; bouge = 0; x0 = e.clientX; a0 = a; });
  c.addEventListener('pointermove', e => { if (!glisse) return; bouge = Math.abs(e.clientX - x0); if (bouge > 6) { c.classList.add('glisse'); a = Math.max(-46, Math.min(30, a0 + (e.clientX - x0) * .3)); c.style.setProperty('--a', a + 'deg'); } });
  const fin = () => { glisse = false; c.classList.remove('glisse'); };
  c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin); c.addEventListener('pointerleave', fin);
  function choisir(v) {
    $$('.epingle', c).forEach(p => p.classList.toggle('actif', p.dataset.ville === v));
    $('#villeChoisie', racine).innerHTML = `<div class="liste" style="margin-top:6px">${parVille[v].map(carteEtape).join('')}</div>`;
  }
  c.addEventListener('click', e => { const p = e.target.closest('.epingle'); if (p && bouge < 8) choisir(p.dataset.ville); });
  const premier = Object.keys(parVille).find(v => parVille[v].some(e => e.etat === 'ouvert')) || Object.keys(parVille)[0];
  if (premier) choisir(premier);
}

/* ---------- code QR (version 1, correction L) : le numéro d'inscription */
function qr(texte) {
  const T = 21, donnees = [...texte].map(c => c.charCodeAt(0) & 255).slice(0, 17), bits = [];
  const pousse = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  pousse(4, 4); pousse(donnees.length, 8); donnees.forEach(b => pousse(b, 8));
  for (let i = 0; i < 4 && bits.length < 152; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const mots = []; for (let i = 0; i < bits.length; i += 8) mots.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0; mots.length < 19; p++) mots.push(p % 2 ? 0x11 : 0xEC);
  const exp = [], log = []; let x = 1;
  for (let i = 0; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; }
  for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
  const mul = (a, b) => (a && b ? exp[log[a] + log[b]] : 0);
  let gen = [1];
  for (let i = 0; i < 7; i++) { const g = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= mul(c, exp[i]); }); gen = g; }
  const reste = new Array(7).fill(0);
  mots.forEach(d => { const f = d ^ reste[0]; reste.shift(); reste.push(0); for (let j = 0; j < 7; j++) reste[j] ^= mul(gen[j + 1], f); });
  const tous = mots.concat(reste);
  const m = [...Array(T)].map(() => new Array(T).fill(false)), fn = [...Array(T)].map(() => new Array(T).fill(false));
  const pose = (cx, cy, v) => { m[cy][cx] = v; fn[cy][cx] = true; };
  const repere = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const xx = cx + dx, yy = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (xx >= 0 && xx < T && yy >= 0 && yy < T) pose(xx, yy, d !== 2 && d !== 4); } };
  repere(3, 3); repere(T - 4, 3); repere(3, T - 4);
  for (let i = 0; i < T; i++) { if (!fn[6][i]) pose(i, 6, i % 2 === 0); if (!fn[i][6]) pose(6, i, i % 2 === 0); }
  const fmt = 0x77C4, bit = i => ((fmt >> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) pose(8, i, bit(i));
  pose(8, 7, bit(6)); pose(8, 8, bit(7)); pose(7, 8, bit(8));
  for (let i = 9; i < 15; i++) pose(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) pose(T - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) pose(8, T - 15 + i, bit(i));
  pose(8, T - 8, true);
  let i = 0;
  for (let droite = T - 1; droite >= 1; droite -= 2) {
    if (droite === 6) droite = 5;
    for (let v = 0; v < T; v++) for (let j = 0; j < 2; j++) {
      const cx = droite - j, monte = ((droite + 1) & 2) === 0, cy = monte ? T - 1 - v : v;
      if (!fn[cy][cx] && i < tous.length * 8) { m[cy][cx] = ((tous[i >> 3] >> (7 - (i & 7))) & 1) === 1; i++; }
    }
  }
  for (let cy = 0; cy < T; cy++) for (let cx = 0; cx < T; cx++) if (!fn[cy][cx] && (cx + cy) % 2 === 0) m[cy][cx] = !m[cy][cx];
  return m;
}
function dessineQr(cv, texte) {
  const m = qr(texte), n = m.length, e = 8; cv.width = cv.height = n * e;
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#0c0d10';
  m.forEach((l, y) => l.forEach((v, x) => { if (v) c.fillRect(x * e, y * e, e, e); }));
}

/* ---------- billet */
function billetHtml(b, opt = {}) {
  const e = parId(b.etape);
  return `<div class="billet-zone"><div class="billet${opt.arrive ? ' arrive' : ''}" id="billet">
    <div class="face">
      <div class="tricolore"></div>
      <div class="haut">
        <div class="tete"><img src="${IMG.logo}" alt="" width="30" height="30"><span class="etiq">${esc(e.niveau)}</span><span class="etiq demo-b">Démo</span></div>
        <h3 class="affiche">${esc(e.ville)}</h3>
        <dl class="infos">
          <div><dt class="etiq">Date</dt><dd>${quand(e)}</dd></div>
          <div><dt class="etiq">Format</dt><dd>${esc(e.format)} · ${e.circuits.map(c => CIRCUITS[c].nom).join(' / ')}</dd></div>
          <div style="grid-column:1/-1"><dt class="etiq">Lieu</dt><dd>${esc(e.lieu || e.ville)}</dd></div>
        </dl>
      </div>
      <div class="coupe"></div>
      <div class="bas">
        <div><div class="etiq">${esc(b.equipe || 'Équipe')}</div><div class="chiffre numero">${esc(b.numero)}</div><div class="equipe">${b.joueurs.map(j => esc(j)).join('<br>')}</div></div>
        <canvas class="qr" data-qr="${esc(b.numero)}" role="img" aria-label="Code QR du numéro d’inscription ${esc(b.numero)}"></canvas>
      </div>
    </div>
    <div class="face dos">
      <div class="tricolore"></div>
      <h4 class="affiche">À la table de marque</h4>
      <ul>
        <li>Présentez ce billet et les licences de toute l’équipe.</li>
        <li>Une annulation à moins de 7 jours de l’étape n’est pas remboursée.</li>
        <li>Pour modifier votre équipe : ${esc(CONTACT.inscriptions)}</li>
        <li>En vous inscrivant, vous acceptez d’être filmé pour la Web TV PPF.</li>
        <li>Billet de démonstration : il ne vaut pas inscription.</li>
      </ul>
    </div>
  </div></div>`;
}
function monteBillet(racine) {
  $$('canvas.qr', racine).forEach(c => dessineQr(c, c.dataset.qr));
  const z = $('.billet-zone', racine), b = $('#billet', racine); if (!z || calme) return;
  const bouge = e => {
    const r = z.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
    b.classList.add('bouge'); b.style.setProperty('--ry', ((u - .5) * 16).toFixed(1) + 'deg'); b.style.setProperty('--rx', ((.5 - v) * 12).toFixed(1) + 'deg');
    b.style.setProperty('--gx', (u * 100).toFixed(0) + '%'); b.style.setProperty('--gy', (v * 100).toFixed(0) + '%');
  };
  const repos = () => { b.classList.remove('bouge'); b.style.setProperty('--ry', '0deg'); b.style.setProperty('--rx', '0deg'); };
  z.addEventListener('pointermove', bouge); z.addEventListener('pointerleave', repos); z.addEventListener('pointerup', repos); z.addEventListener('pointercancel', repos);
  b.addEventListener('animationend', () => b.classList.remove('arrive'));
}

/* ---------- vues */
const VUES = {};
let filtreClass = 'M';

VUES.accueil = () => {
  const une = ETAPES.find(e => e.etat === 'ouvert' && !e.exemple) || ETAPES.find(e => e.etat === 'ouvert');
  const gf = parId('gf27'), jg = jMoins(gf.debut), ju = jMoins(une.debut), r = restantes(une);
  const top = c => CLASSEMENTS[c].lignes.filter(l => l[0]).slice(0, 3).map(l => `<details class="rang p${l[0]}"><summary><span class="chiffre n">${l[0]}</span><span class="qui"><b>${esc(l[1])}</b><span>${esc(l[2])}</span></span><span class="pts"><b class="chiffre">${l[4]}</b><span>pts</span></span>${ic('suite', 's')}</summary><div class="detail"><span>${esc(l[5])}</span></div></details>`).join('');
  const html = `
  <section class="hero" id="hero" aria-label="Une boule de compétition à faire tourner">
    <canvas width="720" height="900" tabindex="0" role="img" aria-label="Boule de pétanque en acier carbone noir, stries fines et poids gravé, posée contre un but en buis. Flèches gauche et droite pour la faire tourner."></canvas>
    ${ORBITE.length > 1 ? `<span class="geste${etat.geste ? ' vu' : ''}">${ic('tourne', 's')} Faites tourner la boule</span>` : ''}
    <div class="texte">
      <span class="etat ouvert"><i></i>Inscriptions ouvertes${ju > 0 ? ` · J-${ju}` : ''}</span>
      <h2 class="affiche">${esc(une.ville)}</h2>
      <div class="ligne"><span>${quand(une)}</span><span class="doux">${esc(une.niveau)} · ${esc(une.format)}</span></div>
      <div class="cta"><button class="btn" data-go="${inscrit(une) ? 'billet/' + inscrit(une).numero : 'inscription/' + une.id}">${inscrit(une) ? 'Voir mon billet' : 'S’inscrire'}</button>${r != null ? `<span class="petit doux">${r} places<br>restantes</span>` : ''}</div>
    </div>
  </section>

  <section class="section" style="margin-top:22px">
    <button class="finale" data-go="etape/gf27" style="background-image:url(${IMG.or})">
      ${jg > 0 ? `<span class="compte"><b class="chiffre">J-${jg}</b></span>` : ''}
      <span class="etiq">Sur qualification</span>
      <h3 class="affiche">Grande Finale 2027</h3>
      <span class="petit">${quand(gf)}<br><span class="doux">${esc(gf.lieu)}, ${esc(gf.ville)}</span></span>
    </button>
  </section>

  <section class="section">
    <header><h2 class="affiche">Classement 2026</h2><a href="#" data-go="classement" data-racine="1">Tout voir ${ic('suite', 's')}</a></header>
    <div class="bloc"><div class="segments" role="group" aria-label="Circuit">${Object.keys(CIRCUITS).map(c => `<button data-act="topCircuit" data-arg="${c}" aria-pressed="${c === filtreClass}">${CIRCUITS[c].nom}</button>`).join('')}</div></div>
    <div class="rangs" id="top3" style="margin-top:6px">${top(filtreClass)}</div>
  </section>

  <section class="section">
    <header><h2 class="affiche">Web TV</h2>${fleches('les replays')}</header>
    <div class="defile" tabindex="0" role="group" aria-label="Replays de la Web TV">${VIDEOS.slice(0, 5).map(carteVideo).join('')}<button class="tout" data-go="webtv"><span>Tous les replays</span>${ic('suite')}</button></div>
  </section>

  <section class="section">
    <header><h2 class="affiche">Le circuit en chiffres</h2></header>
    <div class="cles">
      <div><b class="chiffre">16</b><span>étapes au PPF Tour</span></div>
      <div><b class="chiffre">+35 000</b><span>joueurs et joueuses</span></div>
      <div><b class="chiffre">+5</b><span>millions de vues</span></div>
      <div><b class="chiffre">2013</b><span>première finale, à Draguignan</span></div>
    </div>
  </section>

  <section class="section">
    <header><h2 class="affiche">Boutique</h2>${fleches('les articles')}</header>
    <div class="defile" tabindex="0" role="group" aria-label="Articles de la boutique">${PRODUITS.slice(0, 5).map(carteProduit).join('')}<button class="tout" data-go="boutique"><span>Toute la boutique</span>${ic('suite')}</button></div>
  </section>

  <section class="section">
    <header><h2 class="affiche">Actualités</h2><a href="#" data-go="actus">Toutes ${ic('suite', 's')}</a></header>
    <div class="lignes">${ACTUS.slice(0, 3).map(carteActu).join('')}</div>
  </section>

  <section class="section bloc">
    <div class="stries"></div>
    <p class="petit doux" style="margin-top:12px">Partenaires du circuit : ${PARTENAIRES.join(' · ')}</p>
  </section>`;
  return { html, racine: true, onglet: 'accueil', pleine: true, apres: r0 => monteOrbite($('#hero', r0)) };
};

const fleches = quoi => `<div class="fleches"><button data-act="defile" data-arg="-1" aria-label="Voir ${quoi} précédents">${ic('retour', 's')}</button><button data-act="defile" data-arg="1" aria-label="Voir ${quoi} suivants">${ic('suite', 's')}</button></div>`;
const glisseListe = (d, sens) => { const pas = d.firstElementChild ? d.firstElementChild.getBoundingClientRect().width + 12 : 200; d.scrollBy({ left: sens * pas, behavior: calme ? 'auto' : 'smooth' }); };
const carteVideo = (v) => `<a class="video" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener"><span class="vig" style="background-image:${IMG.yt[v.id] ? `url(${IMG.yt[v.id]})` : `url(https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg),url(${IMG.etape2})`}"><span class="lire">${ic('lire')}</span></span><span><b>${esc(v.titre)}</b><span>${esc(v.sous)}</span><span class="puce ${v.circuit}" style="margin-top:6px">${CIRCUITS[v.circuit].nom}</span></span></a>`;
const photoProduit = p => { const u = IMG.prod[p.id] || p.photo; return u ? `<span class="photo" style="background-image:url(${u})"></span>` : `<span class="photo vide">${ic('sac')}</span>`; };
const carteProduit = p => `<button class="produit" data-act="produit" data-arg="${p.id}">${photoProduit(p)}<span><b>${esc(p.nom)}</b><span>${euros(p.prix)}</span></span></button>`;
const carteActu = (a, i) => `<button class="actu" data-act="actu" data-arg="${ACTUS.indexOf(a)}"><span class="etiq">${cap(F({ day: 'numeric', month: 'long', year: 'numeric' }).format(jour(a.date)))}</span><h3>${esc(a.titre)}</h3><p>${esc(a.texte)}</p></button>`;

/* étapes */
const fEtapes = { saison: 2027, circuit: 'T', mode: 'liste' };
VUES.etapes = () => {
  const liste = ETAPES.filter(e => +e.debut.slice(0, 4) === fEtapes.saison && (fEtapes.circuit === 'T' || e.circuits.includes(fEtapes.circuit))).sort((a, b) => a.debut.localeCompare(b.debut) || a.ville.localeCompare(b.ville));
  let corps, apres = null;
  if (fEtapes.mode === 'carte') {
    const c = carte3d(liste); corps = c.html; apres = r => monteCarte(r, c.parVille);
    const hors = [...new Set(liste.filter(e => !FRANCE.villes[VILLE_CARTE[e.ville] || e.ville]).map(e => e.ville))];
    if (hors.length) corps += `<p class="petit doux bloc" style="margin-top:12px">Pas encore sur la carte, à retrouver dans la liste : ${esc(hors.join(', '))}.</p>`;
  } else {
    let mois = ''; corps = '';
    liste.forEach(e => { const m = cap(MOIS.format(jour(e.debut))); if (m !== mois) { corps += `${mois ? '</div>' : ''}<div class="mois"><h3 class="affiche">${m}</h3><div class="stries"></div></div><div class="liste">`; mois = m; } corps += carteEtape(e); });
    corps += liste.length ? '</div>' : '<p class="vide-liste">Aucune étape pour ce circuit.</p>';
  }
  const nb = liste.length;
  const html = `<div class="entete">
      <h2 class="affiche">Étapes ${fEtapes.saison}</h2>
      <div class="outils"><div class="segments" role="group" aria-label="Saison">${[...new Set(ETAPES.map(e => +e.debut.slice(0, 4)))].sort((a, b) => b - a).slice(0, 3).map((s, _, l) => `<button data-act="saison" data-arg="${s}" aria-pressed="${s === fEtapes.saison}">${l.length > 2 ? s : 'Saison ' + s}</button>`).join('')}</div>
      <button class="btn2" data-act="mode" aria-label="${fEtapes.mode === 'liste' ? 'Voir la carte' : 'Voir la liste'}">${ic(fEtapes.mode === 'liste' ? 'carte' : 'liste')}${fEtapes.mode === 'liste' ? 'Carte' : 'Liste'}</button></div>
    </div>
    <div class="filtres" role="group" aria-label="Circuit">${[['T', 'Tous'], ['M', 'Masculin'], ['F', 'Féminin'], ['V', 'Vétérans']].map(([k, n]) => `<button data-act="circuit" data-arg="${k}" aria-pressed="${k === fEtapes.circuit}">${n}</button>`).join('')}</div>
    ${fEtapes.saison === 2027 ? `<p class="note">${ic('info', 's')}<span>Les Vans et la Grande Finale sont repris du site PPF. Les étapes marquées « Exemple » montrent les autres états d’une inscription ; leurs dates sont indicatives.</span></p>` : fEtapes.saison > 2027 ? `<p class="petit doux bloc" style="margin-top:14px">${nb} rendez-vous annoncé${nb > 1 ? 's' : ''} pour ${fEtapes.saison}.</p>` : `<p class="petit doux bloc" style="margin-top:14px">${nb} rendez-vous disputés. Touchez une étape pour ses résultats.</p>`}
    ${corps}`;
  return { html, racine: true, onglet: 'etapes', apres };
};

VUES.etape = id => {
  const e = parId(id); if (!e) return VUES.etapes();
  const i = infoEtat(e), r = restantes(e), j = jMoins(e.debut), deja = inscrit(e);
  const faits = [['Date', quand(e)], ['Lieu', `${e.lieu ? e.lieu : e.ville}${e.lieu && !e.lieu.includes(e.ville) ? ', ' + e.ville : ''}${e.dep ? ` (${e.dep})` : ''}`], ['Format', e.format], ['Circuit', e.circuits.map(c => CIRCUITS[c].nom).join(', ')]];
  if (e.organisateur) faits.push(['Club organisateur', e.organisateur]);
  if ((e.etat === 'ouvert' || e.etat === 'complet') && e.places != null) faits.push(['Équipes', `${milliers(e.places)} au maximum`], ['Places restantes', milliers(r)]);
  if (e.tarif && e.etat !== 'termine') faits.push(['Inscription', `${euros(e.tarif)} par équipe${e.exemple || e.org ? '' : ' (montant d’exemple)'}`]);
  (e.faits || []).forEach(f => faits.push(f));
  let action = '';
  if (deja) action = `${e.etat === 'ouvert' ? `<button class="btn2" data-go="inscription/${e.id}">Autre équipe</button>` : ''}<button class="btn" data-go="billet/${deja.numero}">Voir mon billet</button>`;
  else if (e.etat === 'ouvert') action = `<div class="prix"><b class="chiffre">${e.tarif ? euros(e.tarif) : 'Gratuit'}</b>${e.tarif ? '<span class="petit doux">l’équipe</span>' : ''}</div><button class="btn" data-go="inscription/${e.id}">S’inscrire</button>`;
  else if (e.etat === 'complet') action = `<button class="btn bleu large" data-act="attente" data-arg="${e.id}">${etat.attente.includes(e.id) ? 'Quitter la liste d’attente' : 'Rejoindre la liste d’attente'}</button>`;
  else if (e.etat === 'bientot') action = `<button class="btn bleu large" data-act="alerte" data-arg="${e.id}">${etat.alertes.includes(e.id) ? 'Alerte activée' : 'Me prévenir à l’ouverture'}</button>`;
  else if (e.etat === 'qualif') action = `<button class="btn clair large" data-go="classement" data-racine="1">Listes pré-qualificatives</button>`;
  else if (e.resultats) action = `<a class="btn clair large" href="${e.resultats}" target="_blank" rel="noopener">Voir les résultats ${ic('externe', 's')}</a>`;
  const jauge = e.places && e.etat !== 'bientot' ? `<div class="jauge ${i.c}" role="img" aria-label="${e.places - r} équipes inscrites sur ${e.places}"><i style="width:${Math.round((e.places - r) / e.places * 100)}%"></i></div>` : '';
  const sc = etat.org.resultats.filter(x => x.etape === e.id);
  const html = `
    <div class="couv" style="background-image:url(${IMG[e.image] || IMG.etape1})">
      <div style="display:flex;flex-wrap:wrap;gap:6px">${puces(e)}</div>
      <h2 class="affiche">${esc(e.ville)}</h2>
    </div>
    <div class="bloc" style="display:grid;gap:16px;margin-top:6px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><span class="etat ${i.c}"><i></i>${i.t}</span>${j > 0 ? `<span class="compte"><b class="chiffre">J-${j}</b></span>` : ''}</div>
      ${jauge}
      <p class="prose"><strong style="color:var(--blanc)">${esc(e.niveau)}.</strong> ${esc(e.texte || (e.etat === 'termine' && !e.org ? 'Étape disputée. Le tableau complet est publié sur le site des résultats PPF.' : ''))}</p>
      <dl class="faits">${faits.map(([k, v]) => `<div><dt class="etiq">${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${e.etat !== 'termine' ? `<div class="rangee">
        <button class="btn2" data-act="agenda" data-arg="${e.id}">${ic('agenda', 's')}Ajouter à l’agenda</button>
        <a class="btn2" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((e.lieu || '') + ' ' + e.ville)}" target="_blank" rel="noopener">${ic('route', 's')}Itinéraire</a>
        <button class="btn2" data-act="partage" data-arg="${e.id}">${ic('partage', 's')}Partager</button>
      </div>` : ''}
      ${sc.length ? `<div><div class="stries"></div><h3 class="affiche sous-titre">Scores</h3><div class="scores" style="padding:0">${sc.map(ligneScore).join('')}</div></div>` : ''}
      ${e.etat === 'ouvert' || e.etat === 'complet' || e.etat === 'bientot' ? `<div><div class="stries"></div><h3 class="affiche sous-titre">Avant de vous inscrire</h3><ul class="prose" style="display:grid;gap:8px;font-size:14px"><li>Licence obligatoire auprès d’une fédération membre de la FIPJP.</li><li>Annulation à moins de 7 jours : inscription non remboursée.</li><li>Les parties peuvent être filmées et diffusées sur la Web TV PPF.</li></ul><button class="lien" data-go="reglement">Lire le règlement ${ic('suite', 's')}</button></div>` : ''}
    </div>`;
  return { html, titre: e.titre, onglet: 'etapes', pleine: true, fixe: action };
};

/* inscription */
function brouillon(e) {
  if (!etat.brouillon || etat.brouillon.etape !== e.id) {
    const n = joueursPar(e.format), p = inscrit(e) ? {} : etat.profil;   // une autre équipe : on ne reprend pas le capitaine déjà inscrit
    etat.brouillon = { etape: e.id, pas: 1, equipe: '', joueurs: [...Array(n)].map((_, k) => (k === 0 ? { nom: p.nom || '', prenom: p.prenom || '', licence: p.licence || '', club: p.club || '' } : { nom: '', prenom: '', licence: '', club: '' })), mail: p.mail || '', tel: p.tel || '', regle: false, paiement: 'carte' };
  }
  return etat.brouillon;
}
const champ = (id, label, val, attrs = '', aide = '') => `<div class="champ" data-champ="${id}"><label for="${id}">${label}</label><input id="${id}" name="${id}" value="${esc(val)}" ${attrs}>${aide ? `<span class="aide">${aide}</span>` : ''}</div>`;
const GARDE = 10 * 60 * 1000;   // une place est gardée 10 minutes, le temps de remplir et de payer
const tenue = id => !!(etat.reserve && etat.reserve.etape === id && etat.reserve.fin > Date.now());
const minSec = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
let rangFile = 0, rang0 = 0;
VUES.file = id => {
  const e = parId(id);
  if (!rangFile) rangFile = rang0 = 14 + Math.floor(Math.random() * 28);
  const html = `<div class="salle">
    <span class="tourne" style="background-image:url(${IMG.tour})"></span>
    <span class="etiq">${esc(e.ville)} · file d’attente</span>
    <div class="chiffre rang-file" id="rangFile">${rangFile}</div>
    <h2 class="affiche" id="texteFile" role="status">équipes avant vous</h2>
    <div class="avance"><i id="avanceFile"></i></div>
    <p class="doux" style="max-width:31ch">Beaucoup d’équipes s’inscrivent en même temps. Gardez cette page ouverte : à votre tour, une place vous est gardée 10 minutes.</p>
    <p class="note">${ic('info', 's')}<span>File simulée pour la démonstration. <button class="lien" style="min-height:0;display:inline" data-act="passeFile" data-arg="${e.id}">Passer</button></span></p>
  </div>`;
  return { html, titre: 'Inscription', fermer: true, sansOnglets: true, apres: () => {
    const t = setInterval(() => {
      rangFile = Math.max(0, rangFile - 1 - Math.floor(Math.random() * 3));
      const n = $('#rangFile'), a = $('#avanceFile'); if (n) n.textContent = rangFile; if (a) a.style.width = Math.round((1 - rangFile / rang0) * 100) + '%';
      if (rangFile === 0) { clearInterval(t); const x = $('#texteFile'); if (x) x.textContent = 'c’est à vous'; setTimeout(() => { if (courante === 'inscription/' + id && !tenue(id)) ACT.passeFile(id); }, 500); }
    }, 430);
    return () => clearInterval(t);
  } };
};
function expire() {
  etat.reserve = null; sauve();
  feuille(`<h3 class="affiche">Temps écoulé</h3><p class="doux">Votre inscription n’a pas été validée dans les 10 minutes : la place est remise en jeu pour les autres équipes. Ce que vous avez saisi est conservé.</p><button class="btn large" data-act="reprend">Reprendre mon inscription</button>`);
}
VUES.inscription = id => {
  const e = parId(id); if (!e || e.etat !== 'ouvert') return VUES.etape(id);
  if (!tenue(id)) { if (e.file) return VUES.file(id); etat.reserve = { etape: id, fin: Date.now() + GARDE }; sauve(); }
  const b = brouillon(e), n = b.joueurs.length;
  const pas = `<div class="pas" role="img" aria-label="Étape ${b.pas} sur 3">${[1, 2, 3].map(k => `<i class="${k <= b.pas ? 'fait' : ''}"></i>`).join('')}</div>`;
  const tete = (t, s) => `<div class="bloc" style="margin:18px 0 16px"><span class="etiq">${esc(e.ville)} · ${quand(e, false)} · étape ${b.pas}/3</span><h2 class="affiche titre-pas">${t}</h2>${s ? `<p class="petit doux" style="margin-top:8px">${s}</p>` : ''}</div>`;
  let corps, bouton;
  if (b.pas === 1) {
    corps = tete('Votre équipe', `${e.format} : ${n} joueur${n > 1 ? 's' : ''}. Le numéro figure sur chaque licence.`) + `<form class="form" id="f" novalidate>
      ${champ('equipe', 'Nom de l’équipe (facultatif)', b.equipe, 'autocomplete="off" maxlength="40"')}
      ${b.joueurs.map((j, k) => `<fieldset class="carte joueur" style="border:1px solid var(--trait);margin:0;min-width:0">
        <header><b class="affiche">${k === 0 ? 'Capitaine' : 'Joueur ' + (k + 1)}</b>${k === 0 ? `<button type="button" class="lien" data-act="exemple">Remplir un exemple</button>` : ''}</header>
        <div class="duo">${champ(`prenom${k}`, 'Prénom', j.prenom, 'autocomplete="off" required')}${champ(`nom${k}`, 'Nom', j.nom, 'autocomplete="off" required')}</div>
        <div class="duo">${champ(`licence${k}`, 'N° de licence', j.licence, 'inputmode="numeric" autocomplete="off" required', '6 à 10 chiffres')}${champ(`club${k}`, 'Club', j.club, 'autocomplete="off" required')}</div>
      </fieldset>`).join('')}
    </form>`;
    bouton = 'Continuer';
  } else if (b.pas === 2) {
    corps = tete('Vos coordonnées', 'Le billet et les informations de l’étape sont envoyés au capitaine.') + `<form class="form" id="f" novalidate>
      ${champ('mail', 'E-mail du capitaine', b.mail, 'type="email" inputmode="email" autocomplete="email" required')}
      ${champ('tel', 'Téléphone', b.tel, 'type="tel" inputmode="tel" autocomplete="tel" required', 'Pour vous joindre le jour de l’étape')}
      <label class="coche" data-champ="regle"><input type="checkbox" id="regle" ${b.regle ? 'checked' : ''}><span>J’ai lu le règlement du PPF Tour : licence obligatoire, annulation non remboursée à moins de 7 jours, parties filmées pour la Web TV. <button type="button" class="lien" style="min-height:0;display:inline" data-act="regleFeuille">Lire</button></span></label>
    </form>`;
    bouton = 'Continuer';
  } else {
    corps = tete('Récapitulatif') + `<div class="form">
      <dl class="carte recap">
        <div><dt>Étape</dt><dd>${esc(e.ville)}<br><span class="doux" style="font-weight:400">${quand(e)}</span></dd></div>
        <div><dt>Format</dt><dd>${esc(e.format)} · ${e.circuits.map(c => CIRCUITS[c].nom).join(' / ')}</dd></div>
        ${b.equipe ? `<div><dt>Équipe</dt><dd>${esc(b.equipe)}</dd></div>` : ''}
        ${b.joueurs.map((j, k) => `<div><dt>${k === 0 ? 'Capitaine' : 'Joueur ' + (k + 1)}</dt><dd>${esc(j.prenom)} ${esc(j.nom)}<br><span class="doux" style="font-weight:400">Licence ${esc(j.licence)} · ${esc(j.club)}</span></dd></div>`).join('')}
        <div><dt>Contact</dt><dd>${esc(b.mail)}<br><span class="doux" style="font-weight:400">${esc(b.tel)}</span></dd></div>
        <div class="total"><dt>À régler</dt><dd class="chiffre">${euros(e.tarif)}</dd></div>
      </dl>
      <div class="choix" role="radiogroup" aria-label="Moyen de paiement">
        <label><input type="radio" name="paiement" value="carte" ${b.paiement === 'carte' ? 'checked' : ''}>Carte bancaire</label>
        <label><input type="radio" name="paiement" value="mobile" ${b.paiement === 'mobile' ? 'checked' : ''}>Apple Pay ou Google Pay</label>
      </div>
      <p class="note" style="margin:0">${ic('info', 's')}<span>Paiement simulé dans ce prototype : aucune carte n’est demandée et rien n’est débité.</span></p>
      <button class="lien" data-act="pas" data-arg="1" style="justify-self:start">Modifier l’équipe</button>
    </div>`;
    bouton = `Payer ${euros(e.tarif)} et valider`;
  }
  const reste = () => Math.max(0, Math.round((etat.reserve.fin - Date.now()) / 1000));
  return { html: pas + corps, titre: 'Inscription', fermer: b.pas === 1, sansOnglets: true,
    action: `<span class="reserve" id="reserve" role="timer" aria-label="Temps restant pour valider : place gardée">${ic('horloge', 's')}<span>${minSec(reste())}</span></span>`,
    fixe: `<button class="btn large" data-act="suivant" id="suivant">${bouton}</button>`,
    apres: r => {
      const f = $('#f', r); if (f) f.addEventListener('input', lisForm);
      const t = setInterval(() => {
        if (!tenue(id)) { clearInterval(t); return expire(); }
        const s = reste(), c = $('#reserve'); if (c) { c.lastElementChild.textContent = minSec(s); c.classList.toggle('presse', s <= 60); }
      }, 1000);
      return () => clearInterval(t);
    } };
};
function lisForm() {
  const b = etat.brouillon; if (!b) return;
  const v = id => { const el = document.getElementById(id); return el ? el.value.trim() : null; };
  if (b.pas === 1) { b.equipe = v('equipe') ?? b.equipe; b.joueurs.forEach((j, k) => ['prenom', 'nom', 'licence', 'club'].forEach(c => { const x = v(c + k); if (x != null) j[c] = x; })); }
  if (b.pas === 2) { b.mail = v('mail') ?? b.mail; b.tel = v('tel') ?? b.tel; const r = document.getElementById('regle'); if (r) b.regle = r.checked; }
  sauve();
}
function erreur(id, msg) {
  const c = document.querySelector(`[data-champ="${id}"]`); if (!c) return;
  c.classList.add('faux'); const i = $('input, select, textarea', c);
  if (i && i.type === 'checkbox') { const m = document.createElement('span'); m.className = 'erreur'; m.id = id + '-err'; m.textContent = msg; c.appendChild(m); i.setAttribute('aria-describedby', m.id); return; }
  if (i) { i.setAttribute('aria-invalid', 'true'); let s = $('.erreur', c); if (!s) { s = document.createElement('span'); s.className = 'erreur'; s.id = id + '-err'; c.appendChild(s); i.setAttribute('aria-describedby', s.id); } s.textContent = msg; }
}
function nettoieErreurs() { $$('.faux').forEach(c => { c.classList.remove('faux'); const s = $('.erreur', c); if (s) s.remove(); const i = $('input, select, textarea', c); if (i) i.removeAttribute('aria-invalid'); }); }
function valide(b) {
  nettoieErreurs();
  const faux = [], prises = licencesPrises(b.etape);
  if (b.pas === 1) b.joueurs.forEach((j, k) => {
    if (!j.prenom) faux.push([`prenom${k}`, 'Indiquez le prénom']);
    if (!j.nom) faux.push([`nom${k}`, 'Indiquez le nom']);
    if (!/^\d{6,10}$/.test(j.licence.replace(/\s/g, ''))) faux.push([`licence${k}`, j.licence ? '6 à 10 chiffres, sans lettre' : 'Indiquez le numéro']);
    else if (b.joueurs.findIndex(o => licence(o) === licence(j)) !== k) faux.push([`licence${k}`, 'Licence déjà saisie']);
    else if (prises[licence(j)]) faux.push([`licence${k}`, `Déjà inscrit à cette étape : ${prises[licence(j)].equipe || 'billet ' + prises[licence(j)].numero}`]);
    if (!j.club) faux.push([`club${k}`, 'Indiquez le club']);
  });
  if (b.pas === 2) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(b.mail)) faux.push(['mail', b.mail ? 'Adresse incomplète, par exemple nom@domaine.fr' : 'Indiquez votre e-mail']);
    if (b.tel.replace(/\D/g, '').length < 10) faux.push(['tel', b.tel ? 'Numéro incomplet : 10 chiffres' : 'Indiquez un téléphone']);
    if (!b.regle) faux.push(['regle', 'Cochez cette case pour continuer']);
  }
  faux.forEach(([id, m]) => erreur(id, m));
  if (faux.length) { const el = document.getElementById(faux[0][0]); if (el) { el.focus({ preventScroll: true }); vue.scrollTo({ top: vue.scrollTop + el.getBoundingClientRect().top - vue.getBoundingClientRect().top - vue.clientHeight * .4, behavior: calme ? 'auto' : 'smooth' }); } toast(faux[0][0] === 'regle' && faux.length === 1 ? 'Cochez la case du règlement pour continuer' : `${faux.length} champ${faux.length > 1 ? 's' : ''} à vérifier`, 'info'); }
  return !faux.length;
}
function retire(num) {
  const i = etat.inscriptions.findIndex(x => x.numero === num); if (i < 0) return;
  const b = etat.inscriptions[i]; etat.prises[b.etape] = Math.max(0, (etat.prises[b.etape] || 1) - 1); etat.inscriptions.splice(i, 1); delete etat.org.presents[num]; applique(); sauve();
}
function numero(e) {
  const mots = e.ville.normalize('NFD').replace(/[^A-Za-z -]/g, '').split(/[ -]+/).filter(Boolean);
  const code = (mots.length > 1 ? mots.map(w => w[0]).join('') : mots[0] || '').toUpperCase().padEnd(2, 'X').slice(0, 2);
  // le compteur ne redescend jamais : un numéro annulé n'est pas redonné à une autre équipe
  const rang = etat.compteur[e.id] = Math.max(etat.compteur[e.id] || 0, inscrites(e)) + 1;
  return `PPF-${e.debut.slice(2, 4)}-${code}-${String(rang).padStart(4, '0')}`;
}

VUES.confirme = num => {
  const b = etat.inscriptions.find(i => i.numero === num); if (!b) return VUES.billets();
  const e = parId(b.etape);
  const html = `<div class="succes" style="margin-top:8px"><span class="ok-rond">${ic('ok')}</span><h2 class="affiche">C’est inscrit</h2><p class="doux" style="max-width:30ch">Rendez-vous ${quand(e).toLowerCase()}. Votre billet reste disponible dans l’onglet Billets.</p></div>
    <p class="note" style="margin-top:14px">${ic('info', 's')}<span>Inscription de démonstration : elle n’est pas transmise à PPF et ne réserve aucune place.</span></p>
    <div style="margin-top:18px">${billetHtml(b, { arrive: true })}</div>
    <div class="bloc rangee" style="margin-top:22px"><button class="btn2" data-act="agenda" data-arg="${e.id}">${ic('agenda', 's')}Ajouter à l’agenda</button><button class="btn2" data-act="partage" data-arg="${e.id}">${ic('partage', 's')}Prévenir l’équipe</button></div>`;
  return { html, titre: 'Inscription validée', fermer: true, sansOnglets: true, fixe: `<button class="btn clair large" data-go="billets" data-racine="1">Voir mes billets</button>`, apres: monteBillet };
};

VUES.billets = () => {
  const l = etat.inscriptions;
  let html;
  if (!l.length) {
    const ex = { etape: 'lv27', numero: 'PPF-27-LV-0000', equipe: 'Votre équipe', joueurs: ['Capitaine', 'Joueur 2', 'Joueur 3'] };
    html = `<div class="entete"><h2 class="affiche">Mes billets</h2><p class="doux">Aucune inscription pour l’instant. Voici à quoi ressemblera votre billet : penchez-le, puis retournez-le.</p></div>
      ${billetHtml(ex)}
      <div class="bloc rangee" style="margin-top:20px"><button class="btn2" data-act="retourne">${ic('tourne', 's')}Retourner le billet</button></div>
      <div class="bloc" style="margin-top:22px"><button class="btn large" data-go="etapes" data-racine="1">Choisir une étape</button></div>`;
  } else {
    html = `<div class="entete"><h2 class="affiche">Mes billets</h2></div><div class="liste">${l.map(b => { const e = parId(b.etape); return `<button class="carte etape" data-go="billet/${b.numero}">${blocDate(e)}<div class="corps"><h4 class="affiche">${esc(e.ville)}</h4><div class="sous">${esc(b.numero)} · ${esc(b.joueurs.join(', '))}</div><div class="pied"><span class="etat ouvert"><i></i>Inscription validée</span></div></div></button>`; }).join('')}</div>
      <div class="bloc" style="margin-top:22px"><button class="btn2" style="width:100%" data-go="etapes" data-racine="1">Ajouter une étape</button></div>`;
  }
  return { html, racine: true, onglet: 'billets', apres: monteBillet };
};
VUES.billet = num => {
  const b = etat.inscriptions.find(i => i.numero === num); if (!b) return VUES.billets();
  const e = parId(b.etape), j = jMoins(e.debut);
  const html = `<div style="margin-top:10px">${billetHtml(b)}</div>
    <div class="bloc rangee" style="margin-top:20px"><button class="btn2" data-act="retourne">${ic('tourne', 's')}Retourner</button><button class="btn2" data-act="agenda" data-arg="${e.id}">${ic('agenda', 's')}Agenda</button><button class="btn2" data-act="partage" data-arg="${e.id}">${ic('partage', 's')}Partager</button></div>
    <div class="bloc" style="margin-top:22px;display:grid;gap:12px"><div class="stries"></div>
      <button class="ligne-lien" data-go="etape/${e.id}"><span><b>Fiche de l’étape</b><span>${quand(e)}</span></span>${ic('suite', 's')}</button>
      <button class="btn2 danger" data-act="annule" data-arg="${b.numero}">${ic('poubelle', 's')}Annuler l’inscription</button>
      <p class="petit doux">${j > 7 ? 'Annulation possible sans frais jusqu’à 7 jours avant l’étape.' : 'À moins de 7 jours de l’étape, l’inscription n’est pas remboursée.'}</p></div>`;
  return { html, titre: 'Mon billet', onglet: 'billets', apres: monteBillet };
};

/* classement */
let rech = '', saisonClass = 2026;
function lignesClass(c, q = '') {
  const n = sansAccent, en27 = saisonClass === 2027;
  const l = (en27 ? lignes2027(c) : CLASSEMENTS[c].lignes).filter(x => !q || n(x[1] + ' ' + x[2] + ' ' + x[3]).includes(n(q)));
  if (!l.length) return en27 ? `<p class="vide-liste">${q ? 'Aucun joueur ne correspond.' : 'Aucun point attribué dans ce circuit pour l’instant.'}</p>` : '<p class="vide-liste">Aucun joueur ne correspond dans les premières places. La liste complète est publiée sur le site PPF.</p>';
  return l.map(x => `<details class="rang ${x[0] && x[0] <= 3 ? 'p' + x[0] : ''}"><summary><span class="chiffre n">${x[0] || '–'}</span><span class="qui"><b>${esc(x[1])}</b><span>${esc([x[2], x[3]].filter(Boolean).join(' · ') || 'Club non renseigné')}</span></span><span class="pts"><b class="chiffre">${x[4]}</b><span>pts</span></span>${ic('suite', 's')}</summary><div class="detail">${x[7] ? `<span class="puce" style="justify-self:start">${esc(x[7])}</span>` : ''}<span>${esc(x[5])}</span>${x[6] ? `<span class="prime">Prime du classement : ${milliers(x[6])} €</span>` : ''}</div></details>`).join('');
}
VUES.classement = () => {
  const C = CLASSEMENTS[filtreClass], a27 = etat.org.points.length > 0; if (!a27) saisonClass = 2026;
  const en27 = saisonClass === 2027;
  const html = `<div class="podium" style="background-image:url(${IMG.podium})"><span class="etiq">PPF Tour ${en27 ? '2027 · classement en cours' : '2026 · classement final'}</span><h2 class="affiche">Classement</h2></div>
    <div class="bloc" style="display:grid;gap:14px;margin-top:4px">
      ${a27 ? `<div class="filtres" style="padding:0" role="group" aria-label="Saison">${[[2027, '2027 en cours'], [2026, '2026 final']].map(([s, t]) => `<button data-act="classSaison" data-arg="${s}" aria-pressed="${s === saisonClass}">${t}</button>`).join('')}</div>` : ''}
      <div class="segments" role="group" aria-label="Circuit">${Object.keys(CIRCUITS).map(c => `<button data-act="classCircuit" data-arg="${c}" aria-pressed="${c === filtreClass}">${CIRCUITS[c].nom}</button>`).join('')}</div>
      <label class="recherche"><span class="sr">Chercher un joueur ou un club</span>${ic('loupe')}<input type="search" id="rech" placeholder="Chercher un joueur, un club" value="${esc(rech)}" autocomplete="off"></label>
    </div>
    <div class="bareme" style="margin-top:14px" aria-label="Barème des points">${BAREME.map(([n, p]) => `<div><b class="chiffre">${p}</b>${n}</div>`).join('')}</div>
    <p class="petit doux bloc" style="margin-top:12px" id="sousClass">${en27 ? 'Classement 2027 calculé avec les points attribués dans l’espace organisateur de cette démonstration.' : `${esc(C.titre)} pour la Grande Finale 2027${C.mini ? ` · ${C.mini} étapes au minimum` : ''}. Bonus de fidélité : ${esc(C.bonus)}.`}</p>
    <div class="rangs" id="rangs" style="margin-top:6px">${lignesClass(filtreClass, rech)}</div>
    ${en27 ? '' : '<p class="petit doux bloc" style="margin-top:16px">Premières places relevées sur petanquefrancaise.com le 22 décembre 2026.</p>'}`;
  return { html, racine: true, onglet: 'classement', pleine: true, apres: r => { $('#rech', r).addEventListener('input', ev => { rech = ev.target.value; $('#rangs').innerHTML = lignesClass(filtreClass, rech); }); } };
};

/* plus */
VUES.plus = () => {
  const m = (r, i, t, s, large) => `<button class="carte${large ? ' large' : ''}" data-go="${r}">${ic(i)}<span><b class="affiche">${t}</b><span>${s}</span></span>${large ? ic('suite', 's') : ''}</button>`;
  const html = `<div class="entete"><h2 class="affiche">Plus</h2></div><div class="menu">
    ${m('score', 'score', 'Marqueur de score', 'Comptez les mènes jusqu’à 13, sans papier ni crayon', true)}
    ${m('resultats', 'coupe', 'Résultats', 'Les tableaux de chaque étape')}
    ${m('webtv', 'tv', 'Web TV', 'Directs et replays')}
    ${m('boutique', 'sac', 'Boutique', 'La collection officielle')}
    ${m('actus', 'actu', 'Actualités', 'Les nouvelles du circuit')}
    ${m('reglement', 'regle', 'Règlement', 'PPF Tour masculin 2026')}
    ${m('clubs', 'club', 'Clubs', 'L’annuaire des organisateurs')}
    ${m('apropos', 'info', 'À propos et contact', 'L’association, ses objectifs, comment la joindre', true)}
    ${m('profil', 'profil', 'Mon profil', 'Pré-remplir mes inscriptions', true)}
    ${m('org', 'cadenas', 'Espace organisateur', 'Tournois, inscriptions, scores, classement, contenus', true)}
  </div>`;
  return { html, racine: true, onglet: 'plus' };
};

let fRes = 'M';
VUES.resultats = () => {
  const l = ETAPES_2026.filter(e => e.circuits[0] === fRes).sort((a, b) => b.debut.localeCompare(a.debut));
  const html = `<div class="bloc" style="display:grid;gap:14px;margin-top:8px">
    <a class="carte" href="https://www.resultats-ppf.com/" target="_blank" rel="noopener" style="display:grid;grid-template-columns:auto 1fr auto;gap:14px;align-items:center;padding:14px;color:var(--blanc)"><span class="pastille-direct">${ic('direct')}</span><span><b class="affiche" style="font-size:12.5px;letter-spacing:.08em;display:block;margin-bottom:5px">Résultats en direct</b><span class="petit doux">Tableaux et listes des inscrits pendant les étapes</span></span>${ic('externe', 's')}</a>
    <div class="segments" role="group" aria-label="Circuit">${Object.keys(CIRCUITS).map(c => `<button data-act="resCircuit" data-arg="${c}" aria-pressed="${c === fRes}">${CIRCUITS[c].nom}</button>`).join('')}</div></div>
    ${etat.org.resultats.length ? `<div class="section" style="margin-top:26px"><header><h2 class="affiche">Derniers scores</h2></header>${[...new Set(etat.org.resultats.map(x => x.etape))].map(id => `<p class="etiq bloc" style="margin:14px 0 2px">${esc(etat.org.resultats.find(x => x.etape === id).lieu)}</p><div class="scores">${etat.org.resultats.filter(x => x.etape === id).map(ligneScore).join('')}</div>`).join('')}</div><div class="section" style="margin-top:30px"><header><h2 class="affiche">Saison 2026</h2></header></div>` : ''}
    <div class="lignes" style="margin-top:8px">${l.map(e => e.resultats ? `<a class="ligne-lien" href="${e.resultats}" target="_blank" rel="noopener"><span><b>${esc(e.ville)}</b><span>${quand(e)} · ${esc(e.format)}</span></span>${ic('externe', 's')}</a>` : `<div class="ligne-lien"><span><b>${esc(e.ville)}</b><span>${quand(e)} · ${esc(e.note || e.format)}</span></span><span class="petit doux">Non publié</span></div>`).join('')}</div>`;
  return { html, titre: etat.org.resultats.length ? 'Résultats' : 'Résultats 2026', onglet: 'plus' };
};

VUES.webtv = () => {
  const html = `<div class="bloc" style="margin-top:8px"><a class="finale" href="${CHAINE}" target="_blank" rel="noopener" style="margin:0;width:100%;background-image:url(${IMG.macro});background-size:auto 138%;background-position:right -86px center;min-height:176px"><span class="etiq" style="color:var(--bleu-vif)">Chaîne YouTube</span><h3 class="affiche">Suivre les directs</h3><span class="petit doux">Les carrés d’honneur des étapes, commentés.</span></a></div>
    <div class="section"><header><h2 class="affiche">Derniers replays</h2></header><div class="videos">${VIDEOS.map(carteVideo).join('')}</div></div>`;
  return { html, titre: 'Web TV', onglet: 'plus' };
};

VUES.boutique = () => {
  const n = etat.panier.filter(x => PRODUITS.some(p => p.id === x.id)).reduce((s, p) => s + p.q, 0);
  const html = `<p class="doux bloc" style="margin:8px 0 16px">La collection 2026 et le livre de Dylan Rocher, aux prix de la boutique officielle.</p><div class="produits">${PRODUITS.map(carteProduit).join('')}</div>`;
  return { html, titre: 'Boutique', onglet: 'plus', action: `<button class="rond" data-act="panier" aria-label="Panier${n ? ` (${n})` : ''}">${ic('sac')}${n ? `<span class="pastille">${n}</span>` : ''}</button>` };
};
VUES.actus = () => ({ html: `<div class="lignes" style="margin-top:4px">${ACTUS.map(carteActu).join('')}</div>`, titre: 'Actualités', onglet: 'plus' });
VUES.reglement = () => ({ html: `<div class="bloc" style="margin-top:8px"><p class="doux">Règlement du PPF Tour masculin 2026, publié à titre provisoire. Les règlements féminin et vétérans sont sur le site PPF.</p><div class="accordeon" style="margin-top:10px">${REGLEMENT.map(([t, x], i) => `<details ${i === 1 ? 'open' : ''}><summary><span class="chiffre n">${i + 1}</span><span>${esc(t)}</span>${ic('suite', 's')}</summary><p>${esc(x)}</p></details>`).join('')}</div><a class="btn2" style="margin-top:16px;width:100%" href="https://www.petanquefrancaise.com/competitions-circuit-ppf/" target="_blank" rel="noopener">Texte complet sur le site PPF ${ic('externe', 's')}</a></div>`, titre: 'Règlement', onglet: 'plus' });
VUES.clubs = () => ({ html: `<div class="bloc" style="margin-top:8px"><label class="recherche"><span class="sr">Chercher un club ou une ville</span>${ic('loupe')}<input type="search" id="rechClub" placeholder="Chercher un club, une ville" autocomplete="off"></label></div><div class="lignes" id="clubs" style="margin-top:6px">${listeClubs('')}</div>`, titre: 'Annuaire des clubs', onglet: 'plus', apres: r => { $('#rechClub', r).addEventListener('input', ev => { $('#clubs').innerHTML = listeClubs(ev.target.value); }); } });
function listeClubs(q) {
  const n = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const l = CLUBS.filter(c => n(c.join(' ')).includes(n(q)));
  return l.length ? l.map(c => `<a class="ligne-lien" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c[0] + ' ' + c[2])}" target="_blank" rel="noopener"><span><b>${esc(c[0])}</b><span>${esc(c[1])} · ${esc(c[2])}</span></span>${ic('lieu', 's')}</a>`).join('') : '<p class="vide-liste">Aucun club ne correspond à cette recherche.</p>';
}

VUES.score = () => {
  const s = etat.score, tot = c => s.menes.filter(m => m.c === c).reduce((a, m) => a + m.p, 0), tn = tot('nous'), te = tot('eux'), fini = tn >= 13 || te >= 13;
  const camp = (c, t) => `<div class="camp ${c}${t >= 13 ? ' gagne' : ''}"><label class="sr" for="nom-${c}">Nom de l’équipe</label><input id="nom-${c}" value="${esc(s[c])}" maxlength="14" data-nom="${c}"><div class="chiffre score" id="score-${c}" aria-live="polite">${t}</div><div class="plus">${[1, 2, 3, 4, 5, 6].map(p => `<button data-act="mene" data-arg="${c}:${p}" ${fini ? 'disabled' : ''} aria-label="${p} point${p > 1 ? 's' : ''} pour ${esc(s[c])}">+${p}</button>`).join('')}</div></div>`;
  let a = 0, b = 0;
  const hist = s.menes.map((m, i) => { if (m.c === 'nous') a += m.p; else b += m.p; return `<li><span>Mène ${i + 1}</span><span>${esc(s[m.c])} marque ${m.p} point${m.p > 1 ? 's' : ''}</span><b>${a} – ${b}</b></li>`; }).reverse().join('');
  const html = `<p class="doux bloc" style="margin:8px 0 14px">${fini ? `<strong style="color:var(--blanc)">${esc(tn >= 13 ? s.nous : s.eux)} gagne la partie ${Math.max(tn, te)} à ${Math.min(tn, te)}.</strong>` : 'À la fin de chaque mène, touchez les points marqués par l’équipe qui la gagne. Première équipe à 13.'}</p>
    <div class="marqueur">${camp('nous', tn)}${camp('eux', te)}</div>
    <div class="bloc rangee" style="margin-top:14px"><button class="btn2" data-act="defaire" ${s.menes.length ? '' : 'disabled style="opacity:.45"'}>${ic('annule', 's')}Annuler la dernière mène</button><button class="btn2" data-act="nouvelle">Nouvelle partie</button></div>
    ${s.menes.length ? `<div class="section"><header><h2 class="affiche">Les mènes</h2></header><ol class="menes">${hist}</ol></div>` : ''}`;
  return { html, titre: 'Marqueur de score', onglet: 'plus', apres: r => { $$('[data-nom]', r).forEach(i => i.addEventListener('change', () => { s[i.dataset.nom] = i.value.trim() || (i.dataset.nom === 'nous' ? 'Nous' : 'Eux'); sauve(); rendre({ y: vue.scrollTop, silence: true }); })); } };
};

VUES.apropos = () => ({ html: `<div class="bloc" style="display:grid;gap:18px;margin-top:8px">
    <div style="display:flex;gap:14px;align-items:center"><img src="${IMG.logo}" alt="Logo PPF" width="64" height="64"><p><strong>Passion Pétanque Française</strong><br><span class="doux petit">Association loi 1901, née en 2012</span></p></div>
    <p class="prose">PPF œuvre pour le développement et la reconnaissance du sport pétanque et de ses acteurs. Son projet phare, le circuit PPF Tour, a débuté les 13 et 14 décembre 2013 à Draguignan avec les 48 meilleurs joueurs, devant plus de 700 spectateurs et les caméras de Sport+.</p>
    <div><div class="stries"></div><h3 class="affiche sous-titre">Trois objectifs</h3><ul class="prose" style="display:grid;gap:8px"><li>Développer et promouvoir la pétanque en France et à l’international.</li><li>Favoriser et promouvoir le haut niveau.</li><li>Innover et donner au sport pétanque une image plus moderne et dynamique.</li></ul></div>
    <div><div class="stries"></div><h3 class="affiche sous-titre" style="margin-bottom:2px">Nous joindre</h3>
      <div class="lignes" style="padding:0">
        <a class="ligne-lien" href="tel:${CONTACT.tel.replace(/\s/g, '')}"><span><b>${CONTACT.tel}</b><span>Infoline</span></span>${ic('tel', 's')}</a>
        <a class="ligne-lien" href="mailto:${CONTACT.mail}"><span><b>${CONTACT.mail}</b><span>Questions générales</span></span>${ic('mail', 's')}</a>
        <a class="ligne-lien" href="mailto:${CONTACT.inscriptions}"><span><b>${CONTACT.inscriptions}</b><span>Modifier une inscription</span></span>${ic('mail', 's')}</a>
        <div class="ligne-lien"><span><b>Adresse de correspondance</b><span>${CONTACT.adresse}</span></span>${ic('lieu', 's')}</div>
        <a class="ligne-lien" href="${CONTACT.site}" target="_blank" rel="noopener"><span><b>petanquefrancaise.com</b><span>Le site de l’association</span></span>${ic('externe', 's')}</a>
      </div></div>
    <div><div class="stries"></div><h3 class="affiche sous-titre">Bureau directeur</h3><p class="prose">Damien Fodera, président · Laëtitia Mirabel, secrétaire générale · Sophie Canovas, trésorière générale et coordinatrice des inscriptions en ligne.</p></div>
    <p class="note" style="margin:0">${ic('info', 's')}<span>Cette application est un prototype de démonstration. Les inscriptions restent sur votre appareil et ne sont pas transmises à PPF.</span></p>
  </div>`, titre: 'À propos', onglet: 'plus' });

VUES.profil = () => {
  const p = etat.profil;
  const html = `<p class="doux bloc" style="margin:8px 0 16px">Ces informations pré-remplissent la ligne du capitaine à chaque inscription. Elles restent sur cet appareil.</p>
    <form class="form" id="fp" novalidate>
      <div class="duo">${champ('p-prenom', 'Prénom', p.prenom || '', 'autocomplete="given-name"')}${champ('p-nom', 'Nom', p.nom || '', 'autocomplete="family-name"')}</div>
      <div class="duo">${champ('p-licence', 'N° de licence', p.licence || '', 'inputmode="numeric" autocomplete="off"')}${champ('p-club', 'Club', p.club || '', 'autocomplete="organization"')}</div>
      ${champ('p-mail', 'E-mail', p.mail || '', 'type="email" autocomplete="email"')}
      ${champ('p-tel', 'Téléphone', p.tel || '', 'type="tel" autocomplete="tel"')}
    </form>
    <div class="bloc" style="margin-top:22px;display:grid;gap:10px"><div class="stries"></div><button class="btn2 danger" data-act="efface">${ic('poubelle', 's')}Effacer mes données de démonstration</button></div>`;
  return { html, titre: 'Mon profil', onglet: 'plus', fixe: `<button class="btn large" data-act="profil">Enregistrer</button>`, apres: r => { $('#fp', r).addEventListener('input', () => ACT.profil(true)); } };
};

/* ---------- actions */
let paiement = false;
const ACT = {
  retour, alertes() {
    const ouverte = id => (parId(id) || {}).etat === 'ouvert';
    const l = [...etat.alertes.filter(parId).map(id => [id, ouverte(id) ? 'Les inscriptions sont ouvertes' : 'Alerte à l’ouverture des inscriptions']), ...etat.attente.filter(parId).map(id => [id, ouverte(id) ? 'Une place s’est libérée' : 'Liste d’attente'])];
    feuille(`<h3 class="affiche">Mes alertes</h3>${l.length ? `<div class="lignes" style="padding:0">${l.map(([id, t]) => { const e = parId(id); return `<button class="ligne-lien" data-go="etape/${id}" data-ferme="1"><span><b>${esc(e.ville)}</b><span>${t} · ${quand(e)}</span></span>${ic('suite', 's')}</button>`; }).join('')}</div>` : '<p class="doux">Aucune alerte. Sur une étape qui n’est pas encore ouverte, touchez « Me prévenir à l’ouverture ».</p>'}<button class="btn2" data-act="ferme">Fermer</button>`);
  },
  ferme: fermeFeuille,
  topCircuit(c) { filtreClass = c; rendre({ y: vue.scrollTop, silence: true }); },
  classCircuit(c) { filtreClass = c; rech = ''; rendre({ y: vue.scrollTop, silence: true }); },
  classSaison(s) { saisonClass = +s; rech = ''; rendre({ y: vue.scrollTop, silence: true }); },
  resCircuit(c) { fRes = c; rendre({ silence: true }); },
  saison(s) { fEtapes.saison = +s; rendre({ silence: true }); },
  circuit(c) { fEtapes.circuit = c; rendre({ silence: true }); },
  mode() { fEtapes.mode = fEtapes.mode === 'liste' ? 'carte' : 'liste'; rendre({ silence: true }); },
  alerte(id) { const i = etat.alertes.indexOf(id); if (i < 0) { etat.alertes.push(id); toast('Vous serez prévenu à l’ouverture des inscriptions'); } else { etat.alertes.splice(i, 1); toast('Alerte retirée', 'info'); } sauve(); rendre({ y: vue.scrollTop, silence: true }); },
  attente(id) { const i = etat.attente.indexOf(id); if (i < 0) { etat.attente.push(id); toast('Vous êtes sur la liste d’attente'); } else { etat.attente.splice(i, 1); toast('Vous avez quitté la liste d’attente', 'info'); } sauve(); rendre({ y: vue.scrollTop, silence: true }); },
  agenda(id) {
    const e = parId(id), d = x => x.replace(/-/g, '');
    const g = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.titre)}&dates=${d(e.debut)}/${lendemain(e.fin)}&location=${encodeURIComponent(e.lieu || e.ville)}&details=${encodeURIComponent(e.niveau + ' · ' + e.format)}`;
    feuille(`<h3 class="affiche">Ajouter à l’agenda</h3><p class="doux"><strong style="color:var(--blanc)">${esc(e.titre)}</strong><br>${quand(e)} · ${esc(e.lieu || e.ville)}</p>
      <a class="btn2" href="${g}" target="_blank" rel="noopener">Ouvrir dans Google Agenda ${ic('externe', 's')}</a>
      ${cadre ? '' : `<button class="btn2" data-act="ics" data-arg="${e.id}">Fichier pour Apple Calendrier ou Outlook</button>`}
      <button class="btn2" data-act="copie" data-arg="${e.id}">Copier la date et le lieu</button>
      <button class="btn2" data-act="ferme">Fermer</button>`);
  },
  ics(id) {
    const e = parId(id), d = x => x.replace(/-/g, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PPF Tour//Prototype//FR', 'BEGIN:VEVENT', `UID:${e.id}@ppf-tour`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, `DTSTART;VALUE=DATE:${d(e.debut)}`, `DTEND;VALUE=DATE:${lendemain(e.fin)}`, `SUMMARY:${e.titre}`, `LOCATION:${(e.lieu || e.ville).replace(/,/g, '\\,')}`, `DESCRIPTION:${e.niveau} - ${e.format}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `ppf-${e.id}.ics`; document.body.appendChild(a); a.click(); a.remove(); fermeFeuille(); toast('Fichier d’agenda téléchargé'); } catch (er) { toast('Téléchargement impossible ici', 'info'); }
  },
  copie(id) { const e = parId(id); copier(`${e.titre}\n${quand(e)}\n${e.lieu || e.ville}`, 'Date et lieu copiés'); },
  partage(id) {
    const e = parId(id), t = `${e.titre}, ${quand(e).toLowerCase()} (${e.lieu || e.ville}). Inscriptions sur petanquefrancaise.com`;
    if (!cadre && navigator.share) navigator.share({ title: e.titre, text: t }).catch(er => { if (!er || er.name !== 'AbortError') copier(t, 'Texte copié, prêt à coller'); });
    else copier(t, 'Texte copié, prêt à coller');
  },
  demo() {
    feuille(`<span class="etiq">Prototype</span><h3 class="affiche">Une démonstration</h3>
      <ul class="prose" style="display:grid;gap:10px;font-size:14px">
        <li>Calendrier 2026, classements, règlement, boutique et clubs sont repris du site PPF.</li>
        <li>Les étapes marquées « Exemple », le tarif de 30 € et les nombres de places sont là pour montrer le parcours.</li>
        <li>Les inscriptions restent sur cet appareil : rien n’est transmis à PPF, aucune place n’est réservée.</li>
        <li>La file d’attente et le paiement sont simulés. Aucune carte n’est demandée.</li>
        <li>L’espace organisateur (onglet Plus) est en accès libre ; ses réglages restent aussi sur cet appareil.</li>
      </ul><button class="btn2" data-act="ferme">Fermer</button>`);
  },
  defile(sens, bouton) { const d = bouton.closest('.section').querySelector('.defile'); if (d) glisseListe(d, +sens); },
  exemple() {
    const b = etat.brouillon; if (!b) return;
    const ex = [['Camille', 'Roux', '02612345'], ['Sacha', 'Morel', '02612346'], ['Dominique', 'Faure', '02612347']];
    b.equipe = b.equipe || 'Les Tricastins'; b.joueurs.forEach((j, k) => { [j.prenom, j.nom, j.licence] = ex[k]; j.club = 'Pétanque Tricastine (exemple)'; });
    b.mail = b.mail || 'camille.roux@exemple.fr'; b.tel = b.tel || '06 12 34 56 78'; sauve(); rendre({ y: vue.scrollTop, silence: true }); toast('Exemple rempli, modifiable');
  },
  pas(n) { etat.brouillon.pas = +n; sauve(); rendre({ silence: true }); },
  regleFeuille() { feuille(`<h3 class="affiche">Règlement, l’essentiel</h3><div class="prose" style="display:grid;gap:10px;font-size:14px"><p><strong style="color:var(--blanc)">Inscriptions.</strong> ${esc(REGLEMENT[1][1])}</p><p><strong style="color:var(--blanc)">Droit à l’image.</strong> ${esc(REGLEMENT[5][1])}</p></div><button class="btn2" data-act="ferme">Fermer</button>`); },
  suivant() {
    lisForm(); const b = etat.brouillon; if (!b || paiement) return; const e = parId(b.etape);
    if (!tenue(e.id)) return rendre({ silence: true });
    if (b.pas < 3) { if (!valide(b)) return; b.pas++; sauve(); return rendre({ silence: true }); }
    const p = $('input[name="paiement"]:checked'); if (p) b.paiement = p.value;
    const prises = licencesPrises(e.id);
    if (b.joueurs.some(j => prises[licence(j)])) { b.pas = 1; sauve(); rendre({ silence: true }); valide(b); return; }
    if (restantes(e) <= 0) { applique(); etat.reserve = null; sauve(); pile.length = 0; aller('etape/' + e.id, { remplace: true }); return toast('La dernière place vient de partir : l’étape est complète', 'info'); }
    paiement = true;
    const btn = $('#suivant'); btn.disabled = true; btn.textContent = 'Paiement en cours…';
    const charge = document.createElement('div'); charge.className = 'charge'; charge.setAttribute('role', 'status');
    charge.innerHTML = `<span class="tourne" style="background-image:url(${IMG.tour})"></span><b class="affiche">Paiement simulé</b><span class="petit doux">Aucune carte n’est débitée</span>`;
    app.appendChild(charge);
    setTimeout(() => {
      charge.remove(); paiement = false;
      const num = numero(e);
      etat.inscriptions.unshift({ numero: num, etape: e.id, equipe: b.equipe, joueurs: b.joueurs.map(j => `${j.prenom} ${j.nom}`), licences: b.joueurs.map(licence), clubs: b.joueurs.map(j => j.club), mail: b.mail, tel: b.tel, le: new Date().toISOString() });
      etat.prises[e.id] = (etat.prises[e.id] || 0) + 1;
      if (!etat.profil.nom) etat.profil = { ...b.joueurs[0], mail: b.mail, tel: b.tel };
      etat.brouillon = null; etat.reserve = null; applique(); sauve(); pile.length = 0; aller('confirme/' + num, { remplace: true });
    }, calme ? 80 : 1700);
  },
  retourne() { const b = $('#billet'); if (b) b.classList.toggle('verso'); },
  annule(num) {
    feuille(`<h3 class="affiche">Annuler l’inscription ?</h3><p class="doux">Votre place sera rendue à une équipe de la liste d’attente. À moins de 7 jours de l’étape, l’inscription n’est pas remboursée.</p><div class="rangee"><button class="btn2" data-act="ferme">Garder ma place</button><button class="btn" data-act="annuleOui" data-arg="${esc(num)}">Annuler l’inscription</button></div>`);
  },
  annuleOui(num) { retire(num); fermeFeuille(); pile.length = 0; aller('billets', { remplace: true }); toast('Inscription annulée', 'info'); },
  passeFile(id) { rangFile = 0; etat.reserve = { etape: id, fin: Date.now() + GARDE }; sauve(); if (courante === 'inscription/' + id) rendre({ silence: true }); },
  reprend() { fermeFeuille(); rendre({ silence: true }); },
  produit(id) {
    const p = PRODUITS.find(x => x.id === id);
    feuille(`<div style="display:grid;grid-template-columns:120px 1fr;gap:14px;align-items:center"><span class="produit">${photoProduit(p)}</span><div><span class="etiq">${esc(p.cat)}</span><h3 class="affiche" style="font-size:16px;margin:6px 0 10px">${esc(p.nom)}</h3><b class="chiffre" style="font-size:26px">${euros(p.prix)}</b></div></div><p class="doux petit">${esc(p.texte)}</p>${p.tailles ? `<div><span class="etiq">Taille</span><div class="tailles" style="margin-top:8px" id="tailles">${['S', 'M', 'L', 'XL', 'XXL'].map((t, i) => `<button data-act="taille" data-arg="${t}" aria-pressed="${i === 1}">${t}</button>`).join('')}</div></div>` : ''}<button class="btn large" data-act="ajoute" data-arg="${p.id}">Ajouter au panier</button>`);
  },
  taille(t) { $$('#tailles button').forEach(b => b.setAttribute('aria-pressed', b.dataset.arg === t)); },
  ajoute(id) { const t = $('#tailles [aria-pressed="true"]'), taille = t ? t.dataset.arg : ''; const l = etat.panier.find(x => x.id === id && x.t === taille); if (l) l.q++; else etat.panier.push({ id, t: taille, q: 1 }); sauve(); fermeFeuille(); if (courante === 'boutique') rendre({ y: vue.scrollTop, silence: true }); toast('Ajouté au panier'); },
  panier() {
    etat.panier = etat.panier.filter(x => PRODUITS.some(p => p.id === x.id));   // un article retiré de la vente sort du panier
    const l = etat.panier, tot = l.reduce((s, x) => s + PRODUITS.find(p => p.id === x.id).prix * x.q, 0);
    feuille(`<h3 class="affiche">Panier</h3>${l.length ? `<dl class="carte recap">${l.map((x, i) => { const p = PRODUITS.find(q => q.id === x.id); return `<div><dt>${esc(p.nom)}${x.t ? ' · ' + x.t : ''} × ${x.q}</dt><dd>${euros(p.prix * x.q)} <button class="lien" style="min-height:0;margin-left:8px" data-act="retire" data-arg="${i}" aria-label="Retirer ${esc(p.nom)}">Retirer</button></dd></div>`; }).join('')}<div class="total"><dt>Total</dt><dd class="chiffre">${euros(tot)}</dd></div></dl><p class="petit doux">Dans ce prototype, la commande se termine sur la boutique du site PPF.</p><a class="btn large" href="https://www.petanquefrancaise.com/boutique/" target="_blank" rel="noopener">Commander sur la boutique PPF</a>` : '<p class="doux">Votre panier est vide.</p>'}<button class="btn2" data-act="ferme">Fermer</button>`);
  },
  retire(i) { etat.panier.splice(+i, 1); sauve(); if (courante === 'boutique') rendre({ y: vue.scrollTop, silence: true }); ACT.panier(); },
  actu(i) { const a = ACTUS[+i]; feuille(`<span class="etiq">${cap(F({ day: 'numeric', month: 'long', year: 'numeric' }).format(jour(a.date)))}</span><h3 style="font-size:19px;font-weight:650;line-height:1.3;text-wrap:balance">${esc(a.titre)}</h3><p class="prose">${esc(a.texte)}</p>${a.lien ? `<a class="btn2" href="${esc(a.lien)}" target="_blank" rel="noopener">${/petanquefrancaise\.com/.test(a.lien) ? 'Lire sur le site PPF' : 'Ouvrir le lien'} ${ic('externe', 's')}</a>` : ''}<button class="btn2" data-act="ferme">Fermer</button>`); },
  mene(arg) { const [c, p] = arg.split(':'), deja = etat.score.menes.filter(m => m.c === c).reduce((a, m) => a + m.p, 0); etat.score.menes.push({ c, p: Math.min(+p, 13 - deja) }); sauve(); rendre({ y: vue.scrollTop, silence: true }); const s = $('#score-' + c); if (s) s.classList.add('saut'); },
  defaire() { etat.score.menes.pop(); sauve(); rendre({ y: vue.scrollTop, silence: true }); },
  nouvelle() { etat.score.menes = []; sauve(); rendre({ silence: true }); toast('Nouvelle partie, 0 à 0'); },
  profil(discret) { const v = id => document.getElementById(id).value.trim(); etat.profil = { prenom: v('p-prenom'), nom: v('p-nom'), licence: v('p-licence'), club: v('p-club'), mail: v('p-mail'), tel: v('p-tel') }; sauve(); if (discret !== true) toast('Profil enregistré'); },
  efface() { Object.assign(etat, { profil: {}, inscriptions: [], panier: [], alertes: [], attente: [], prises: {}, compteur: {}, brouillon: null, reserve: null, org: null, score: { nous: 'Nous', eux: 'Eux', menes: [] } }); applique(); sauve(); rendre({ silence: true }); toast('Données de démonstration effacées'); },
};

/* ---------- espace organisateur */
const ligneScore = x => `<div><span class="${x.sa > x.sb ? 'gagne' : ''}">${esc(x.a)}</span><span class="sc">${x.sa} – ${x.sb}<small>${esc(x.phase)}</small></span><span class="b ${x.sb > x.sa ? 'gagne' : ''}">${esc(x.b)}</span></div>`;
const dateLongue = s => F({ day: 'numeric', month: 'long', year: 'numeric' }).format(jour(s));
const idOrg = () => 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const idYoutube = u => { const m = String(u).match(/(?:v=|youtu\.be\/|shorts\/|live\/|embed\/)([\w-]{11})/) || String(u).trim().match(/^([\w-]{11})$/); return m ? m[1] : ''; };
const ORG = {
  etape: { titre: 'Tournois', neuf: 'Nouveau tournoi', modif: 'Régler le tournoi', ajout: 'Ajouter un tournoi', ok: 'Tournoi enregistré' },
  resultat: { cle: 'resultats', titre: 'Scores', neuf: 'Saisir un score', modif: 'Modifier le score', ajout: 'Saisir un score', ok: 'Score enregistré', vide: 'Aucun score saisi. Ils s’affichent sur la fiche de l’étape et dans Résultats.' },
  points: { cle: 'points', titre: 'Classement', neuf: 'Attribuer des points', modif: 'Modifier les points', ajout: 'Attribuer des points', ok: 'Points enregistrés', vide: 'Aucun point attribué. Le classement 2027 démarre au premier résultat saisi.' },
  video: { cle: 'videos', titre: 'Web TV', neuf: 'Nouvelle vidéo', modif: 'Modifier la vidéo', ajout: 'Ajouter une vidéo', ok: 'Vidéo enregistrée' },
  actu: { cle: 'actus', titre: 'Actualités', neuf: 'Nouvelle actualité', modif: 'Modifier l’actualité', ajout: 'Écrire une actualité', ok: 'Actualité enregistrée' },
  produit: { cle: 'produits', titre: 'Boutique', neuf: 'Nouvel article', modif: 'Modifier l’article', ajout: 'Ajouter un article', ok: 'Article enregistré' },
};
const FORMATS = ['Triplette', 'Doublette', 'Tête-à-tête', 'Triplette mixte', 'Doublette mixte'];
const NIVEAUX = ['National', 'National Open Top 300', 'National Open Top 500', 'National Open Top 1000', 'Supranational', 'International'];
const PHASES = ['Finale', 'Demi-finale', 'Quart de finale', 'Huitième de finale', 'Seizième de finale', 'Poules'];
const aVenir = () => ETAPES.filter(e => e.etat !== 'qualif' && e.debut >= '2027').sort((a, b) => a.debut.localeCompare(b.debut));
const trouveOrg = (type, id) => {
  const o = etat.org;
  if (type === 'etape') return parId(id);
  if (type === 'produit') return o.produits.find(x => x.id === id) || (BASE.produits.some(p => p.id === id) ? { ...BASE.produits.find(p => p.id === id), ...(o.prodMod[id] || {}), base: true } : null);
  return o[ORG[type].cle].find(x => (x.uid || x.id) === id);
};

function champsOrg(type, x, base) {
  const paires = l => l.map(v => [v, v]), circuits = Object.keys(CIRCUITS).map(c => [c, CIRCUITS[c].nom]);
  const etapes = aVenir().map(e => [e.id, `${e.ville} · ${court(e.debut)} ${e.debut.slice(0, 4)}`]);
  if (type === 'etape') {
    const ici = x.id ? (etat.prises[x.id] || 0) : 0;
    const jauge = [
      { id: 'o-places', l: 'Nombre maximum d’équipes', v: x.places, n: 1, req: 1, min: 2, max: 5000, attrs: 'inputmode="numeric"', aide: 'Une fois ce nombre atteint, les inscriptions se ferment toutes seules.', duo: 1 },
      { id: 'o-tarif', l: 'Inscription par équipe (€)', v: x.tarif, n: 1, min: 0, max: 500, attrs: 'inputmode="decimal"' },
      { id: 'o-ouverture', l: 'Ouverture des inscriptions', v: x.ouverture, attrs: 'type="date"', aide: 'Vide : ouvertes tout de suite. Avec une date à venir, les joueurs peuvent demander à être prévenus.', verif: (v, o) => (v && v >= (o.debut || x.debut) ? 'Avant le premier jour du tournoi' : '') },
      { id: 'o-file', t: 'bascule', l: 'File d’attente en cas d’affluence', v: x.file, aide: 'Les équipes entrent chacune leur tour, puis leur place est gardée 10 minutes le temps de payer.' },
      { id: 'o-deja', l: 'Équipes déjà inscrites (chiffre d’exemple)', v: x.deja || 0, n: 1, min: 0, max: 5000, attrs: 'inputmode="numeric"', aide: `Pour la démonstration : essayez un tournoi presque plein, ou complet.${ici ? ` S’y ajoutent les ${ici} inscrite${ici > 1 ? 's' : ''} depuis cet appareil.` : ''}`,
        verif: (v, o) => (o.places != null && (v || 0) + ici > o.places ? `Avec ${ici ? 'les inscriptions de cet appareil, ' : ''}cela dépasse le maximum de ${o.places}` : '') },
    ];
    if (base) return jauge;
    return [
      { id: 'o-ville', l: 'Ville', v: x.ville, req: 1, attrs: 'maxlength="40" autocomplete="off"', duo: 1 },
      { id: 'o-dep', l: 'Département', v: x.dep, attrs: 'maxlength="40" autocomplete="off"' },
      { id: 'o-lieu', l: 'Lieu (boulodrome, adresse)', v: x.lieu, req: 1, attrs: 'maxlength="80" autocomplete="off"' },
      { id: 'o-debut', l: 'Premier jour', v: x.debut, req: 1, attrs: `type="date" min="${auj()}"`, duo: 1, verif: v => (!x.id && v < auj() ? 'Date déjà passée' : '') },
      { id: 'o-fin', l: 'Dernier jour', v: x.fin, attrs: 'type="date"', aide: 'Vide : une seule journée', verif: (v, o) => (v && v < o.debut ? 'Avant le premier jour' : '') },
      { id: 'o-circuits', t: 'cases', l: 'Circuit', v: x.circuits || ['M'], o: circuits, req: 1, vide: 'Choisissez au moins un circuit' },
      { id: 'o-format', t: 'select', l: 'Format', v: x.format || 'Triplette', o: paires(FORMATS), duo: 1 },
      { id: 'o-niveau', t: 'select', l: 'Niveau', v: x.niveau || 'National', o: paires(NIVEAUX) },
      ...jauge,
      { id: 'o-organisateur', l: 'Club organisateur', v: x.organisateur, attrs: 'maxlength="60" autocomplete="off"' },
      { id: 'o-texte', t: 'texte', l: 'Présentation', v: x.texte, attrs: 'maxlength="400" rows="4"' },
    ];
  }
  if (type === 'resultat') return [
    { id: 'o-etape', t: 'select', l: 'Étape', v: x.etape, o: etapes, req: 1 },
    { id: 'o-phase', t: 'select', l: 'Tour', v: x.phase || 'Finale', o: paires(PHASES) },
    { id: 'o-a', l: 'Équipe A', v: x.a, req: 1, attrs: 'maxlength="30" autocomplete="off"', duo: 1 },
    { id: 'o-sa', l: 'Score', v: x.sa, n: 1, req: 1, min: 0, max: 13, attrs: 'inputmode="numeric"' },
    { id: 'o-b', l: 'Équipe B', v: x.b, req: 1, attrs: 'maxlength="30" autocomplete="off"', duo: 1 },
    { id: 'o-sb', l: 'Score', v: x.sb, n: 1, req: 1, min: 0, max: 13, attrs: 'inputmode="numeric"', verif: (v, o) => (v === o.sa ? 'Une partie ne finit pas à égalité' : '') },
  ];
  if (type === 'points') return [
    { id: 'o-circuit', t: 'select', l: 'Circuit', v: x.circuit || 'M', o: circuits },
    { id: 'o-nom', l: 'Joueur ou joueuse', v: x.nom, req: 1, attrs: 'maxlength="50" autocomplete="off" list="o-joueurs"', aide: 'Prénom et nom, toujours écrits de la même façon' },
    { id: 'o-club', l: 'Club', v: x.club, attrs: 'maxlength="60" autocomplete="off"' },
    { id: 'o-etape', t: 'select', l: 'Étape', v: x.etape, o: etapes, req: 1 },
    { id: 'o-motif', t: 'select', l: 'Résultat', v: x.motif || 'Vainqueur', o: [...BAREME, ['Bonus de fidélité', 1]].map(([n, p]) => [n, `${n} : ${p} point${p > 1 ? 's' : ''}`]) },
  ];
  if (type === 'video') return [
    { id: 'o-titre', l: 'Titre', v: x.titre, req: 1, attrs: 'maxlength="60" autocomplete="off" placeholder="Étape 1 · Les Vans"' },
    { id: 'o-sous', l: 'Partie', v: x.sous, attrs: 'maxlength="70" autocomplete="off" placeholder="Finale : Rocher vs Lacroix"' },
    { id: 'o-url', l: 'Lien YouTube', v: x.id ? 'https://youtu.be/' + x.id : '', req: 1, attrs: 'inputmode="url" autocomplete="off" placeholder="https://youtu.be/…"', verif: v => (idYoutube(v) ? '' : 'Collez le lien de la vidéo YouTube') },
    { id: 'o-circuit', t: 'select', l: 'Circuit', v: x.circuit || 'M', o: circuits, duo: 1 },
    { id: 'o-date', l: 'Date', v: x.date || auj(), req: 1, attrs: 'type="date"' },
  ];
  if (type === 'actu') return [
    { id: 'o-titre', l: 'Titre', v: x.titre, req: 1, attrs: 'maxlength="90" autocomplete="off"' },
    { id: 'o-texte', t: 'texte', l: 'Texte', v: x.texte, req: 1, attrs: 'maxlength="900" rows="6"' },
    { id: 'o-date', l: 'Date de publication', v: x.date || auj(), req: 1, attrs: 'type="date"', aide: 'Une date à venir : l’actualité paraîtra toute seule ce jour-là.' },
    { id: 'o-lien', l: 'Lien pour en savoir plus (facultatif)', v: x.lien, attrs: 'inputmode="url" autocomplete="off" placeholder="https://"', verif: v => (v && !/^https?:\/\/\S+\.\S+/.test(v) ? 'Le lien commence par https://' : '') },
  ];
  const vente = [
    { id: 'o-prix', l: 'Prix (€)', v: x.prix, n: 1, req: 1, min: 0, max: 2000, attrs: 'inputmode="decimal"' },
    { id: 'o-dispo', t: 'bascule', l: 'En vente', v: x.dispo !== false, aide: 'Décoché : l’article n’apparaît plus dans la boutique.' },
  ];
  if (base) return vente;
  return [
    { id: 'o-nom', l: 'Nom de l’article', v: x.nom, req: 1, attrs: 'maxlength="50" autocomplete="off"' },
    { id: 'o-cat', l: 'Catégorie', v: x.cat || 'Accessoire', attrs: 'maxlength="24" autocomplete="off"', duo: 1 }, vente[0],
    { id: 'o-photo', t: 'photo', l: 'Photo', v: x.photo },
    { id: 'o-texte', t: 'texte', l: 'Description', v: x.texte, attrs: 'maxlength="300" rows="3"' },
    { id: 'o-tailles', t: 'bascule', l: 'Proposer les tailles S à XXL', v: x.tailles }, vente[1],
  ];
}
function champOrg(c) {
  const v = c.v ?? '', aide = c.aide ? `<span class="aide">${c.aide}</span>` : '';
  if (c.t === 'bascule') return `<label class="bascule" data-champ="${c.id}"><span>${c.l}${c.aide ? `<small>${c.aide}</small>` : ''}</span><input type="checkbox" id="${c.id}" ${v ? 'checked' : ''}></label>`;
  if (c.t === 'cases') return `<div class="champ" data-champ="${c.id}"><span class="lab" id="${c.id}-l">${c.l}</span><div class="cases" id="${c.id}" role="group" aria-labelledby="${c.id}-l">${c.o.map(([k, n]) => `<label><input type="checkbox" value="${k}" ${v.includes(k) ? 'checked' : ''}>${n}</label>`).join('')}</div></div>`;
  if (c.t === 'select') return `<div class="champ" data-champ="${c.id}"><label for="${c.id}">${c.l}</label><select id="${c.id}">${c.o.length ? '' : '<option value="">Aucune étape à venir</option>'}${c.o.map(([k, n]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>${aide}</div>`;
  if (c.t === 'texte') return `<div class="champ" data-champ="${c.id}"><label for="${c.id}">${c.l}</label><textarea id="${c.id}" ${c.attrs || ''}>${esc(v)}</textarea>${aide}</div>`;
  if (c.t === 'photo') return `<div class="champ" data-champ="${c.id}"><span class="lab">${c.l}</span><div class="photo-choix"><span class="apercu" id="${c.id}-vue" ${v ? `style="background-image:url(${v})"` : ''}>${v ? '' : ic('photo')}</span><label><input type="file" id="${c.id}" accept="image/*" data-url="${v ? esc(v) : ''}"><span class="btn2" style="width:100%">${ic('photo', 's')}Choisir une photo</span></label></div></div>`;
  return champ(c.id, c.l, v, c.attrs || '', c.aide || '');
}
function lisOrg(champs) {
  const o = {}, faux = [];
  champs.forEach(c => {
    const el = document.getElementById(c.id), cle = c.id.slice(2); if (!el) return;
    let v = c.t === 'bascule' ? el.checked : c.t === 'cases' ? $$('input:checked', el).map(i => i.value) : c.t === 'photo' ? el.dataset.url : el.value.trim();
    if (c.n) v = v === '' ? null : Number(String(v).replace(',', '.'));
    if (c.req && (v == null || v === '' || (Array.isArray(v) && !v.length))) faux.push([c.id, c.vide || 'À remplir']);
    else if (c.n && v != null && (Number.isNaN(v) || v < c.min || v > c.max || (c.id !== 'o-tarif' && c.id !== 'o-prix' && !Number.isInteger(v)))) faux.push([c.id, `Un nombre${c.id === 'o-tarif' || c.id === 'o-prix' ? '' : ' entier'} entre ${c.min} et ${c.max}`]);
    else if (c.verif) { const m = c.verif(v, o); if (m) faux.push([c.id, m]); }
    o[cle] = v;
  });
  return { o, faux };
}

VUES.org = () => {
  const o = etat.org;
  if (!o.ouvert) return { titre: 'Organisateur', onglet: 'plus', html: `<div class="entete" style="gap:12px"><span class="etiq">Réservé à l’équipe PPF</span><h2 class="affiche">Espace organisateur</h2><p class="doux">Tout ce que voient les joueurs se règle ici, sans passer par un développeur.</p></div>
    <ul class="prose bloc" style="display:grid;gap:9px;font-size:14.5px"><li>Ajouter un tournoi et fixer son nombre maximum d’équipes.</li><li>Suivre les inscriptions et pointer les équipes à la table de marque.</li><li>Saisir les scores et attribuer les points du classement.</li><li>Publier vidéos, actualités et articles de la boutique.</li></ul>
    <p class="note">${ic('cadenas', 's')}<span>Dans l’application finale, cet espace s’ouvre avec un compte organisateur. Dans cette démonstration l’accès est libre, et ce que vous y changez reste sur cet appareil.</span></p>
    <div class="bloc" style="margin-top:22px"><button class="btn large" data-act="orgEntre">Entrer dans l’espace</button></div>` };
  const l = aVenir().filter(e => e.places != null && e.etat !== 'termine'), tot = l.reduce((s, e) => s + inscrites(e), 0), rest = l.reduce((s, e) => s + restantes(e), 0);
  const m = (r, i, t, s) => `<button class="carte" data-go="${r}">${ic(i)}<span><b class="affiche">${t}</b><span>${s}</span></span></button>`;
  const nb = (n, un, des) => `${n} ${n > 1 ? des : un}`;
  const html = `<div class="entete" style="gap:8px"><span class="etiq">Espace organisateur</span><h2 class="affiche">Tableau de bord</h2></div>
    <div class="cles trois"><div><b class="chiffre">${l.filter(e => e.etat === 'ouvert').length}</b><span>${l.filter(e => e.etat === 'ouvert').length > 1 ? 'étapes ouvertes' : 'étape ouverte'}</span></div><div><b class="chiffre">${milliers(tot)}</b><span>équipes inscrites</span></div><div><b class="chiffre">${milliers(rest)}</b><span>places restantes</span></div></div>
    <section class="section" style="margin-top:28px"><header><h2 class="affiche">Inscriptions</h2><a href="#" data-go="orgListe/etape">Tournois ${ic('suite', 's')}</a></header>
      <div class="suivi">${l.map(e => { const i = infoEtat(e), n = inscrites(e); return `<button class="carte" data-go="orgInscrits/${e.id}"><span class="haut"><b class="affiche">${esc(e.ville)}</b><span>${milliers(n)} / ${milliers(e.places)}</span></span><span class="jauge ${i.c}"><i style="width:${Math.min(100, Math.round(n / e.places * 100))}%"></i></span><span class="bas"><span>${quand(e, false)}</span><span>${e.etat === 'bientot' ? 'Ouvre le ' + court(e.ouverture) : e.etat === 'complet' ? 'Complet' : nb(restantes(e), 'place restante', 'places restantes')}${e.file ? ' · file d’attente' : ''}</span></span></button>`; }).join('') || '<p class="vide-liste">Aucun tournoi avec un nombre de places.</p>'}</div>
    </section>
    <section class="section" style="margin-top:28px"><header><h2 class="affiche">Gérer</h2></header><div class="menu">
      ${m('orgListe/etape', 'etapes', 'Tournois', 'Dates, places, file d’attente')}
      ${m('orgListe/resultat', 'score', 'Scores', nb(o.resultats.length, 'score saisi', 'scores saisis'))}
      ${m('orgListe/points', 'classement', 'Classement', nb(o.points.length, 'attribution', 'attributions'))}
      ${m('orgListe/video', 'tv', 'Web TV', nb(VIDEOS.length, 'vidéo', 'vidéos'))}
      ${m('orgListe/actu', 'actu', 'Actualités', nb(ACTUS.length + o.actus.filter(a => a.date > auj()).length, 'article', 'articles'))}
      ${m('orgListe/produit', 'sac', 'Boutique', nb(PRODUITS.length, 'article en vente', 'articles en vente'))}
    </div></section>
    <p class="note">${ic('info', 's')}<span>Démonstration : vos réglages restent sur cet appareil. Dans l’application finale, tous les joueurs les voient aussitôt.</span></p>
    <div class="bloc" style="margin-top:16px"><button class="btn2" style="width:100%" data-act="orgQuitte">${ic('cadenas', 's')}Quitter l’espace organisateur</button></div>`;
  return { html, titre: 'Organisateur', onglet: 'plus' };
};

VUES.orgListe = type => {
  const T = ORG[type], o = etat.org; if (!T || !o.ouvert) return VUES.org();
  const ligne = (id, t, s, fige) => (fige ? `<div class="ligne-lien fige"><span><b>${esc(t)}</b><span>${esc(s)}</span></span><span class="petit doux">Site PPF</span></div>` : `<button class="ligne-lien" data-go="orgFiche/${type}/${id}"><span><b>${esc(t)}</b><span>${esc(s)}</span></span>${ic('suite', 's')}</button>`);
  let l = [];
  if (type === 'etape') l = aVenir().filter(e => e.etat !== 'termine').map(e => ligne(e.id, e.ville, `${quand(e)} · ${e.places != null ? `${milliers(inscrites(e))} / ${milliers(e.places)} équipes` : 'nombre d’équipes à fixer'}${e.file ? ' · file d’attente' : ''}`));
  if (type === 'resultat') l = o.resultats.map(x => ligne(x.id, `${x.a} ${x.sa} – ${x.sb} ${x.b}`, `${x.lieu} · ${x.phase}`));
  if (type === 'points') l = o.points.map(x => ligne(x.id, `${x.nom} · ${x.pts} pt${x.pts > 1 ? 's' : ''}`, `${x.motif} à ${x.lieu} · ${CIRCUITS[x.circuit].nom}`));
  if (type === 'video') l = [...o.videos.map(x => ligne(x.uid, x.titre, `${x.sous || 'Vidéo'} · ${CIRCUITS[x.circuit].nom}`)), ...BASE.videos.map(x => ligne('', x.titre, x.sous, true))];
  if (type === 'actu') l = [...o.actus.slice().sort((a, b) => b.date.localeCompare(a.date)).map(x => ligne(x.id, x.titre, x.date > auj() ? `Paraîtra le ${dateLongue(x.date)}` : `Publiée le ${dateLongue(x.date)}`)), ...BASE.actus.map(x => ligne('', x.titre, dateLongue(x.date), true))];
  if (type === 'produit') l = [...o.produits, ...BASE.produits.map(p => ({ ...p, ...(o.prodMod[p.id] || {}) }))].map(x => ligne(x.id, x.nom, `${euros(x.prix)} · ${x.dispo === false ? 'retiré de la vente' : 'en vente'}`));
  const html = `<div class="bloc" style="margin-top:10px"><button class="btn large" data-go="orgFiche/${type}/nouveau">${ic('ajoute', 's')}${T.ajout}</button></div>
    ${type === 'points' ? `<p class="petit doux bloc" style="margin-top:14px">Barème : ${BAREME.map(([n, p]) => `${n.toLowerCase()} ${p}`).join(' · ')}.</p>` : ''}
    <div class="lignes" style="margin-top:14px">${l.join('') || `<p class="vide-liste">${T.vide || ''}</p>`}</div>`;
  return { html, titre: T.titre, onglet: 'plus' };
};

VUES.orgFiche = (type, id) => {
  const T = ORG[type], o = etat.org; if (!T || !o.ouvert) return VUES.org();
  const neuf = id === 'nouveau', x = neuf ? {} : trouveOrg(type, id); if (!x) return VUES.orgListe(type);
  const base = !neuf && (type === 'etape' ? !x.org : !!x.base), champs = champsOrg(type, x, base);
  let corps = '';
  for (let k = 0; k < champs.length; k++) corps += champs[k].duo ? `<div class="duo">${champOrg(champs[k])}${champOrg(champs[++k])}</div>` : champOrg(champs[k]);
  const tete = base ? `<div class="bloc" style="margin:14px 0 16px"><span class="etiq">${type === 'etape' ? `${quand(x)} · ${esc(x.format)}` : esc(x.cat)}</span><h2 class="affiche titre-pas">${esc(type === 'etape' ? x.ville : x.nom)}</h2><p class="petit doux" style="margin-top:8px">${type === 'etape' ? 'Les dates et le lieu viennent du site PPF. Vous réglez ici les places, l’ouverture des inscriptions et la file d’attente.' : 'La fiche vient de la boutique PPF. Vous réglez ici le prix et la mise en vente.'}</p></div>` : '<div style="height:14px"></div>';
  const html = `${tete}<form class="form" id="fo" novalidate>${corps}</form>
    ${type === 'points' ? `<datalist id="o-joueurs">${[...new Set(Object.values(CLASSEMENTS).flatMap(c => c.lignes.map(l => l[1])).concat(o.points.map(p => p.nom)))].map(n => `<option value="${esc(n)}">`).join('')}</datalist>` : ''}
    ${type === 'etape' && !neuf ? `<div class="bloc" style="margin-top:18px"><button class="btn2" style="width:100%" data-go="orgInscrits/${x.id}">${ic('equipe', 's')}Voir les équipes inscrites</button></div>` : ''}
    ${!neuf && !base ? `<div class="bloc" style="margin-top:12px"><button class="btn2 danger" style="width:100%" data-act="orgSupprime" data-arg="${type}/${id}">${ic('poubelle', 's')}Supprimer</button></div>` : ''}`;
  return { html, titre: neuf ? T.neuf : T.modif, onglet: 'plus', sansOnglets: true, fixe: `<button class="btn large" data-act="orgEnregistre" data-arg="${type}/${id}">Enregistrer</button>`, apres: r => {
    const ph = $('#o-photo', r);
    if (ph) ph.addEventListener('change', () => {
      const f = ph.files && ph.files[0]; if (!f) return;
      const lecteur = new FileReader();
      lecteur.onload = () => { const im = new Image(); im.onload = () => {
        const c = document.createElement('canvas'), k = Math.min(1, 560 / Math.max(im.width, im.height)); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        ph.dataset.url = c.toDataURL('image/jpeg', .82); const a = $('#o-photo-vue'); a.style.backgroundImage = `url(${ph.dataset.url})`; a.innerHTML = '';
      }; im.onerror = () => toast('Cette image ne peut pas être lue', 'info'); im.src = lecteur.result; };
      lecteur.readAsDataURL(f);
    });
  } };
};

VUES.orgInscrits = id => {
  const e = parId(id), o = etat.org; if (!e || !o.ouvert) return VUES.org();
  const l = etat.inscriptions.filter(i => i.etape === id), n = inscrites(e), r = restantes(e), i = infoEtat(e), att = etat.attente.includes(id) ? 1 : 0;
  const html = `<div class="entete" style="gap:8px"><span class="etiq">${quand(e)} · ${esc(e.format)}</span><h2 class="affiche">${esc(e.ville)}</h2></div>
    ${e.places != null ? `<div class="cles trois"><div><b class="chiffre">${milliers(n)}</b><span>équipes inscrites</span></div><div><b class="chiffre">${milliers(e.places)}</b><span>au maximum</span></div><div><b class="chiffre">${milliers(r)}</b><span>${r > 1 ? 'places restantes' : 'place restante'}</span></div></div>
    <div class="bloc" style="margin-top:14px;display:grid;gap:10px"><div class="jauge ${i.c}"><i style="width:${Math.min(100, Math.round(n / e.places * 100))}%"></i></div><p class="petit doux">${e.deja ? `${milliers(e.deja)} équipes déjà inscrites (chiffre d’exemple) · ` : ''}${l.length} inscrite${l.length > 1 ? 's' : ''} depuis cet appareil${att ? ' · 1 équipe en liste d’attente' : ''}${e.file ? ' · file d’attente activée' : ''}</p></div>` : '<p class="note">Aucun nombre maximum d’équipes n’est fixé pour ce tournoi.</p>'}
    <div class="bloc rangee" style="margin-top:14px"><button class="btn2" data-go="orgFiche/etape/${e.id}">Régler les places</button>${l.length ? `<button class="btn2" data-act="orgCopie" data-arg="${e.id}">${ic('copie', 's')}Copier la liste</button>` : ''}</div>
    <section class="section" style="margin-top:28px"><header><h2 class="affiche">Équipes</h2>${l.length ? `<span class="petit doux">${l.filter(b => o.presents[b.numero]).length} / ${l.length} pointée${l.length > 1 ? 's' : ''}</span>` : ''}</header>
      <div class="bloc" style="display:grid;gap:10px">${l.map(b => { const la = o.presents[b.numero]; return `<article class="carte equipe-ins"><header><b class="chiffre num">${esc(b.numero)}</b><span class="etat ${la ? 'ouvert' : 'termine'}">${la ? '<i></i>Présente' : 'À pointer'}</span></header><h3>${esc(b.equipe || 'Équipe sans nom')}</h3><ul>${b.joueurs.map((j, k) => `<li>${esc(j)}${b.licences ? ` · licence ${esc(b.licences[k])}` : ''}</li>`).join('')}</ul><span class="petit doux">${esc(b.mail || '')}${b.tel ? ' · ' + esc(b.tel) : ''}</span><div class="rangee"><button class="btn2" data-act="orgPointe" data-arg="${esc(b.numero)}">${ic(la ? 'annule' : 'ok', 's')}${la ? 'Annuler le pointage' : 'Pointer l’équipe'}</button><button class="btn2 danger" data-act="orgAnnule" data-arg="${esc(b.numero)}">Annuler</button></div></article>`; }).join('') || `<p class="vide-liste" style="padding:18px 0">Aucune équipe inscrite depuis cet appareil. Inscrivez-en une depuis la fiche de l’étape pour la voir arriver ici.</p>`}</div>
    </section>`;
  return { html, titre: 'Inscriptions', onglet: 'plus' };
};

Object.assign(ACT, {
  orgEntre() { etat.org.ouvert = true; sauve(); rendre({ silence: true }); },
  orgQuitte() { etat.org.ouvert = false; sauve(); pile.length = 0; aller('plus', { racine: true }); toast('Espace organisateur fermé', 'info'); },
  orgPointe(num) { const p = etat.org.presents; if (p[num]) delete p[num]; else p[num] = new Date().toISOString(); sauve(); rendre({ y: vue.scrollTop, silence: true }); if (p[num]) toast('Équipe pointée'); },
  orgAnnule(num) { feuille(`<h3 class="affiche">Annuler cette inscription ?</h3><p class="doux">L’équipe ${esc(num)} libère sa place. Dans l’application finale, elle est prévenue et remboursée selon le règlement.</p><div class="rangee"><button class="btn2" data-act="ferme">Garder</button><button class="btn" data-act="orgAnnuleOui" data-arg="${esc(num)}">Annuler l’inscription</button></div>`); },
  orgAnnuleOui(num) { retire(num); fermeFeuille(); rendre({ y: vue.scrollTop, silence: true }); toast('Inscription annulée, place libérée', 'info'); },
  orgCopie(id) {
    const e = parId(id), l = etat.inscriptions.filter(i => i.etape === id);
    copier([`${e.titre} : ${l.length} équipe${l.length > 1 ? 's' : ''}`, 'Numéro;Équipe;Joueurs et licences;E-mail;Téléphone', ...l.map(b => [b.numero, b.equipe || '', b.joueurs.map((j, k) => `${j}${b.licences ? ' (' + b.licences[k] + ')' : ''}`).join(', '), b.mail || '', b.tel || ''].join(';'))].join('\n'), 'Liste copiée, prête à coller dans un tableur');
  },
  orgEnregistre(arg) {
    const [type, id] = arg.split('/'), T = ORG[type], o = etat.org, neuf = id === 'nouveau', x = neuf ? {} : trouveOrg(type, id); if (!x) return;
    const base = !neuf && (type === 'etape' ? !x.org : !!x.base), { o: v, faux } = lisOrg(champsOrg(type, x, base));
    nettoieErreurs(); faux.forEach(([c, m]) => erreur(c, m));
    if (faux.length) { const el = document.getElementById(faux[0][0]); if (el) { el.focus({ preventScroll: true }); vue.scrollTo({ top: vue.scrollTop + el.getBoundingClientRect().top - vue.getBoundingClientRect().top - vue.clientHeight * .35, behavior: calme ? 'auto' : 'smooth' }); } return toast(`${faux.length} champ${faux.length > 1 ? 's' : ''} à vérifier`, 'info'); }
    const range = (liste, obj, cle = 'id') => { const k = liste.findIndex(y => y[cle] === obj[cle]); if (k < 0) liste.unshift(obj); else liste[k] = obj; };
    const lieu = idE => { const e = parId(idE); return e ? e.ville : ''; };
    if (type === 'etape') {
      const jauge = { places: v.places, deja: v.deja || 0, file: v.file, ouverture: v.ouverture || '' }; if (v.tarif != null) jauge.tarif = v.tarif;
      if (base) o.reglages[id] = jauge;
      else range(o.etapes, { id: neuf ? idOrg() : id, circuits: v.circuits, ville: v.ville, dep: v.dep || '', titre: `PPF Tour ${v.debut.slice(0, 4)} : ${v.ville}`, niveau: v.niveau, format: v.format, debut: v.debut, fin: v.fin || v.debut, lieu: v.lieu, etat: 'ouvert', organisateur: v.organisateur || undefined, texte: v.texte || '', image: neuf ? (o.etapes.length % 2 ? 'etape1' : 'etape2') : x.image, tarif: 0, ...jauge });
    }
    if (type === 'resultat') range(o.resultats, { id: neuf ? idOrg() : id, etape: v.etape, lieu: lieu(v.etape), phase: v.phase, a: v.a, b: v.b, sa: v.sa, sb: v.sb });
    if (type === 'points') { const pts = ([...BAREME, ['Bonus de fidélité', 1]].find(b => b[0] === v.motif) || [0, 0])[1]; range(o.points, { id: neuf ? idOrg() : id, circuit: v.circuit, nom: v.nom.replace(/\s+/g, ' '), club: v.club, etape: v.etape, lieu: lieu(v.etape), motif: v.motif, pts }); }
    if (type === 'video') range(o.videos, { uid: neuf ? idOrg() : id, id: idYoutube(v.url), titre: v.titre, sous: v.sous || '', circuit: v.circuit, date: v.date }, 'uid');
    if (type === 'actu') range(o.actus, { id: neuf ? idOrg() : id, titre: v.titre, texte: v.texte, date: v.date, lien: v.lien || '' });
    if (type === 'produit') { if (base) o.prodMod[id] = { prix: v.prix, dispo: v.dispo }; else range(o.produits, { id: neuf ? idOrg() : id, nom: v.nom, prix: v.prix, cat: v.cat || 'Accessoire', texte: v.texte || '', tailles: v.tailles, dispo: v.dispo, photo: v.photo || '' }); }
    applique(); sauve(); retour();
    toast(type === 'actu' && v.date > auj() ? `Actualité programmée pour le ${dateLongue(v.date)}` : type === 'etape' && neuf ? `Tournoi ajouté : ${milliers(v.places)} équipes au maximum` : T.ok);
  },
  orgSupprime(arg) {
    const [type, id] = arg.split('/');
    if (type === 'etape' && etat.inscriptions.some(i => i.etape === id)) return toast('Des équipes y sont inscrites : annulez d’abord leurs inscriptions', 'info');
    feuille(`<h3 class="affiche">Supprimer ?</h3><p class="doux">${type === 'etape' ? 'Le tournoi disparaît du calendrier des joueurs.' : 'Cet élément ne sera plus visible par les joueurs.'}</p><div class="rangee"><button class="btn2" data-act="ferme">Garder</button><button class="btn" data-act="orgSupprimeOui" data-arg="${esc(arg)}">Supprimer</button></div>`);
  },
  orgSupprimeOui(arg) {
    const [type, id] = arg.split('/'), o = etat.org, cle = type === 'etape' ? 'etapes' : ORG[type].cle;
    o[cle] = o[cle].filter(x => (x.uid || x.id) !== id);
    if (type === 'etape') { etat.alertes = etat.alertes.filter(a => a !== id); etat.attente = etat.attente.filter(a => a !== id); o.resultats = o.resultats.filter(r => r.etape !== id); if (etat.brouillon && etat.brouillon.etape === id) etat.brouillon = null; }
    applique(); sauve(); fermeFeuille(); retour(); toast('Supprimé', 'info');
  },
});

document.addEventListener('click', ev => {
  const go = ev.target.closest('[data-go]');
  if (go) { ev.preventDefault(); if (go.dataset.ferme || $('#feuille').classList.contains('ouvert')) fermeFeuille(); return aller(go.dataset.go, { racine: !!go.dataset.racine }); }
  const a = ev.target.closest('[data-act]');
  if (a && !a.disabled) { ev.preventDefault(); const f = ACT[a.dataset.act]; if (f) f(a.dataset.arg, a); }
});

document.addEventListener('input', ev => { const c = ev.target.closest && ev.target.closest('.champ.faux'); if (c) { c.classList.remove('faux'); const m = $('.erreur', c); if (m) m.remove(); ev.target.removeAttribute('aria-invalid'); } });
document.addEventListener('submit', ev => { ev.preventDefault(); if (ev.target.id === 'f') ACT.suivant(); else if (ev.target.id === 'fp') ACT.profil(); else if (ev.target.id === 'fo') { const b = $('#fixe [data-act="orgEnregistre"]'); if (b) ACT.orgEnregistre(b.dataset.arg); } });
document.addEventListener('keydown', ev => {
  const d = ev.target.closest && ev.target.closest('.defile');
  if (d && ev.target === d && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) { ev.preventDefault(); glisseListe(d, ev.key === 'ArrowLeft' ? -1 : 1); }
});

/* ---------- démarrage */
const pl = $('#pitchLogo'); if (pl) pl.src = IMG.logo;
const RACINES = ONGLETS.map(o => o[0]);
const lisHash = () => { let r = ''; try { r = decodeURIComponent((location.hash || '').replace(/^#\/?/, '')); } catch (e) { /* adresse illisible */ } return r && VUES[r.split('/')[0]] ? r : ''; };
function demarre(d) {
  if (d && d.etat) Object.assign(etat, d.etat);
  applique();
  const r = d && typeof d.route === 'string' && VUES[d.route.split('/')[0]] ? d.route : '';
  courante = r || lisHash() || 'accueil';
  rendre({ silence: true });
}
// Si la page est rechargée par une nouvelle version, on reprend là où l'on en était.
const hot = window.claude && window.claude.hot;
try { if (hot && hot.snapshot) hot.snapshot(() => ({ etat, route: courante })); } catch (e) { /* sans reprise */ }
if (hot && hot.ready) hot.ready(demarre); else demarre((hot && hot.data) || {});
window.addEventListener('hashchange', () => { const r = lisHash(); if (r && r !== courante) aller(r, { racine: RACINES.includes(r) }); });
})();
