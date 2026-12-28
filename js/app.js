/* =====================================================================
   Interface du simulateur (vanilla JS, aucune dépendance)
   Onglets : Synthèse · Communes & cotisations · Effectifs & places · Personnel · Budget (un sous-onglet par année)
   ===================================================================== */
(function () {
  const M = window.Model;
  const LS_KEY = "sisbmt-simulateur-v1";
  const clone = (o) => JSON.parse(JSON.stringify(o));

  /* ---------------- État ---------------- */
  let migre = false;
  // Mise à niveau d'une sauvegarde v5 (conserve les saisies) : ajout des postes
  function migrer(s) {
    if (s && s.version === 5) {
      s.postes = clone(window.DEFAULT_STATE.postes);
      if (s.hyp) delete s.hyp.cleCalculPersonnel;
      s.version = 6;
    }
    if (s && s.version === 6) {
      const def = window.DEFAULT_STATE.communes;
      (s.communes || []).forEach((c) => {
        const d = def.find((x) => x.id === c.id || x.nom === c.nom);
        if (c.budgetCommune == null) { c.budgetCommune = d ? d.budgetCommune : Math.round((+c.pop || 0) * 1000); c.budgetSource = d ? d.budgetSource : "Estimation : 1 000 €/hab."; }
      });
      s.version = 7;
    }
    if (s && s.version === 7) {
      // Remplace les communes hors membre provisoires par Angely, Coutarnoux, Guillon
      if (!Array.isArray(s.horsMembres) || s.horsMembres.every((h) => /^Commune hors membre/.test(h.nom))) s.horsMembres = clone(window.DEFAULT_STATE.horsMembres);
      s.version = 8;
    }
    if (s && s.version === 8) {
      // Prix du repas mis à jour (achat 4,05 €, vente 5 €) pour 2027-2029, si non modifiés
      const def = window.DEFAULT_STATE.lignes;
      ["d6288", "r7067"].forEach((id) => {
        const l = (s.lignes || []).find((x) => x.id === id), d = def.find((x) => x.id === id);
        if (!l || !d) return;
        [2027, 2028, 2029].forEach((y) => { if (l.montants && +l.montants[y] === +l.montant) l.montants[y] = d.montants[y]; });
        l.com = d.com;
      });
      s.version = 9;
    }
    if (s && s.version === 9) {
      // Conductrice : 30 min de conduite par jour, le reste en classe / cantine
      const ps = s.postes || [];
      const i = ps.findIndex((p) => p.id === "p2" && p.cat === "TRA" && +p.heures === 15);
      if (i >= 0) ps.splice(i, 1, ...clone(window.DEFAULT_STATE.postes.filter((p) => ["p2", "p5", "p6"].includes(p.id))));
      s.version = 10;
    }
    if (s && s.version === 10) {
      // Postes réels : plus de garderie (assurée par la CC du Serein), ajout de l'accompagnement bus
      const ps = s.postes || [];
      const g = ps.find((p) => p.id === "p3" && p.cat === "GAR");
      if (!ps.length || (g && +g.heures === 15)) s.postes = clone(window.DEFAULT_STATE.postes);
      s.version = 11;
    }
    if (s && s.version === 11) {
      // Effectifs 2026 = ceux retenus pour le calcul des cotisations 2026 (5/1/3/14/2/8)
      const anc = { c1: 8, c2: 2, c3: 3, c4: 7, c5: 1, c6: 10 };
      (s.communes || []).forEach((c) => {
        const d = window.DEFAULT_STATE.communes.find((x) => x.id === c.id);
        if (d && c.enfants && +c.enfants[2026] === anc[c.id]) c.enfants[2026] = d.enfants[2026];
      });
      s.version = 12;
    }
    if (s && s.version === 12) {
      // Effectifs par classe (grille vide : rien ne change tant qu'elle n'est pas remplie)
      if (!s.classes) s.classes = clone(window.DEFAULT_STATE.classes);
      s.version = 13;
    }
    if (s && s.version === 13) {
      const D = window.DEFAULT_STATE;
      // Réalisé 2025 : grand livre complet de l'exercice
      (s.lignes || []).forEach((l) => { const d = D.lignes.find((x) => x.id === l.id); if (d && l.sens === "dep") l.real25 = d.real25; });
      // Postes : on remplace les heures provisoires d'origine par les postes réels (coût annuel)
      const ancien = { p1: 30, p5: 9, p6: 8, p4: 10, p2: 2, p7: 6 };
      const inchange = Array.isArray(s.postes) && s.postes.length === 6 && s.postes.every((p) => ancien[p.id] === +p.heures);
      if (!Array.isArray(s.postes) || !s.postes.length || inchange) s.postes = clone(D.postes);
      if (!s.postes2025) s.postes2025 = clone(D.postes2025);
      if (s.eleves2025 == null) s.eleves2025 = D.eleves2025;
      s.version = 14;
    }
    if (s && s.version === 14) {
      // Postes : coûts 2026 annualisés, si les postes n'ont pas été modifiés depuis la v14
      const v14 = { p1: 18828, p5: 9223, p6: 15096, p7: 5774, p4: 9339, p8: 9092 };
      if (Array.isArray(s.postes) && s.postes.length === 6 && s.postes.every((p) => v14[p.id] === +p.cout)) s.postes = clone(window.DEFAULT_STATE.postes);
      s.version = 15;
    }
    if (s && s.version === 15) {
      // Effectifs d'une année = rentrée de septembre de cette année ; la clé des
      // cotisations N utilise la rentrée N−1. Ancien enfants[N+1] → nouveau enfants[N].
      const H = (s.meta && s.meta.histYear) || 2025, last = Math.max(...((s.meta && s.meta.years) || [2029]));
      [...(s.communes || []), ...(s.horsMembres || [])].forEach((c) => {
        const o = c.enfants || {}, nw = {};
        for (let y = H; y <= last; y++) { const v = o[y + 1] != null ? o[y + 1] : o[y]; if (v != null) nw[y] = v; }
        c.enfants = nw;
      });
      s.meta.cleDecalee = true;
      s.version = 16;
    }
    if (s && s.version === 16) {
      // Onglet « Places hors secteur » : plafond et nouveaux PS attendus
      if (!s.accueil) s.accueil = clone(window.DEFAULT_STATE.accueil);
      s.version = 17;
    }
    return s;
  }
  function load() {
    try {
      const s = migrer(JSON.parse(localStorage.getItem(LS_KEY)));
      if (s && s.version === window.DEFAULT_STATE.version) return s;
      if (s) migre = true;
    } catch (e) {}
    return clone(window.DEFAULT_STATE);
  }
  let state = load();

  /* ---------------- Effectifs par classe ---------------- */
  const NIVEAUX = ["TPS", "PS", "MS", "GS", "CP", "CE1", "CE2", "CM1", "CM2"];
  const niveaux = () => {
    const c = state.classes || {};
    const a = NIVEAUX.indexOf(c.premier), b = NIVEAUX.indexOf(c.dernier);
    return NIVEAUX.slice(a < 0 ? 1 : a, (b < 0 ? NIVEAUX.length - 1 : b) + 1);
  };
  const toutesCommunes = () => [...state.communes.filter((c) => c.statut === "membre"), ...(state.horsMembres || [])];
  const grille = (id) => ((state.classes || {}).effectifs || {})[id] || {};
  const aGrille = (id) => niveaux().some((n) => +grille(id)[n] > 0);
  // Effectifs d'une commune à la rentrée r : chaque niveau monte d'un cran par an.
  function projClasse(id, r) {
    const cl = state.classes, nv = niveaux(), g = grille(id), k = r - cl.rentree;
    const ent = (cl.entrees || {})[id] || {};
    const par = {};
    nv.forEach((n, i) => { par[n] = i >= k ? +g[nv[i - k]] || 0 : +ent[r - i] || 0; });
    const total = nv.reduce((x, n) => x + par[n], 0);
    return { par, total };
  }
  // Effectifs de l'année N = rentrée N (les cotisations N+1 se répartissent dessus).
  function syncClasses() {
    const cl = state.classes;
    if (!cl) return;
    toutesCommunes().forEach((c) => {
      if (!aGrille(c.id)) return;
      YEARS().forEach((y) => { if (y >= cl.rentree) c.enfants[y] = projClasse(c.id, y).total; });
    });
  }
  // Mouvements d'une commune entre la rentrée r−1 et la rentrée r
  function mouvements(c, r) {
    const cur = +c.enfants[r] || 0, prev = +c.enfants[r - 1] || 0;
    if (!aGrille(c.id)) return { entrent: Math.max(0, cur - prev), sortent: Math.max(0, prev - cur) };
    return { entrent: +((state.classes.entrees || {})[c.id] || {})[r] || 0, sortent: projClasse(c.id, r - 1).par[niveaux().slice(-1)[0]] || 0 };
  }
  // Places ouvertes au hors secteur à chaque rentrée = plafond − élèves prévus.
  // Les PS attendus qui ne sont pas encore saisis par commune s'ajoutent, et restent les années suivantes.
  function placesHorsSecteur() {
    const ac = state.accueil, mem = membres(), hors = state.horsMembres || [];
    const som = (l, f) => l.reduce((x, c) => x + f(c), 0);
    let dejaAjoutes = 0, estime = false;
    const inconnues = []; // rentrées sans PS connus : elles rendent aussi incertaines les suivantes
    return YEARS().filter((r) => r > state.classes.rentree).map((r) => {
      const saisis = som(mem, (c) => mouvements(c, r).entrent), entrentHors = som(hors, (c) => mouvements(c, r).entrent);
      const att = (ac.attendus || {})[r], ajout = Math.max(0, (+att || 0) - saisis);
      const sortants = [...mem, ...hors].map((c) => ({ nom: c.nom, hors: hors.includes(c), n: mouvements(c, r).sortent })).filter((x) => x.n > 0);
      const restentMem = som(mem, (c) => +c.enfants[r] || 0) - saisis + dejaAjoutes;
      const restentHors = som(hors, (c) => +c.enfants[r] || 0) - entrentHors;
      const entrentMem = saisis + ajout, total = restentMem + restentHors + entrentMem + entrentHors;
      dejaAjoutes += ajout;
      if (att == null && !saisis) inconnues.push(r);
      if (att != null && +att >= saisis) estime = true;
      return { r, saisis, ajout, estime, inconnues: [...inconnues], inconnu: att == null && !saisis, sortants, sortent: som(sortants, (x) => x.n),
        restentMem, restentHors, entrentMem, entrentHors, total, places: Math.max(0, ac.plafond - total), exces: Math.max(0, total - ac.plafond) };
    });
  }
  // PS attendus par rentrée qui ne sont pas encore saisis dans une commune
  const psAttendus = () => placesHorsSecteur().map((p) => ({ r: p.r, n: p.ajout }));
  const YEARS = () => state.meta.years;
  const BASE = () => state.meta.baseYear;
  syncClasses();
  let R = M.compute(state);
  const ui = { tab: "synthese", budgetYear: BASE(), clTab: "all", ceYear: BASE() + 1, ceTab: "moy", year: BASE() + 1, commune: (state.communes[0] || {}).id, matrice: "eur", hausse: 2 };

  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {} }
  function commit() { syncClasses(); save(); R = M.compute(state); scheduleRender(); }

  /* ---------------- Formatage ---------------- */
  const nf0 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nfp = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const eur = (v) => (v == null || isNaN(v) ? "–" : nf0.format(Math.round(v)) + " €");
  const eur2 = (v) => (v == null || isNaN(v) ? "–" : nf2.format(v) + " €");
  const pct = (v) => (isFinite(v) ? nfp.format(v * 100) + " %" : "–");
  const delta = (v, inverse) => {
    if (Math.abs(v) < 0.5) return `<span class="muted">=</span>`;
    const cls = (v > 0) !== !!inverse ? "up" : "down";
    return `<span class="${cls}">${v > 0 ? "+" : "−"}${nf0.format(Math.abs(Math.round(v)))} €</span>`;
  };
  const dpctTxt = (a, b) => {
    if (!b || Math.abs(a - b) < 0.5) return `<span class="muted">=</span>`;
    const v = (a - b) / Math.abs(b);
    return `<span class="${v > 0 ? "up" : "down"}">${v > 0 ? "+" : "−"}${nfp.format(Math.abs(v) * 100)} %</span>`;
  };
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const parseNum = (s) => {
    const v = parseFloat(String(s).replace(/\s| | |€|%/g, "").replace(",", "."));
    return isFinite(v) ? v : 0;
  };
  const fmtIn = (v, dec = 2) => (v == null || v === "" ? "" : Number(v).toLocaleString("fr-FR", { maximumFractionDigits: dec, useGrouping: true }));

  /* ---------------- Champs ---------------- */
  const numIn = (p, v, cls = "", dec = 2) => `<input class="num ${cls}" inputmode="decimal" data-p="${p}" data-t="n" value="${fmtIn(v, dec)}">`;
  const txtIn = (p, v, cls = "") => `<input class="txt ${cls}" data-p="${p}" data-t="s" value="${esc(v)}">`;
  const selIn = (p, v, opts, t = "s") =>
    `<select class="sel" data-p="${p}" data-t="${t}">${Object.entries(opts).map(([k, l]) => `<option value="${esc(k)}" ${String(k) === String(v) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const chkIn = (p, v) => `<input type="checkbox" data-p="${p}" data-t="b" ${v ? "checked" : ""}>`;
  const catOpts = () => Object.fromEntries(Object.entries(M.CATS).filter(([k]) => k !== "FDR" && k !== "HORS").map(([k, c]) => [k, c.lib]));
  const yearSeg = (cur, act = "year") => `<div class="seg">${YEARS().map((yy) => `<button data-act="${act}" data-arg="${yy}" class="${yy === cur ? "on" : ""}">${yy}</button>`).join("")}</div>`;

  function setPath(p, v) {
    const ks = p.split("."); let o = state;
    for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null) o[ks[i]] = {}; o = o[ks[i]]; }
    o[ks[ks.length - 1]] = v;
  }

  /* ---------------- Graphiques SVG ---------------- */
  function bars(labels, values, color = "#1f4e79", H = 220) {
    const colorOf = (i) => (Array.isArray(color) ? color[i] : color);
    const W = 640, pl = 64, pr = 10, pt = 22, pb = 30;
    const max = Math.max(1, ...values) * 1.12;
    const gw = (W - pl - pr) / labels.length, bw = Math.min(70, gw * 0.55);
    const y = (v) => pt + (H - pt - pb) * (1 - v / max);
    let g = "";
    for (let i = 0; i <= 4; i++) {
      const v = (max / 4) * i, yy = y(v);
      g += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" stroke="#eceae3"/><text x="${pl - 6}" y="${yy + 4}" font-size="10" text-anchor="end" fill="#888">${nf0.format(Math.round(v / 1000))} k€</text>`;
    }
    labels.forEach((lab, i) => {
      const v = values[i], x = pl + gw * i + (gw - bw) / 2, yy = y(Math.max(0, v));
      g += `<rect x="${x}" y="${yy}" width="${bw}" height="${Math.max(0, H - pb - yy)}" fill="${colorOf(i)}" rx="2"><title>${lab} : ${eur(v)}</title></rect>`;
      g += `<text x="${x + bw / 2}" y="${yy - 6}" font-size="11" font-weight="600" text-anchor="middle" fill="#333">${eur(v)}</text>`;
      g += `<text x="${x + bw / 2}" y="${H - 10}" font-size="11" text-anchor="middle" fill="#444">${lab}</text>`;
    });
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img">${g}</svg></div>`;
  }
  function lineChart(labels, series, H = 240, opt = {}) {
    const W = 640, pl = 64, pr = 150, pt = 14, pb = 28;
    const axe = opt.axe || ((v) => `${nf0.format(Math.round(v / 1000))} k€`), tip = opt.tip || eur, refs = opt.refs || [];
    const max = Math.max(opt.min || 1, ...series.flatMap((s) => s.values), ...refs.map((r) => r.v)) * 1.08;
    const x = (i) => pl + ((W - pl - pr) * i) / Math.max(1, labels.length - 1);
    const y = (v) => pt + (H - pt - pb) * (1 - v / max);
    let g = "";
    for (let i = 0; i <= 4; i++) {
      const v = (max / 4) * i, yy = y(v);
      g += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" stroke="#eceae3"/><text x="${pl - 6}" y="${yy + 4}" font-size="10" text-anchor="end" fill="#888">${axe(v)}</text>`;
    }
    refs.forEach((r) => (g += `<line x1="${pl}" x2="${W - pr}" y1="${y(r.v)}" y2="${y(r.v)}" stroke="${r.color}" stroke-dasharray="4 3"/><text x="${pl + 4}" y="${y(r.v) - 3}" font-size="9.5" fill="${r.color}">${esc(r.label)}</text>`));
    labels.forEach((l, i) => (g += `<text x="${x(i)}" y="${H - 8}" font-size="11" text-anchor="middle" fill="#444">${l}</text>`));
    const lastY = [];
    series.forEach((s) => {
      g += `<polyline fill="none" stroke="${s.color}" stroke-width="2" points="${s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/>`;
      s.values.forEach((v, i) => (g += `<circle cx="${x(i)}" cy="${y(v)}" r="2.6" fill="${s.color}"><title>${esc(s.name)} ${labels[i]} : ${tip(v)}</title></circle>`));
      let ly = y(s.values[s.values.length - 1]) + 4;
      while (lastY.some((p) => Math.abs(p - ly) < 11)) ly += 11;
      lastY.push(ly);
      const nm = s.name.length > 24 ? s.name.slice(0, 23) + "…" : s.name;
      g += `<text x="${W - pr + 6}" y="${ly}" font-size="10.5" fill="${s.color}">${esc(nm)}</text>`;
    });
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img">${g}</svg></div>`;
  }
  const PALETTE = ["#1f4e79", "#d08a2c", "#3c9a74", "#8a6bb8", "#c4566b", "#2f9bb3", "#a3a03a", "#6b7a8f", "#d4663a", "#5a8f29"];
  function hbars(an) {
    const rows = Object.entries(an).filter(([, v]) => Math.abs(v) > 0.5).sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...rows.map(([, v]) => Math.abs(v)));
    return `<div class="hbars">${rows.map(([k, v]) => `<div class="row"><div><span class="sw" style="background:${M.CATS[k].color}"></span>${M.CATS[k].lib}</div><div class="track"><div class="fill" style="width:${(Math.abs(v) / max) * 100}%;background:${M.CATS[k].color};opacity:${v < 0 ? 0.4 : 1}"></div></div><div class="n" style="text-align:right">${eur(v)}</div></div>`).join("")}</div>`;
  }
  // Camembert (anneau) : slices = [{ label, value, color }] (valeurs positives)
  function donut(slices, opt = {}) {
    const S = opt.size || 170, r = S / 2 - 4, ri = r * (opt.inner ?? 0.6), cx = S / 2, cy = S / 2;
    const pos = slices.filter((s) => s.value > 0.5);
    const tot = pos.reduce((a, s) => a + s.value, 0) || 1;
    let a0 = -Math.PI / 2, g = "";
    const pt = (rad, a) => `${cx + rad * Math.cos(a)},${cy + rad * Math.sin(a)}`;
    pos.forEach((s) => {
      const f = s.value / tot, a1 = a0 + f * 2 * Math.PI;
      if (f > 0.9999) {
        g += `<circle cx="${cx}" cy="${cy}" r="${(r + ri) / 2}" fill="none" stroke="${s.color}" stroke-width="${r - ri}"><title>${esc(s.label)} : ${eur(s.value)}</title></circle>`;
      } else {
        const large = f > 0.5 ? 1 : 0;
        g += `<path d="M${pt(r, a0)} A${r},${r} 0 ${large} 1 ${pt(r, a1)} L${pt(ri, a1)} A${ri},${ri} 0 ${large} 0 ${pt(ri, a0)} Z" fill="${s.color}" stroke="#fff" stroke-width="1.5"><title>${esc(s.label)} : ${eur(s.value)} (${pct(f)})</title></path>`;
        if (opt.labels !== false && f >= 0.07) {
          const am = (a0 + a1) / 2, rm = (r + ri) / 2;
          g += `<text x="${cx + rm * Math.cos(am)}" y="${cy + rm * Math.sin(am) + 3.5}" font-size="${S > 200 ? 11 : 9.5}" font-weight="600" text-anchor="middle" fill="#fff">${Math.round(f * 100)} %</text>`;
        }
      }
      a0 = a1;
    });
    if (opt.center) g += `<text x="${cx}" y="${cy + (opt.sub ? -1 : 5)}" font-size="${S > 200 ? 20 : 15}" font-weight="700" text-anchor="middle" fill="#1d2433">${opt.center}</text>`;
    if (opt.sub) g += `<text x="${cx}" y="${cy + 15}" font-size="${S > 200 ? 11 : 9.5}" text-anchor="middle" fill="#6b7280">${opt.sub}</text>`;
    return `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" role="img" style="max-width:100%">${g}</svg>`;
  }
  const legend = (slices, fmt = eur) => {
    const tot = slices.filter((s) => s.value > 0.5).reduce((a, s) => a + s.value, 0) || 1;
    return `<div class="pie-legend">${slices.filter((s) => s.value > 0.5).map((s) => `<div><span class="sw" style="background:${s.color}"></span>${esc(s.label)}<b>${fmt(s.value)}</b><span class="muted">${pct(s.value / tot)}</span></div>`).join("")}</div>`;
  };

  const membres = () => state.communes.filter((c) => c.statut === "membre");
  // Poids de la cotisation dans le budget de fonctionnement de la commune
  const poids = (y, c) => (+c.budgetCommune > 0 ? cotisDe(y, c.id) / +c.budgetCommune : null);
  const poidsTxt = (v) => (v == null ? "–" : `<span style="color:${v >= 0.15 ? "#b4232f" : v >= 0.08 ? "#b8660b" : "inherit"}">${pct(v)}</span>`);
  const cotisDe = (y, id) => (R[y].communes.find((x) => x.id === id) || {}).cotis || 0;

  /* =====================================================================
     SYNTHÈSE
     ===================================================================== */
  function tabSynthese() {
    const yrs = YEARS(), H = state.meta.histYear, ALL = H ? [H, ...yrs] : yrs;
    const first = ALL[0], last = ALL[ALL.length - 1];
    const estime = H && R[H].communes.some((c) => c.estime);
    let h = `<h2>Synthèse ${first}–${last}</h2>
    <p class="lead">Évolution des cotisations des communes membres : ${H ? `${H} (budget primitif), ` : ""}${BASE()} (budget) et la projection ${yrs[1]}–${last}. Les montants de chaque année se modifient dans l'onglet « Budget » (et le personnel dans « Personnel ») ; la clé dans « Communes & cotisations » et les élèves dans « Effectifs & places ».</p>`;

    h += `<div class="kpis">${ALL.map((y, i) => `<div class="kpi"><div class="l">Cotisations ${y}${y === H ? " (BP)" : y > BASE() ? " (projection)" : ""}</div><div class="v">${eur(R[y].besoin)}</div><div class="d">${i ? `${delta(R[y].besoin - R[ALL[i - 1]].besoin)} (${dpctTxt(R[y].besoin, R[ALL[i - 1]].besoin)}) vs ${ALL[i - 1]}` : "budget primitif " + y}</div></div>`).join("")}</div>`;

    const colors = ALL.map((y) => (y === H ? "#9aa5b4" : y === BASE() ? "#b4232f" : "#1f4e79"));
    h += `<div class="grid g2">
      <div class="card"><h3>Cotisations totales par année</h3>${bars(ALL, ALL.map((y) => R[y].besoin), colors)}
        <div class="legend" style="margin-top:6px"><span><span class="sw" style="background:#9aa5b4"></span>${H || ""} budget primitif</span><span><span class="sw" style="background:#b4232f"></span>${BASE()} budget</span><span><span class="sw" style="background:#1f4e79"></span>projection</span></div></div>
      <div class="card"><h3>Cotisation par commune</h3>${lineChart(ALL, membres().map((c, i) => ({ name: c.nom, color: PALETTE[i % PALETTE.length], values: ALL.map((y) => cotisDe(y, c.id)) })))}
        ${estime ? `<p class="small muted">${H} par commune : estimation (clé actuelle, effectifs ${BASE()}) – saisissez les montants réels dans « Communes & cotisations ».</p>` : ""}</div></div>`;

    h += trajectoireCard(ALL);
    if (H) h += hausseCard(H, BASE());

    // Par enfant
    h += `<div class="card"><h3>Cotisation par enfant scolarisé</h3><div class="scroll"><table><thead><tr><th>Commune</th>${yrs.map((y) => `<th class="n">${y}</th>`).join("")}</tr></thead><tbody>
      ${membres().map((c) => `<tr><td>${esc(c.nom)}</td>${yrs.map((y) => { const x = R[y].communes.find((z) => z.id === c.id); return `<td class="n">${x && x.enf ? eur(x.cotis / x.enf) : "–"} <span class="small muted">(${x ? x.enf : 0} enf.)</span></td>`; }).join("")}</tr>`).join("")}
      <tr class="sub"><td>Cotisation moyenne par enfant des communes membres</td>${yrs.map((y) => `<td class="n">${eur(R[y].besoin / (R[y].enf || 1))}</td>`).join("")}</tr>
      <tr class="sub"><td>Coût net moyen d'un enfant accueilli</td>${yrs.map((y) => `<td class="n">${eur(R[y].coutNetEnfant)}</td>`).join("")}</tr>
      </tbody></table></div></div>`;

    h += coutParEnfant();

    // Équilibre
    h += `<div class="grid g2"><div class="card"><h3>Ce qui détermine les cotisations</h3><div class="scroll"><table><thead><tr><th></th>${ALL.map((y) => `<th class="n">${y}</th>`).join("")}</tr></thead><tbody>
      <tr><td>Dépenses de fonctionnement</td>${ALL.map((y) => `<td class="n">${eur(R[y].dep)}</td>`).join("")}</tr>
      <tr><td>− Recettes (hors cotisations des membres)</td>${ALL.map((y) => `<td class="n">${eur(R[y].recAutres)}</td>`).join("")}</tr>
      <tr><td>− Résultat reporté</td>${ALL.map((y) => `<td class="n">${eur(R[y].report)}</td>`).join("")}</tr>
      <tr><td>+ Excédent / fonds de roulement visé</td>${ALL.map((y) => `<td class="n">${eur(R[y].fdr)}</td>`).join("")}</tr>
      <tr class="tot"><td>= Cotisations des membres</td>${ALL.map((y) => `<td class="n">${eur(R[y].besoin)}</td>`).join("")}</tr>
      </tbody></table></div>
      <p class="small muted">${BASE()} comprend des montants ponctuels (déficit reporté, virement à l'investissement, indemnités journalières) et la création d'un fonds de roulement de ${eur(R[BASE()].variationFdr)}.</p></div>
      <div class="card"><h3>À quoi servent les cotisations ? (${BASE() + 1})</h3>${pieServices(R[BASE() + 1], 1, "par an")}</div></div>`;
    return h;
  }

  // D'où vient la hausse entre l'année passée (BP) et l'année de base
  // Trajectoire : dépenses brutes par service (personnel ventilé), réalisé pour l'année historique
  function depParService(y) {
    const H = state.meta.histYear, reel = y === H;
    const out = {};
    state.lignes.filter((l) => l.sens === "dep").forEach((l) => {
      const v = reel ? +l.real25 || 0 : +((l.montants || {})[y] ?? l.montant) || 0;
      out[l.cat] = (out[l.cat] || 0) + v;
    });
    const ps = reel && state.postes2025 ? state.postes2025 : state.postes || [];
    const w = M.poidsPostes(ps), tw = w.reduce((x, v) => x + v, 0);
    if (tw > 0 && out.PER) { const per = out.PER; out.PER = 0; ps.forEach((p, i) => (out[p.cat] = (out[p.cat] || 0) + per * w[i] / tw)); }
    return out;
  }
  function trajectoireCard(ALL) {
    const H = state.meta.histYear;
    const cats = ["SCO", "RES", "TRA", "BAT", "ADM", "ELU", "PER", "FIN"];
    const D = Object.fromEntries(ALL.map((y) => [y, depParService(y)]));
    const used = cats.filter((k) => ALL.some((y) => (D[y][k] || 0) > 1));
    const tot = (y) => used.reduce((x, k) => x + Math.max(0, D[y][k] || 0), 0);
    const W = 900, Hh = 320, pl = 56, pr = 20, pt = 20, pb = 40;
    const max = Math.max(...ALL.map(tot), ...ALL.map((y) => R[y].besoin)) * 1.1;
    const bw = (W - pl - pr) / ALL.length, y = (v) => pt + (Hh - pt - pb) * (1 - v / max);
    let g = "";
    for (let i = 0; i <= 4; i++) { const v = (max / 4) * i; g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#eceae3"/><text x="${pl - 6}" y="${y(v) + 4}" font-size="10" text-anchor="end" fill="#888">${nf0.format(Math.round(v / 1000))} k€</text>`; }
    const pts = [];
    ALL.forEach((yy, i) => {
      const x = pl + i * bw + bw * 0.22, w = bw * 0.56;
      let cum = 0;
      used.forEach((k) => {
        const v = Math.max(0, D[yy][k] || 0); if (!v) return;
        g += `<rect x="${x}" y="${y(cum + v)}" width="${w}" height="${y(cum) - y(cum + v)}" fill="${M.CATS[k].color}"><title>${yy} – ${esc(M.CATS[k].lib)} : ${eur(v)}</title></rect>`;
        if (y(cum) - y(cum + v) > 14) g += `<text x="${x + w / 2}" y="${(y(cum) + y(cum + v)) / 2 + 4}" font-size="10" text-anchor="middle" fill="#fff">${nf0.format(Math.round(v / 1000))} k</text>`;
        cum += v;
      });
      g += `<text x="${x + w / 2}" y="${y(cum) - 6}" font-size="11.5" font-weight="600" text-anchor="middle" fill="#333">${nf0.format(Math.round(cum / 1000))} k€</text>`;
      g += `<text x="${x + w / 2}" y="${Hh - pb + 16}" font-size="11.5" text-anchor="middle" fill="#333">${yy}</text><text x="${x + w / 2}" y="${Hh - pb + 30}" font-size="10" text-anchor="middle" fill="#888">${yy === H ? "réalisé" : yy === BASE() ? "budget" : "projection"}</text>`;
      pts.push([x + w / 2, y(R[yy].besoin), R[yy].besoin]);
    });
    g += `<polyline fill="none" stroke="#b4232f" stroke-width="2.5" stroke-dasharray="6 4" points="${pts.map((p) => p[0] + "," + p[1]).join(" ")}"/>`;
    pts.forEach((p) => (g += `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="#fff" stroke="#b4232f" stroke-width="2.5"><title>Cotisations : ${eur(p[2])}</title></circle>`));
    const a = ALL[0], b = ALL[ALL.length - 1], d = (k) => (D[b][k] || 0) - (D[a][k] || 0);
    const big = used.map((k) => [k, d(k)]).filter(([, v]) => Math.abs(v) > 1500).sort((x, z) => x[1] - z[1]);
    return `<div class="card"><h3>Trajectoire : ce que dépense le syndicat, par service</h3>
      <div class="chart"><svg viewBox="0 0 ${W} ${Hh}" role="img">${g}</svg></div>
      <div class="legend" style="margin-top:6px">${used.map((k) => `<span><span class="sw" style="background:${M.CATS[k].color}"></span>${esc(M.CATS[k].lib)}</span>`).join("")}<span><span class="sw" style="background:#fff;border:2px dashed #b4232f"></span>cotisations des communes</span></div>
      <p class="small muted">Dépenses de fonctionnement, personnel réparti par service selon le coût des postes. ${H} = réalisé (grand livre), ${BASE()} = budget, ensuite projection. L'écart entre les barres et la ligne rouge, ce sont les recettes propres (cantine, Région, communes hors membre…) et les reports.
      ${big.length ? `<br>De ${a} à ${b} : dépenses ${delta(tot(b) - tot(a))}, dont ${big.map(([k, v]) => `${esc(M.CATS[k].lib.toLowerCase())} ${delta(v)}`).join(", ")}.` : ""}</p></div>`;
  }
  function hausseCard(H, B) {
    const a = R[H], b = R[B];
    const L = state.lignes;
    const bpSum = (f) => L.filter(f).reduce((s, l) => s + (+l.bp25 || 0), 0);
    const mtSum = (f) => L.filter(f).reduce((s, l) => s + (+((l.montants || {})[B] ?? l.montant) || 0), 0);
    const dLines = (f) => mtSum(f) - bpSum(f);
    const reg = (l) => l.id === "r7472";
    // Transport : Région + carburant / entretien du bus (service Transport) + personnel contractuel (64131, 6454)
    const trDep = (l) => l.sens === "dep" && l.cat === "TRA";
    const contract = (l) => l.sens === "dep" && ["64131", "6454"].includes(l.art);
    const dReg = -dLines(reg), dTrDep = dLines(trDep), dContr = dLines(contract);
    const items = [
      ["Transport", dReg + dTrDep + dContr, `Transport : perte de la participation de la Région ${delta(dReg)} · carburant et entretien du bus ${delta(dTrDep)} · personnel contractuel ${delta(dContr)}`],
      ["Fin du report 2024", a.report - b.report, `Fin du report : ${eur(a.report)} de résultat 2024 avaient réduit les cotisations ${H}`],
      ["Autres recettes", -dLines((l) => l.sens === "rec" && !l.nature && !reg(l)) - dLines((l) => l.sens === "rec" && l.nature === "ponctuel"), ""],
      ["Autre personnel", dLines((l) => l.sens === "dep" && l.chap === "012" && !contract(l)), ""],
      ["Autres dépenses", dLines((l) => l.sens === "dep" && l.chap !== "012" && !trDep(l)), ""],
      ["Fonds de roulement", b.fdr - a.fdr, `Fonds de roulement : ${eur(a.fdr)} en ${H} → ${eur(b.fdr)} en ${B}`],
    ];
    const reste = b.besoin - a.besoin - items.reduce((s, x) => s + x[1], 0);
    if (Math.abs(reste) > 0.5) items.push(["Autres", reste, ""]);
    // Histogramme : chaque facteur, en positif (hausse) ou en négatif (baisse)
    const W = 900, Hh = 280, pl = 10, pr = 10, pt = 24, pb = 44;
    const vmax = Math.max(...items.map((x) => Math.max(0, x[1])), 1), vmin = Math.min(...items.map((x) => Math.min(0, x[1])), 0);
    const span = (vmax - vmin) * 1.12, bw = (W - pl - pr) / items.length;
    const y = (v) => pt + (Hh - pt - pb) * ((vmax * 1.06 - v) / span);
    let g = `<line x1="${pl}" x2="${W - pr}" y1="${y(0)}" y2="${y(0)}" stroke="#999"/>`;
    items.forEach(([l, v], k) => {
      const x = pl + k * bw + bw * 0.2, w = bw * 0.6, top = Math.min(y(0), y(v)), h = Math.max(1.5, Math.abs(y(v) - y(0))), col = v >= 0 ? "#b4232f" : "#2a7a4f";
      g += `<rect x="${x}" y="${top}" width="${w}" height="${h}" rx="2" fill="${col}"><title>${esc(l)} : ${v >= 0 ? "+" : "−"}${eur(Math.abs(v))}</title></rect>`;
      g += `<text x="${x + w / 2}" y="${v >= 0 ? top - 6 : top + h + 14}" font-size="12" font-weight="600" text-anchor="middle" fill="${col}">${v >= 0 ? "+" : "−"}${nf0.format(Math.abs(Math.round(v)))} €</text>`;
      g += `<text x="${x + w / 2}" y="${Hh - pb + 22}" font-size="11.5" text-anchor="middle" fill="#444">${esc(l)}</text>`;
    });
    const notes = items.filter((x) => x[2]).map((x) => x[2]);
    return `<div class="card"><h3>D'où vient la hausse de ${H} à ${B} ? <span class="muted" style="font-weight:400">(${delta(b.besoin - a.besoin)}, ${dpctTxt(b.besoin, a.besoin)})</span></h3>
      <div class="chart"><svg viewBox="0 0 ${W} ${Hh}" role="img">${g}</svg></div>
      <p class="small muted">En rouge ce qui fait monter les cotisations, en vert ce qui les fait baisser : ${eur(a.besoin)} en ${H} (BP) → ${eur(b.besoin)} en ${B}.<br>${notes.join("<br>")}</p></div>`;
  }

  // Camembert du coût net par service (div = diviseur, ex. nombre d'enfants)
  // Camembert par service à partir d'une table { catégorie: montant }.
  // Les services négatifs (recettes > dépenses) sont listés en déduction ; total au centre = somme.
  // Légende des effectifs de l'année : enfants par commune membre et hors membre
  function enfantsLegende(d, y) {
    const mem = d.communes.filter((c) => c.enf > 0).map((c) => `${esc(c.nom)} ${nf0.format(c.enf)}`);
    const hors = (d.horsDetail || []).filter((c) => c.enf > 0).map((c) => `${esc(c.nom)} ${nf0.format(c.enf)}${c.facturee ? "" : " (non facturé)"}`);
    const histo = y === state.meta.histYear;
    return `<div class="small" style="margin-top:10px;border-top:1px dashed var(--line);padding-top:8px;line-height:1.6">
      <b>${nf0.format(d.enfTotal)} enfants en ${y}</b><span class="muted"> (rentrée ${y})</span><br>
      <span class="sw" style="background:#1f4e79;display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:4px"></span>${nf0.format(d.enf)} des communes membres : ${mem.join(", ") || "–"}<br>
      <span class="sw" style="background:#9aa5b4;display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:4px"></span>${nf0.format(d.enfHors)} hors membre${hors.length ? " : " + hors.join(", ") : ""}</div>`;
  }
  function pieMap(map, div, unite, exclude = ["FDR", "HORS"], note = "", extra = "") {
    const ent = Object.entries(map).filter(([k, v]) => Math.abs(v) > 0.5 && !exclude.includes(k)).sort((a, b) => b[1] - a[1]);
    const slices = ent.filter(([, v]) => v > 0).map(([k, v]) => ({ label: M.CATS[k].lib, value: v / div, color: M.CATS[k].color }));
    const neg = ent.filter(([, v]) => v < 0);
    const tot = ent.reduce((s, [, v]) => s + v / div, 0);
    const why = { RES: "recettes cantine > coût des repas", ADM: "remboursements de tiers > frais d'administration", TRA: "participation Région > frais de transport", HORS: "payé par les communes hors membre", FDR: "utilisation de l'excédent des années précédentes" };
    const negHtml = neg.length ? `<div class="pie-legend" style="margin-top:6px;border-top:1px dashed var(--line);padding-top:6px">${neg.map(([k, v]) => `<div><span class="sw" style="background:transparent;border:1px solid ${M.CATS[k].color}"></span>${M.CATS[k].lib} <span class="small muted">(${why[k] || "recettes > dépenses"})</span><b class="down">${eur(v / div)}</b><span></span></div>`).join("")}<div><span></span><b style="text-align:left">Total</b><b>${eur(tot)}</b><span></span></div></div>` : "";
    return `<div class="pie-main">${donut(slices, { size: 240, center: eur(tot), sub: unite })}<div>${legend(slices)}${negHtml}${extra}</div></div>${note ? `<p class="small muted">${note}</p>` : ""}`;
  }
  function pieServices(d, div, unite, extra = "") {
    return pieMap(d.analytiqueVentile, div, unite, ["FDR", "HORS"], "Coût net de chaque service (dépenses − recettes propres), personnel réparti selon le coût des postes (répartition réelle par poste pour 2025). Hors fonds de roulement et participations des communes hors membre.", extra);
  }



  /* =====================================================================
     COMMUNES & COTISATIONS
     ===================================================================== */
  function tabCommunes() {
    let h = `<h2>Communes & cotisations</h2>
    <p class="lead">Les cotisations couvrent le <b>besoin de financement</b> du syndicat (dépenses − recettes − résultat reporté + fonds de roulement visé). Elles sont réparties entre les communes membres selon une clé population / enfants scolarisés.</p>`;
    h += `<div class="note"><b>Effectifs = rentrée de septembre.</b> La rentrée ${BASE() - 1} (5/1/3/14/2/8) a servi aux cotisations ${BASE()} ; la rentrée ${BASE()} (onglet « Effectifs & places ») sert aux cotisations ${BASE() + 1} et au coût par enfant ${BASE()}. Populations : BANATIC (971 hab.).</div>`;
    h += `<div class="card"><h3>Clé de répartition</h3><div class="bar">
      <label class="inl">Part population ${numIn("cle.pop", state.cle.pop, "s", 1)} %</label>
      <label class="inl">Part enfants scolarisés ${numIn("cle.enf", state.cle.enf, "s", 1)} %</label>
      <span class="small muted">(les deux parts totalisent toujours 100 %)</span></div></div>`;
    h += `<div class="card"><h3>Communes</h3>${communesTable()}
      <div class="bar" style="margin:10px 0 0"><button class="btn" data-act="addCommune">+ Ajouter une commune membre</button>
      <button class="btn" data-act="addHors">+ Ajouter une commune hors membre</button></div></div>`;
    {
      const ALL = state.meta.histYear ? [state.meta.histYear, ...YEARS()] : YEARS();
      const ser = membres().map((c, k) => ({ name: c.nom, color: PALETTE[k % PALETTE.length], values: ALL.map((y) => (poids(y, c) || 0) * 100) }));
      h += `<div class="card"><h3>Poids de la cotisation dans le budget de chaque commune</h3>
        <div class="grid g2" style="align-items:start"><div>${lineChart(ALL, ser, 260, { axe: (v) => nfp.format(v) + " %", tip: (v) => nfp.format(v) + " %", min: 16, refs: [{ v: 8, color: "#c77700", label: "8 %" }, { v: 15, color: "#b4232f", label: "15 %" }] })}
          <p class="small muted">Cotisation au syndicat ÷ recettes réelles de fonctionnement de la commune (CFU 2025, budget supposé constant).</p></div>
        <div><table><thead><tr><th>Commune</th><th class="n">Budget de fonctionnement (€)</th><th>Source</th></tr></thead><tbody>
        ${state.communes.map((c, i) => c.statut !== "membre" ? "" : `<tr><td>${esc(c.nom)}</td><td class="n">${numIn(`communes.${i}.budgetCommune`, c.budgetCommune, /estim|2017/i.test(c.budgetSource || "") ? "est" : "", 0)}</td><td>${txtIn(`communes.${i}.budgetSource`, c.budgetSource)}</td></tr>`).join("")}
        </tbody></table></div></div></div>`;
    }
    h += detailCommune();
    return h;
  }

  // Modifier l'année de base ou « Évol./an » recalcule les années suivantes :
  // enfants(N) = enfants(base) + évol × (N − base). Chaque année reste modifiable ensuite.
  function effectifsTable() {
    const yrs = YEARS(), nxt = yrs.slice(1), H = state.meta.histYear;
    const est = (y) => (y <= BASE() ? "s" : "s est");
    const ncol = 3 + nxt.length + (H ? 1 : 0);
    const cH = (base, c) => (H ? `<td class="n">${numIn(`${base}.enfants.${H}`, c.enfants[H] ?? "", "s", 0)}</td>` : "");
    const cellEnf = (base, c, y) => aGrille(c.id) && y >= state.classes.rentree
      ? `<td class="n" title="Calculé depuis les effectifs par classe"><b>${nf0.format(+c.enfants[y] || 0)}</b> <span class="small muted">classes</span></td>`
      : `<td class="n">${numIn(`${base}.enfants.${y}`, c.enfants[y], est(y), 0)}</td>`;
    let h = `<p class="small muted" style="margin-top:-4px">Enfants de chaque commune à la <b>rentrée de septembre</b> de chaque année. Les cotisations d'une année se répartissent sur la rentrée précédente (rentrée ${H || BASE() - 1} → cotisations ${BASE()}, rentrée ${BASE()} → cotisations ${BASE() + 1}…) ; le coût par enfant d'une année utilise sa propre rentrée. Les communes dont la grille « Effectifs par classe » est remplie sont calculées ; pour les autres, saisissez ${BASE()} et une <b>évolution par an</b>.</p>
      <div class="scroll"><table><thead><tr><th>Commune</th>${H ? `<th class="n">Rentrée ${H}</th>` : ""}<th class="n">Rentrée ${BASE()}</th><th class="n" title="Enfants en plus ou en moins chaque année">Évol./an</th>${nxt.map((y) => `<th class="n">Rentrée ${y}</th>`).join("")}</tr></thead><tbody>`;
    state.communes.forEach((c, i) => {
      if (c.statut !== "membre") return;
      h += `<tr><td>${esc(c.nom)}</td>
        ${cH(`communes.${i}`, c)}${aGrille(c.id) ? cellEnf(`communes.${i}`, c, BASE()) : `<td class="n">${numIn(`communes.${i}.enfants.${BASE()}`, c.enfants[BASE()], "s", 0)}</td>`}<td class="n">${numIn(`communes.${i}.tendance`, c.tendance || 0, "s", 1)}</td>
        ${nxt.map((y) => cellEnf(`communes.${i}`, c, y)).join("")}</tr>`;
    });
    const mem = membres(), hl = state.horsMembres || [];
    const sumMem = (y) => mem.reduce((s, c) => s + (+c.enfants[y] || 0), 0);
    const sumHors = (y) => hl.reduce((s, c) => s + (+c.enfants[y] || 0), 0);
    const ligne = (cls, lib, f) => `<tr class="${cls}"><td>${lib}</td>${H ? `<td class="n">${nf0.format(f(H))}</td>` : ""}<td class="n">${nf0.format(f(BASE()))}</td><td></td>${nxt.map((y) => `<td class="n">${nf0.format(f(y))}</td>`).join("")}</tr>`;
    h += ligne("sub", "Total communes membres", sumMem);
    h += `<tr class="grp"><td colspan="${ncol}">Communes hors membre</td></tr>`;
    hl.forEach((c, i) => {
      h += `<tr><td>${esc(c.nom)}</td>
        ${cH(`horsMembres.${i}`, c)}${aGrille(c.id) ? cellEnf(`horsMembres.${i}`, c, BASE()) : `<td class="n">${numIn(`horsMembres.${i}.enfants.${BASE()}`, c.enfants[BASE()], "s", 0)}</td>`}<td class="n">${numIn(`horsMembres.${i}.tendance`, c.tendance || 0, "s", 1)}</td>
        ${nxt.map((y) => cellEnf(`horsMembres.${i}`, c, y)).join("")}</tr>`;
    });
    if (!hl.length) h += `<tr><td colspan="${ncol}" class="muted small">Aucune commune hors membre.</td></tr>`;
    h += ligne("sub", "Total hors membre", sumHors);
    const att = (y) => psAttendus().filter((x) => x.r <= y).reduce((t, x) => t + x.n, 0);
    if (att(yrs[yrs.length - 1])) h += ligne("calc", `${niveaux()[0]} attendus, commune non précisée (pas comptés dans les cotisations)`, att);
    h += ligne("tot", "Total élèves prévus", (y) => sumMem(y) + sumHors(y) + att(y));
    return h + `</tbody></table></div>`;
  }
  // Identité des communes : population, facturation hors membre (les effectifs sont dans « Effectifs & places »)
  function communesTable() {
    const yrs = YEARS(), hl = state.horsMembres || [], tarif = state.hyp.tarifHors || {};
    const suppr = (act, i) => `<td class="n"><button class="btn small danger" data-act="${act}" data-arg="${i}" title="Supprimer">✕</button></td>`;
    return `<p class="small muted" style="margin-top:-4px">Le nombre d'enfants de chaque commune se trouve dans l'onglet <a href="#" data-act="tab" data-arg="effectifs">Effectifs & places</a>.</p>
      <div class="grid g2" style="align-items:start"><div class="scroll"><table><thead><tr><th>Commune membre</th><th>INSEE</th><th class="n">Population</th><th></th></tr></thead><tbody>
      ${state.communes.map((c, i) => c.statut !== "membre" ? "" : `<tr><td>${txtIn(`communes.${i}.nom`, c.nom)}</td><td style="width:90px">${txtIn(`communes.${i}.insee`, c.insee)}</td><td class="n">${numIn(`communes.${i}.pop`, c.pop, "", 0)}</td>${suppr("delCommune", i)}</tr>`).join("")}
      <tr class="tot"><td>Total</td><td></td><td class="n">${nf0.format(membres().reduce((x, c) => x + +c.pop, 0))}</td><td></td></tr></tbody></table></div>
      <div><div class="scroll"><table><thead><tr><th>Commune hors membre</th><th>Facturation</th><th></th></tr></thead><tbody>
      ${hl.map((c, i) => `<tr><td>${txtIn(`horsMembres.${i}.nom`, c.nom)}</td><td><label class="inl">${chkIn(`horsMembres.${i}.facturee`, c.facturee)} facturée</label></td>${suppr("delHors", i)}</tr>`).join("") || `<tr><td colspan="3" class="muted small">Aucune commune hors membre.</td></tr>`}
      </tbody></table></div>
      <div class="scroll" style="margin-top:14px"><table><thead><tr><th>Participation hors membre</th>${yrs.map((y) => `<th class="n">${y}</th>`).join("")}</tr></thead><tbody>
      <tr><td>Par enfant facturé (€)</td>${yrs.map((y) => `<td class="n">${numIn(`hyp.tarifHors.${y}`, tarif[y] || 0, "s", 0)}</td>`).join("")}</tr>
      <tr class="sub"><td>Recette encaissée</td>${yrs.map((y) => `<td class="n">${eur(R[y].recHors)}</td>`).join("")}</tr></tbody></table></div>
      <p class="small muted">Les enfants hors membre comptent dans les dépenses mais pas dans la clé ; si « facturée », la commune paie la participation par enfant.</p></div></div>`;
  }
  function projeterEffectifs(obj, tendance) {
    const b = +obj[BASE()] || 0;
    YEARS().forEach((y) => { if (y > BASE()) obj[y] = Math.max(0, Math.round(b + (+tendance || 0) * (y - BASE()))); });
  }

  function coutParEnfant() {
    const H = state.meta.histYear, ALL = H ? [H, ...YEARS()] : YEARS();
    if (!ALL.includes(ui.ceYear)) ui.ceYear = BASE() + 1;
    const y = ui.ceYear, d = R[y], moy = d.coutNetEnfant;
    if (ui.ceTab !== "moy" && !d.communes.find((c) => c.id === ui.ceTab)) ui.ceTab = "moy";
    let h = `<div class="card" id="coutenfant"><h3>Coût par enfant</h3>
      <div class="bar"><div class="seg">${ALL.map((yy) => `<button data-act="ceYear" data-arg="${yy}" class="${yy === y ? "on" : ""}">${yy}${yy === H ? " (BP)" : ""}</button>`).join("")}</div></div>
      ${y === H ? `<p class="small muted" style="margin-top:-6px">${H} : budget primitif, enfants de la rentrée ${H}${d.communes.some((c) => c.estime) ? " ; répartition entre communes estimée" : ""}.</p>` : `<p class="small muted" style="margin-top:-6px">Enfants de la rentrée ${y} ; les cotisations ${y} sont réparties sur la rentrée ${d.anneeEnfCle}.</p>`}
      <div class="kpis">
      <div class="kpi"><div class="l">Coût brut par enfant</div><div class="v">${eur(d.coutBrutEnfant)}</div><div class="d">${eur(d.dep)} de dépenses ÷ ${nf0.format(d.enfTotal)} enfants</div></div>
      <div class="kpi"><div class="l">Coût net moyen par enfant</div><div class="v">${eur(moy)}</div><div class="d">après recettes propres (cantine, Région…), hors fonds de roulement</div></div>
      <div class="kpi"><div class="l">Cotisation moyenne par enfant membre</div><div class="v">${eur(d.besoin / (d.enf || 1))}</div><div class="d">${eur(d.besoin)} ÷ ${nf0.format(d.enf)} enfants des communes membres</div></div>
      <div class="kpi"><div class="l">Enfants hors membre</div><div class="v">${eur(d.horsResteMembres)}</div><div class="d">${nf0.format(d.enfHors)} enfants × ${eur(moy)}${d.recHors ? " − " + eur(d.recHors) + " facturés" : ""} : reste à la charge des membres</div></div></div>`;

    // Onglets : moyenne / chaque commune membre
    h += `<div class="bar"><div class="seg" style="flex-wrap:wrap">
      <button data-act="ceTab" data-arg="moy" class="${ui.ceTab === "moy" ? "on" : ""}">En moyenne</button>
      ${d.communes.map((c) => `<button data-act="ceTab" data-arg="${c.id}" class="${ui.ceTab === c.id ? "on" : ""}">${esc(c.nom)}</button>`).join("")}</div></div>`;

    if (ui.ceTab === "moy") {
      h += `<h3>Ce que coûte un enfant en ${y}, en moyenne</h3>${pieServices(d, d.enfTotal || 1, "par enfant", enfantsLegende(d, y))}`;
    } else {
      const c = d.communes.find((x) => x.id === ui.ceTab);
      const cc = state.communes.find((x) => x.id === c.id) || {};
      const pe = c.enf ? c.cotis / c.enf : null;
      const share = d.besoin ? c.cotis / d.besoin : 0;
      const map = Object.fromEntries(Object.entries(d.analytiqueVentile).map(([k, v]) => [k, v * share]));
      h += `<h3>${esc(c.nom)} en ${y} : ${pe == null ? "aucun enfant scolarisé" : eur(pe) + " de cotisation par enfant"}${c.estime ? ' <span class="small muted">(estimation)</span>' : ""}</h3>`;
      if (pe == null) h += `<p class="muted">Pas d'enfant scolarisé cette année : la commune ne paie que sa part population (${eur(c.partPop)}).</p>`;
      else h += `<div class="grid g2" style="align-items:start"><div>${pieMap(map, c.enf, "par enfant", [], "Ce que finance la cotisation de la commune, ramenée à chacun de ses enfants. Elle inclut sa part du fonds de roulement et déduit sa part des participations des communes hors membre.")}</div>
        <div><table><tbody>
          <tr><td>Enfants scolarisés</td><td class="n">${nf0.format(c.enf)}</td></tr>
          <tr><td>Cotisation ${y}</td><td class="n"><b>${eur(c.cotis)}</b></td></tr>
          <tr><td>Cotisation par enfant</td><td class="n"><b>${eur(pe)}</b></td></tr>
          <tr><td>Coût net moyen d'un enfant</td><td class="n">${eur(moy)}</td></tr>
          <tr class="sub"><td>Écart avec la moyenne</td><td class="n"><span class="${pe > moy ? "up" : "down"}">${pe >= moy ? "+" : ""}${pct(pe / moy - 1)}</span></td></tr>
          ${+cc.budgetCommune > 0 ? `<tr><td>Poids dans le budget de la commune</td><td class="n">${poidsTxt(c.cotis / cc.budgetCommune)}</td></tr>` : ""}
        </tbody></table>
        <h4 style="margin:14px 0 6px">Pourquoi ce montant par enfant ?</h4>
        <div class="pie-main" style="gap:14px">${donut([{ label: "Part population", value: c.partPop, color: "#8a9bb0" }, { label: "Part enfants", value: c.partEnf, color: "#1f4e79" }], { size: 130, center: pct(c.partPop / (c.cotis || 1)), sub: "population" })}
          <div class="small">La cotisation se compose de la <b>part population</b> (${eur(c.partPop)}, selon ses ${nf0.format(c.pop)} habitants) et de la <b>part enfants</b> (${eur(c.partEnf)}). Plus la part population est grande par rapport au nombre d'enfants, plus le coût par enfant est élevé.</div></div></div></div>`;
    }
    h += `</div>`;
    return h;
  }

  function detailCommune() {
    const y = ui.year, d = R[y];
    let h = `<div class="card" id="detail"><h3>Détail du calcul des cotisations</h3><div class="bar">${yearSeg(y)}</div>
      <div class="steps" style="max-width:980px">
      <div class="step"><div class="k">1</div><div class="f"><b>Besoin de financement du syndicat</b><br>
        Dépenses <code>${eur(d.dep)}</code> − recettes hors cotisations <code>${eur(d.recAutres)}</code> − résultat reporté <code>${eur(d.report)}</code> + fonds de roulement visé <code>${eur(d.fdr)}</code></div><div class="r">${eur(d.besoin)}</div></div>
      <div class="step"><div class="k">2</div><div class="f"><b>Part population (${nfp.format(state.cle.pop)} %)</b> : ${eur(d.besoin)} × ${nfp.format(state.cle.pop)} % = <code>${eur(d.besoin * state.cle.pop / 100)}</code>, réparti selon les habitants de chaque commune (${nf0.format(d.popTot)} au total).</div><div class="r"></div></div>
      <div class="step"><div class="k">3</div><div class="f"><b>Part enfants (${nfp.format(state.cle.enf)} %)</b> : ${eur(d.besoin)} × ${nfp.format(state.cle.enf)} % = <code>${eur(d.besoin * state.cle.enf / 100)}</code>, réparti selon les enfants de chaque commune membre à la rentrée ${d.anneeEnfCle} (${nf0.format(d.enfCle)} au total).</div><div class="r"></div></div>
      <div class="step total"><div class="k">=</div><div class="f"><b>Cotisation d'une commune</b> = part population + part enfants</div><div class="r">${eur(d.besoin)}</div></div></div>
      <h3 style="margin-top:20px">Calcul ${y} pour chaque commune</h3>${repartitionTable(y, true)}</div>`;
    return h;
  }
  function repartitionTable(y, compact) {
    const d = R[y], wP = state.cle.pop / 100, wE = state.cle.enf / 100;
    let h = `<div class="scroll"><table><thead><tr><th>Commune</th><th class="n">Population</th><th class="n">% pop.</th><th class="n">Part population</th><th class="n">Enfants (rentrée ${R[y].anneeEnfCle})</th><th class="n">% enfants</th><th class="n">Part enfants</th><th class="n">Cotisation</th>${y > BASE() ? `<th class="n">vs ${y - 1}</th>` : ""}<th class="n">€/hab.</th><th class="n" title="Cotisation ÷ enfants de la rentrée ${y}">€/enfant ${y}</th></tr></thead><tbody>`;
    d.communes.forEach((x) => {
      const p = y > BASE() ? cotisDe(y - 1, x.id) : null;
      h += `<tr class="${!compact && x.id === ui.commune ? "sub" : ""}"><td>${esc(x.nom)}</td><td class="n">${nf0.format(x.pop)}</td><td class="n">${pct(x.sp)}</td><td class="n">${eur(x.partPop)}</td><td class="n">${nf0.format(x.enfCle)}</td><td class="n">${pct(x.se)}</td><td class="n">${eur(x.partEnf)}</td><td class="n"><b>${eur(x.cotis)}</b></td>${p != null ? `<td class="n">${delta(x.cotis - p)}</td>` : ""}<td class="n">${eur2(x.cotis / (x.pop || 1))}</td><td class="n">${x.enf ? eur(x.cotis / x.enf) : "–"}</td></tr>`;
    });
    h += `<tr class="tot"><td>Total</td><td class="n">${nf0.format(d.popTot)}</td><td class="n">100 %</td><td class="n">${eur(d.besoin * wP)}</td><td class="n">${nf0.format(d.enfCle)}</td><td class="n">100 %</td><td class="n">${eur(d.besoin * wE)}</td><td class="n">${eur(d.besoin)}</td>${y > BASE() ? `<td class="n">${delta(d.besoin - R[y - 1].besoin)}</td>` : ""}<td class="n">${eur2(d.besoin / d.popTot)}</td><td class="n">${eur(d.besoin / (d.enf || 1))}</td></tr></tbody></table></div>`;
    return h;
  }

  /* =====================================================================
     ONGLET D'UNE ANNÉE
     ===================================================================== */
  function tabBudget() {
    if (!YEARS().includes(ui.budgetYear)) ui.budgetYear = BASE();
    return `<div class="bar noprint" style="margin-bottom:14px"><div class="seg">${YEARS().map((yy) => `<button data-act="budgetYear" data-arg="${yy}" class="${yy === ui.budgetYear ? "on" : ""}">${yy}</button>`).join("")}</div></div>` + tabAnnee(ui.budgetYear);
  }
  function tabAnnee(y) {
    const d = R[y], isBase = y === BASE(), p = isBase ? null : R[y - 1];
    let h = `<h2>Budget ${y}</h2>
    <p class="lead">${isBase ? "Proposition 2026, telle que dans le document de départ." : `Pré-rempli avec les montants de ${BASE()} (lignes ponctuelles à 0). Modifiez directement les montants de ${y} ; les cotisations se recalculent.`}</p>`;
    h += `<div class="kpis">
      <div class="kpi"><div class="l">Dépenses ${y}</div><div class="v">${eur(d.dep)}</div><div class="d">${p ? delta(d.dep - p.dep) + " vs " + (y - 1) : "proposition 2026"}</div></div>
      <div class="kpi"><div class="l">Recettes hors cotisations</div><div class="v">${eur(d.recAutres)}</div><div class="d">${p ? delta(d.recAutres - p.recAutres, true) + " vs " + (y - 1) : ""}</div></div>
      <div class="kpi"><div class="l">Cotisations des membres</div><div class="v">${eur(d.besoin)}</div><div class="d">${p ? delta(d.besoin - p.besoin) + " (" + dpctTxt(d.besoin, p.besoin) + ") vs " + (y - 1) : "document : 107 250 €"}</div></div>
      <div class="kpi"><div class="l">Enfants accueillis</div><div class="v">${nf0.format(d.enfTotal)}</div><div class="d">${nf0.format(d.enf)} des communes membres · ${nf0.format(d.enfHors)} hors membre</div></div></div>`;
    if (!isBase) {
      h += `<div class="bar noprint"><button class="btn" data-act="copyPrev" data-arg="${y}">Recopier les montants de ${y - 1}</button>
        <span class="muted small">ou</span> <label class="inl">appliquer ${numIn("__hausse", ui.hausse, "s", 1)} %</label> <button class="btn" data-act="hausse" data-arg="${y}">aux dépenses de ${y} (sur la base de ${y - 1})</button></div>`;
    }
    h += lignesAnnee(y, "dep", "Dépenses de fonctionnement") + lignesAnnee(y, "rec", "Recettes de fonctionnement");

    h += `<div class="grid g2"><div class="card"><h3>Équilibre ${y}</h3><table><tbody>
      <tr><td>Dépenses de fonctionnement</td><td class="n">${eur2(d.dep)}</td></tr>
      <tr><td>− Recettes hors cotisations des membres</td><td class="n">${eur2(d.recAutres)}</td></tr>
      <tr><td>− Résultat reporté (002)${isBase ? "" : ` <span class="small muted">= fonds de roulement visé fin ${y - 1}</span>`}</td><td class="n">${eur2(d.report)}</td></tr>
      <tr><td>+ Fonds de roulement visé en fin d'année</td><td class="n">${numIn(`hyp.fdr.${y}`, state.hyp.fdr[y], "", 2)}</td></tr>
      <tr class="tot"><td>= Cotisations des communes membres (74748)</td><td class="n">${eur2(d.besoin)}</td></tr></tbody></table>
      <p class="small muted">${isBase ? "Le budget 2026 crée un fonds de roulement de 8 054,87 €." : `Garder le même fonds de roulement que l'année précédente ne coûte rien de plus ; l'augmenter fait monter les cotisations d'autant.`}</p></div>
      <div class="card"><h3>Coût net par service ${y}</h3>${hbars(d.analytique)}</div></div>`;
    h += `<div class="card"><h3>Cotisations ${y} par commune</h3>${repartitionTable(y, true)}<p class="small muted"><a href="#" data-act="goDetail" data-arg="${y}">Voir le détail du calcul →</a></p></div>`;
    return h;
  }

  function lignesAnnee(y, sens, titre) {
    const isBase = y === BASE(), d = R[y], dp = isBase ? null : R[y - 1];
    const cols = isBase ? `<th class="n">BP 2025</th><th class="n">Réalisé 2025</th>` : `<th class="n">${y - 1}</th>`;
    let h = `<div class="card"><h3>${titre} ${y}</h3><div class="scroll"><table><thead><tr><th>Article</th><th>Libellé</th><th>Service</th>${cols}<th class="n">${y}</th><th class="n">Écart</th><th>Commentaire</th><th></th></tr></thead><tbody>`;
    let lastChap = null, tot = 0, totPrev = 0, totBp = 0, totReal = 0;
    const ncol = isBase ? 9 : 8;
    state.lignes.forEach((l, i) => {
      if (l.sens !== sens || l.nature === "cotisations") return;
      if (l.chap !== lastChap) { h += `<tr class="grp"><td colspan="${ncol}">${l.chap} – ${M.CHAP_LIB[l.chap] || ""}</td></tr>`; lastChap = l.chap; }
      if (l.nature === "report") {
        tot += d.report; totPrev += dp ? dp.report : 0; totBp += +l.bp25 || 0; totReal += +l.real25 || 0;
        h += `<tr class="calc"><td>${esc(l.art)}</td><td>${esc(l.lib)}</td><td>—</td>${isBase ? `<td class="n">${eur2(l.bp25)}</td><td class="n">${eur2(l.real25)}</td>` : `<td class="n">${eur2(dp.report)}</td>`}<td class="n">${eur2(d.report)}</td><td class="n">${dp ? delta(d.report - dp.report, true) : ""}</td><td class="small">${isBase ? "" : "calculé : fonds de roulement de l'année précédente"}</td><td></td></tr>`;
        return;
      }
      const v = l.montants ? l.montants[y] : l.montant, pv = dp && l.montants ? l.montants[y - 1] : null;
      tot += +v || 0; totPrev += +pv || 0; totBp += +l.bp25 || 0; totReal += +l.real25 || 0;
      h += `<tr><td style="width:80px">${txtIn(`lignes.${i}.art`, l.art)}</td><td style="min-width:230px">${txtIn(`lignes.${i}.lib`, l.lib)}</td><td>${selIn(`lignes.${i}.cat`, l.cat, catOpts())}</td>
        ${isBase ? `<td class="n">${eur2(l.bp25)}</td><td class="n">${eur2(l.real25)}</td>` : `<td class="n">${eur2(pv)}</td>`}
        <td class="n">${numIn(`lignes.${i}.montants.${y}`, v)}</td><td class="n">${dp ? delta((+v || 0) - (+pv || 0), sens === "rec") : ""}</td>
        <td style="min-width:200px">${txtIn(`lignes.${i}.com`, l.com)}</td><td><button class="btn small danger" data-act="delLigne" data-arg="${i}" title="Supprimer cette ligne (toutes les années)">✕</button></td></tr>`;
    });
    const extra = d.lignes.filter((l) => l.src !== "ligne" && l.sens === sens);
    if (extra.length) {
      h += `<tr class="grp"><td colspan="${ncol}">Calculé automatiquement</td></tr>`;
      extra.forEach((l) => {
        const pv = dp ? (dp.lignes.find((x) => x.src === l.src && x.lib === l.lib) || {}).v || 0 : null;
        tot += l.v; totPrev += pv || 0;
        h += `<tr class="calc"><td>${esc(l.art)}</td><td>${esc(l.lib)}</td><td>${M.CATS[l.cat].lib}</td>${isBase ? `<td></td><td></td>` : `<td class="n">${eur2(pv)}</td>`}<td class="n">${eur2(l.v)}</td><td class="n">${dp ? delta(l.v - pv, sens === "rec") : ""}</td><td class="small">onglet Communes</td><td></td></tr>`;
      });
    }
    if (sens === "rec") {
      const c = state.lignes.find((l) => l.nature === "cotisations");
      h += `<tr class="sub"><td>${c ? esc(c.art) : "74748"}</td><td>Cotisations des communes membres (calculées)</td><td>—</td>${isBase ? `<td class="n">${eur2(c && c.bp25)}</td><td class="n">${eur2(c && c.real25)}</td>` : `<td class="n">${eur2(dp.besoin)}</td>`}<td class="n">${eur2(d.besoin)}</td><td class="n">${dp ? delta(d.besoin - dp.besoin) : ""}</td><td></td><td></td></tr>`;
      tot += d.besoin; totPrev += dp ? dp.besoin : 0; totBp += c ? +c.bp25 || 0 : 0; totReal += c ? +c.real25 || 0 : 0;
    }
    h += `<tr class="tot"><td colspan="3">Total ${sens === "dep" ? "dépenses" : "recettes"}</td>${isBase ? `<td class="n">${eur2(totBp)}</td><td class="n">${eur2(totReal)}</td>` : `<td class="n">${eur2(totPrev)}</td>`}<td class="n">${eur2(tot)}</td><td class="n">${dp ? delta(tot - totPrev, sens === "rec") : ""}</td><td colspan="2"></td></tr>`;
    h += `</tbody></table></div><div class="bar noprint" style="margin:10px 0 0"><button class="btn" data-act="addLigne" data-arg="${sens}">+ Ajouter une ligne</button><span class="small muted">Une nouvelle ligne apparaît dans toutes les années (montant 0 à compléter).</span></div></div>`;
    return h;
  }

  /* ---------------- Postes du personnel ---------------- */
  function classesCard() {
    const cl = state.classes, nv = niveaux(), r0 = cl.rentree;
    const rentrees = YEARS().filter((r) => r >= r0);
    const cs = toutesCommunes(), mem = new Set(membres().map((c) => c.id));
    const nivOpts = Object.fromEntries(NIVEAUX.map((n) => [n, n]));
    const pathOf = (c, n) => `classes.effectifs.${c.id}.${n}`;
    let h = `<div class="card" id="classes"><h3>Effectifs par classe</h3>
      <p class="small muted" style="margin-top:-4px">Saisissez les enfants de chaque commune par niveau à la rentrée ${r0}. Chaque année, les enfants montent d'un niveau ; ceux du dernier niveau quittent le syndicat et les nouveaux arrivent dans le premier niveau. Dès qu'une commune a sa grille remplie, ses effectifs ${r0} et suivants sont calculés : ils mettent à jour le coût par enfant de l'année et la synthèse, et servent à répartir les cotisations de l'année suivante (rentrée ${r0} → cotisations ${r0 + 1}).</p>
      <div class="bar"><label class="inl">Premier niveau ${selIn("classes.premier", cl.premier, nivOpts)}</label>
        <label class="inl">Dernier niveau accueilli ${selIn("classes.dernier", cl.dernier, nivOpts)}</label></div>
      <div class="scroll"><table><thead><tr><th>Commune · rentrée ${r0}</th>${nv.map((n) => `<th class="n">${n}</th>`).join("")}<th class="n">Total</th><th class="n">Saisi à la main</th></tr></thead><tbody>`;
    let grp = false;
    cs.forEach((c) => {
      if (!mem.has(c.id) && !grp) { grp = true; h += `<tr class="grp"><td colspan="${nv.length + 3}">Communes hors membre</td></tr>`; }
      const tot = nv.reduce((x, n) => x + (+grille(c.id)[n] || 0), 0);
      const manuel = aGrille(c.id) ? null : +c.enfants[r0] || 0;
      h += `<tr><td>${esc(c.nom)}</td>${nv.map((n) => `<td class="n">${numIn(pathOf(c, n), grille(c.id)[n] || "", "s", 0)}</td>`).join("")}<td class="n"><b>${tot || "–"}</b></td><td class="n">${manuel == null ? `<span class="small muted">calculé</span>` : `${manuel}${tot && tot !== manuel ? ` <span class="up small">≠</span>` : ""}`}</td></tr>`;
    });
    const totNiv = (r, n, f = () => true) => cs.filter(f).reduce((x, c) => x + (aGrille(c.id) ? projClasse(c.id, r).par[n] : 0), 0);
    h += `<tr class="tot"><td>Total</td>${nv.map((n) => `<td class="n">${totNiv(r0, n)}</td>`).join("")}<td class="n">${nv.reduce((x, n) => x + totNiv(r0, n), 0)}</td><td></td></tr></tbody></table></div>`;

    // Projection
    const sel = ui.clTab === "all" || cs.some((c) => c.id === ui.clTab) ? ui.clTab : "all";
    const f = sel === "all" ? () => true : (c) => c.id === sel;
    const remplies = cs.filter((c) => aGrille(c.id));
    h += `<h4 style="margin:18px 0 6px">Projection par niveau</h4>`;
    if (!remplies.length) return h + `<p class="muted small">Remplissez la grille pour voir la projection.</p></div>`;
    h += `<div class="bar"><div class="seg" style="flex-wrap:wrap"><button data-act="clTab" data-arg="all" class="${sel === "all" ? "on" : ""}">Toutes</button>${remplies.map((c) => `<button data-act="clTab" data-arg="${c.id}" class="${sel === c.id ? "on" : ""}">${esc(c.nom)}</button>`).join("")}</div></div>
      <div class="scroll"><table><thead><tr><th>Rentrée</th>${nv.map((n) => `<th class="n">${n}</th>`).join("")}<th class="n">Total</th><th class="n">dont membres</th><th class="n">dont non membres</th><th class="n">${nv[nv.length - 1]} qui sortent</th><th class="n">Sert aux cotisations</th></tr></thead><tbody>`;
    // Vue « Toutes » : les PS attendus sans commune précisée montent aussi de niveau
    const attendus = sel === "all" ? psAttendus() : [];
    const attNiv = (r, n) => (attendus.find((x) => x.r === r - nv.indexOf(n)) || {}).n || 0;
    const niv = (r, n) => totNiv(r, n, f) + attNiv(r, n);
    rentrees.forEach((r) => {
      const last = nv[nv.length - 1];
      const sortants = niv(r, last);
      const tot = nv.reduce((x, n) => x + niv(r, n), 0);
      const totM = nv.reduce((x, n) => x + totNiv(r, n, (c) => f(c) && mem.has(c.id)) + attNiv(r, n), 0);
      h += `<tr><td>${r}–${r + 1}</td>${nv.map((n) => { const v = niv(r, n); return `<td class="n${n === last && v ? " up" : n === nv[0] && r > r0 && v ? " down" : ""}">${v || '<span class="muted">·</span>'}</td>`; }).join("")}
        <td class="n"><b>${tot}</b></td><td class="n">${totM}</td><td class="n">${tot - totM}</td>
        <td class="n">${sortants ? `<b class="up">${sortants}</b>` : '<span class="muted">0</span>'}</td><td class="n small">${r + 1}</td></tr>`;
    });
    h += `</tbody></table></div><p class="small muted">Lecture : un enfant de ${nv[0]} à la rentrée ${r0} sera en ${nv[Math.min(rentrees.length - 1, nv.length - 1)]} à la rentrée ${r0 + Math.min(rentrees.length - 1, nv.length - 1)}. Seules les communes dont la grille est remplie sont comptées.${attendus.some((x) => x.n) ? ` Les ${nv[0]} attendus sans commune précisée sont inclus ici, mais pas dans les cotisations.` : ""}</p></div>`;
    return h;
  }

  /* =====================================================================
     EFFECTIFS & PLACES HORS SECTEUR
     ===================================================================== */
  function tabEffectifs() {
    const ac = state.accueil, ps = placesHorsSecteur(), nv = niveaux(), premier = nv[0], dernier = nv[nv.length - 1];
    const s = (n, mot) => `${nf0.format(n)} ${mot}${n > 1 ? "s" : ""}`;
    const pts = (n, cls) => `<i class="pt ${cls}"></i>`.repeat(Math.max(0, Math.round(n)));
    const cle = (cls, txt) => `<span><i class="pt ${cls}"></i>${txt}</span>`;
    let h = `<h2>Effectifs & places hors secteur</h2>
      <p class="lead">À chaque rentrée, les ${dernier} sortent et les ${premier} entrent. Ce qui reste sous le plafond de ${nf0.format(ac.plafond)} élèves, ce sont les places ouvertes aux dérogations hors secteur.</p>
      <div class="legend places-legend">${cle("sort", `sortent (${dernier})`)}${cle("entre", `entrent (${premier})`)}${cle("reste", "restent, communes membres")}${cle("hors", "restent, hors secteur")}${cle("libre", "place ouverte")}</div>
      <div class="places">`;
    ps.forEach((p) => {
      const parCommune = p.sortants.map((x) => `${esc(x.nom)} ${nf0.format(x.n)}`).join(", ");
      const note = p.exces ? `${s(p.exces, "élève")} au-dessus du plafond`
        : p.inconnues.length ? `au plus : les ${premier} de ${p.inconnues.join(" et ")} ne sont pas encore connus`
        : p.estime ? `d'après une estimation des ${premier}, à confirmer` : `d'après les ${premier} saisis par commune`;
      h += `<section class="card place"><h3>Rentrée ${p.r}</h3>
        <div class="place-n${p.places ? "" : " zero"}"><b>${nf0.format(p.places)}</b><span>${p.places > 1 ? "places ouvertes" : "place ouverte"} hors secteur<small>${note}</small></span></div>
        <div class="flux"><div class="f-sort"><b>− ${nf0.format(p.sortent)}</b> sortent<div class="pts">${pts(p.sortent, "sort")}</div><small>${parCommune || "aucun départ"}</small></div>
          <div class="f-entre"><b>+ ${p.inconnu && !p.entrentHors ? "?" : nf0.format(p.entrentMem + p.entrentHors)}</b> entrent<div class="pts">${pts(p.entrentMem + p.entrentHors, "entre")}</div><small>${p.inconnu ? "à compléter ci-dessous" : `${nf0.format(p.entrentMem)} du secteur${p.entrentHors ? `, ${nf0.format(p.entrentHors)} hors secteur` : ""}`}</small></div></div>
        <div class="pts salle" role="img" aria-label="${nf0.format(p.total)} élèves prévus, ${nf0.format(p.places)} places ouvertes">${pts(p.restentMem, "reste")}${pts(p.restentHors, "hors")}${pts(p.entrentMem + p.entrentHors, "entre")}${pts(p.places, "libre")}</div>
        <p class="small muted">${s(p.total, "élève")} ${p.total > 1 ? "prévus" : "prévu"} sur ${nf0.format(ac.plafond)}, dont ${nf0.format(p.restentHors + p.entrentHors)} hors secteur.</p></section>`;
    });
    h += `</div><div class="note"><b>Les places ne s'additionnent pas d'une année à l'autre.</b> Un enfant accepté à une rentrée reste ensuite : il prend aussi une place les années suivantes.</div>`;
    h += `<div class="card"><h3>Évolution des effectifs</h3>${effectifsTable()}</div>`;
    h += arrivantsCard(ps, premier);
    h += classesCard();
    return h;
  }

  // Nouveaux élèves : estimation globale du secteur, puis saisie par commune
  function arrivantsCard(ps, premier) {
    const ac = state.accueil, mem = new Set(membres().map((c) => c.id)), cs = toutesCommunes().filter((c) => aGrille(c.id));
    const ligne = (c) => `<tr><td>${esc(c.nom)}</td>${ps.map((p) => `<td class="n">${numIn(`classes.entrees.${c.id}.${p.r}`, ((state.classes.entrees || {})[c.id] || {})[p.r] || "", "s", 0)}</td>`).join("")}</tr>`;
    const grp = (t) => `<tr class="grp"><td colspan="${ps.length + 1}">${t}</td></tr>`;
    return `<div class="card" id="arrivants"><h3>Nouveaux élèves en ${premier} et plafond</h3>
      <div class="bar"><label class="inl">Plafond d'élèves, toutes communes ${numIn("accueil.plafond", ac.plafond, "s", 0)}</label></div>
      <div class="scroll"><table style="max-width:720px"><thead><tr><th>Nouveaux élèves en ${premier}</th>${ps.map((p) => `<th class="n">Rentrée ${p.r}</th>`).join("")}</tr></thead><tbody>
      <tr><td><b>Total attendu, communes membres</b> (estimation)</td>${ps.map((p) => `<td class="n"><input class="num s est" inputmode="decimal" data-p="accueil.attendus.${p.r}" data-t="n" data-vide="null" aria-label="${premier} attendus à la rentrée ${p.r}" value="${fmtIn((ac.attendus || {})[p.r], 0)}"></td>`).join("")}</tr>
      ${grp("Dont déjà connus, par commune membre")}${cs.filter((c) => mem.has(c.id)).map(ligne).join("")}
      <tr class="sub"><td>Total saisi par commune</td>${ps.map((p) => `<td class="n">${nf0.format(p.saisis)}</td>`).join("")}</tr>
      ${grp("Hors membre")}${cs.filter((c) => !mem.has(c.id)).map(ligne).join("")}</tbody></table></div>
      <p class="small muted">Pour les communes membres, le calcul des places retient le plus grand des deux totaux. Seuls les enfants saisis dans une commune comptent dans les cotisations. Ce tableau compte les places ; il ne dit pas comment les attribuer.</p></div>`;
  }

  function tabPersonnel() {
    const H = state.meta.histYear, yrs = YEARS(), ALL = H ? [H, ...yrs] : yrs;
    const ls = state.lignes.filter((l) => l.sens === "dep" && l.chap === "012");
    const val = (l, y) => (y === H ? +l.bp25 || 0 : +((l.montants || {})[y]) || 0);
    let h = `<h2>Personnel</h2><p class="lead">Charges de personnel (chapitre 012) et répartition du temps de travail entre les services. Modifiez les montants de ${yrs.join(", ")} ici : le budget de chaque année, les cotisations et la synthèse se mettent à jour.</p>`;
    h += `<div class="kpis">${ALL.map((y, i) => { const t = ls.reduce((x, l) => x + val(l, y), 0), p = i ? ls.reduce((x, l) => x + val(l, ALL[i - 1]), 0) : 0; return `<div class="kpi"><div class="l">Personnel ${y}${y === H ? " (BP)" : ""}</div><div class="v">${eur(t)}</div><div class="d">${i ? `${delta(t - p)} vs ${ALL[i - 1]}` : "budget primitif"}</div></div>`; }).join("")}</div>`;
    h += `<div class="card"><h3>Dépenses de personnel</h3><div class="scroll"><table><thead><tr><th>Article</th><th>Libellé</th>${ALL.map((y) => `<th class="n">${y}${y === H ? " (BP)" : ""}</th>`).join("")}</tr></thead><tbody>
      ${ls.map((l) => { const i = state.lignes.indexOf(l); return `<tr><td>${esc(l.art)}</td><td>${esc(l.lib)}${l.com ? ` <span class="small muted">${esc(l.com)}</span>` : ""}</td>${ALL.map((y) => `<td class="n">${y === H ? `<span class="muted">${eur(val(l, y))}</span>` : numIn(`lignes.${i}.montants.${y}`, val(l, y))}</td>`).join("")}</tr>`; }).join("")}
      <tr class="tot"><td colspan="2">Total chapitre 012</td>${ALL.map((y) => `<td class="n">${eur(ls.reduce((x, l) => x + val(l, y), 0))}</td>`).join("")}</tr>
      </tbody></table></div></div>`;
    h += postesCard();
    h += reel2025Card();
    return h;
  }

  function postesCard() {
    const ps = state.postes || [];
    const w = M.poidsPostes(ps), totW = w.reduce((x, v) => x + v, 0) || 1, parCout = ps.some((p) => +p.cout > 0);
    const perso = R[BASE() + 1].analytique.PER;
    const catPoste = Object.fromEntries(Object.entries(catOpts()).filter(([k]) => !["PER", "FIN"].includes(k)));
    return `<div class="card" id="postes"><h3>Postes du syndicat (organisation actuelle)</h3><p class="small muted" style="margin-top:-4px">Les charges de personnel (${eur(perso)} en ${BASE() + 1}) sont réparties entre services au prorata ${parCout ? "du coût annuel de chaque poste" : "des heures hebdomadaires"}. Coûts annuels d'après la répartition par poste 2026 du secrétariat (janvier à août, × 12/8), net + primes + charges patronales, indemnités journalières déduites.</p>
      <table style="max-width:900px"><thead><tr><th>Poste</th><th>Service</th><th class="n">Heures / sem.</th><th class="n">Coût annuel (€)</th><th class="n">Part</th><th class="n">Coût réparti ${BASE() + 1}</th><th></th></tr></thead><tbody>
      ${ps.map((p, i) => `<tr><td>${txtIn(`postes.${i}.lib`, p.lib)}</td><td>${selIn(`postes.${i}.cat`, p.cat, catPoste)}</td><td class="n">${numIn(`postes.${i}.heures`, p.heures ?? "", "s", 2)}</td><td class="n">${numIn(`postes.${i}.cout`, p.cout ?? "", "", 0)}</td><td class="n">${pct(w[i] / totW)}</td><td class="n">${eur(perso * w[i] / totW)}</td><td><button class="btn small danger" data-act="delPoste" data-arg="${i}">✕</button></td></tr>`).join("")}
      <tr class="tot"><td colspan="3">Total</td><td class="n">${parCout ? eur(totW) : ""}</td><td class="n">100 %</td><td class="n">${eur(perso)}</td><td></td></tr></tbody></table>
      <div class="bar" style="margin-top:10px"><button class="btn" data-act="addPoste">+ Ajouter un poste</button></div></div>`;
  }

  function reel2025Card() {
    const H = state.meta.histYear, ps = state.postes2025 || [];
    if (!H || !ps.length) return "";
    const L = state.lignes.filter((l) => l.sens === "dep");
    const perso = L.filter((l) => l.cat === "PER").reduce((x, l) => x + (+l.real25 || 0), 0);
    const totW = ps.reduce((x, p) => x + (+p.cout || 0), 0) || 1;
    const cats = ["SCO", "RES", "TRA", "BAT", "ADM", "ELU", "FIN"];
    const enf = +state.eleves2025 || R[H].enfTotal || 1;
    const rows = cats.map((k) => {
      const pk = ps.filter((p) => p.cat === k).reduce((x, p) => x + (+p.cout || 0), 0) / totW * perso;
      const autres = L.filter((l) => l.cat === k).reduce((x, l) => x + (+l.real25 || 0), 0);
      return { k, pk, autres, tot: pk + autres };
    }).filter((r) => r.tot > 0.5);
    const T = rows.reduce((x, r) => x + r.tot, 0);
    return `<div class="card" id="reel2025"><h3>Dépenses réelles ${H} par service</h3>
      <p class="small muted" style="margin-top:-4px">Dépenses de fonctionnement réellement payées en ${H} (grand livre). Le personnel (${eur(perso)}) est réparti selon la répartition par poste ${H} ci-dessous ; les autres charges selon la catégorie de chaque ligne.</p>
      <div class="grid g2" style="align-items:start"><div><table><thead><tr><th>Service</th><th class="n">Personnel</th><th class="n">Autres charges</th><th class="n">Total</th><th class="n">Par enfant (${enf})</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td><span class="dot" style="background:${M.CATS[r.k].color}"></span> ${esc(M.CATS[r.k].lib)}</td><td class="n">${eur(r.pk)}</td><td class="n">${eur(r.autres)}</td><td class="n"><b>${eur(r.tot)}</b></td><td class="n">${eur(r.tot / enf)}</td></tr>`).join("")}
      <tr class="tot"><td>Total</td><td class="n">${eur(perso)}</td><td class="n">${eur(T - perso)}</td><td class="n">${eur(T)}</td><td class="n">${eur(T / enf)}</td></tr></tbody></table>
      <p class="small muted">Avant recettes : la cantine a rapporté 20 666 € (repas vendus 4,30 €) et la Région a financé le transport.</p></div>
      <div><table><thead><tr><th>Poste en ${H}</th><th>Service</th><th class="n">Coût</th></tr></thead><tbody>
      ${ps.map((p) => `<tr><td>${esc(p.lib)}</td><td class="small">${esc(M.CATS[p.cat].lib)}</td><td class="n">${eur(+p.cout || 0)}</td></tr>`).join("")}
      <tr class="tot"><td colspan="2">Total des postes</td><td class="n">${eur(totW)}</td></tr></tbody></table>
      <p class="small muted">Les coûts par poste ne comptent pas les cotisations salariales, d'où un total inférieur au chapitre 012 : ils servent de clé de répartition.</p></div></div></div>`;
  }


  /* ---------------- Navigation & rendu ---------------- */
  const TABS = () => [
    ["synthese", "Synthèse", tabSynthese],
    ["communes", "Communes & cotisations", tabCommunes],
    ["effectifs", "Effectifs & places", tabEffectifs],
    ["personnel", "Personnel", tabPersonnel],
    ["budget", "Budget", tabBudget],
  ];
  function renderNav() {
    document.getElementById("tabs").innerHTML = TABS().map(([k, l]) => `<button data-act="tab" data-arg="${k}" class="${ui.tab === k ? "active" : ""}">${l}</button>`).join("");
  }
  function render() {
    renderNav();
    const t = TABS().find((x) => x[0] === ui.tab) || TABS()[0];
    document.getElementById("main").innerHTML = t[2]();
  }
  let pending = false;
  function scheduleRender() {
    if (pending) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      const ae = document.activeElement, p = ae && ae.dataset && ae.dataset.p;
      const sx = window.scrollX, sy = window.scrollY;
      render();
      window.scrollTo(sx, sy);
      if (p) { const el = document.querySelector(`[data-p="${CSS.escape(p)}"]`); if (el) { el.focus(); if (el.select) try { el.select(); } catch (e) {} } }
    }, 0);
  }

  /* ---------------- Export ---------------- */
  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function exportCsv() {
    const yrs = YEARS(), c = (v) => (typeof v === "number" ? v.toFixed(2).replace(".", ",") : `"${String(v ?? "").replace(/"/g, '""')}"`);
    const L = [], line = (a) => L.push(a.map(c).join(";"));
    line(["Simulateur SISBMT"]); L.push("");
    line(["Cotisations par commune", ...yrs]);
    membres().forEach((x) => line([x.nom, ...yrs.map((y) => cotisDe(y, x.id))]));
    line(["Total", ...yrs.map((y) => R[y].besoin)]); L.push("");
    line(["Équilibre", ...yrs]);
    [["Dépenses", "dep"], ["Recettes hors cotisations", "recAutres"], ["Résultat reporté", "report"], ["Fonds de roulement visé", "fdr"], ["Cotisations", "besoin"], ["Enfants communes membres", "enf"], ["Enfants hors membre", "enfHors"], ["Coût net moyen par enfant", "coutNetEnfant"]].forEach(([l, k]) => line([l, ...yrs.map((y) => R[y][k])]));
    L.push("");
    const pl = placesHorsSecteur();
    line(["Places hors secteur", ...pl.map((p) => p.r)]);
    [["Élèves qui sortent", "sortent"], ["Entrants des communes membres", "entrentMem"], ["Entrants hors secteur", "entrentHors"], ["Élèves prévus", "total"], ["Places ouvertes hors secteur", "places"]].forEach(([l, k]) => line([l, ...pl.map((p) => (k === "entrentMem" && p.inconnu ? "à compléter" : p[k]))]));
    L.push("");
    line(["Sens", "Article", "Libellé", "Service", ...yrs]);
    const keys = [];
    yrs.forEach((y) => R[y].lignes.forEach((l) => { const k = l.sens + "|" + (l.id || l.lib); if (!keys.find((x) => x.k === k)) keys.push({ k, l }); }));
    keys.forEach(({ k, l }) => line([l.sens === "dep" ? "Dépense" : "Recette", l.art, l.lib, (M.CATS[l.cat] || {}).lib || "", ...yrs.map((y) => { const x = R[y].lignes.find((z) => z.sens + "|" + (z.id || z.lib) === k); return x ? x.v : 0; })]));
    download("sisbmt-simulation.csv", "﻿" + L.join("\r\n"), "text/csv;charset=utf-8");
  }

  /* ---------------- Actions ---------------- */
  const uid = (p) => p + Math.random().toString(36).slice(2, 8);
  const scrollTo = (id) => { const d = document.getElementById(id); if (d) d.scrollIntoView({ behavior: "smooth" }); };
  const ACTIONS = {
    tab: (a) => { ui.tab = a; render(); window.scrollTo(0, 0); },
    budgetYear: (a) => { ui.budgetYear = +a; render(); },
    year: (a) => { ui.year = +a; render(); },
    matrice: (a) => { ui.matrice = a; render(); },
    ceYear: (a) => { ui.ceYear = +a; render(); },
    ceTab: (a) => { ui.ceTab = a; render(); },
    goCommune: (a) => { ui.ceTab = a; ui.tab = "synthese"; render(); scrollTo("coutenfant"); },
    clTab: (a) => { ui.clTab = a; render(); },
    goDetail: (a) => { ui.year = +a; ui.tab = "communes"; render(); scrollTo("detail"); },
    addCommune: () => { state.communes.push({ id: uid("c"), nom: "Nouvelle commune membre", insee: "", pop: 100, enfants: Object.fromEntries(YEARS().map((y) => [y, 0])), tendance: 0, budgetCommune: 100000, budgetSource: "Estimation : 1 000 €/hab.", statut: "membre" }); commit(); },
    delCommune: (a) => {
      if (membres().length <= 1) return alert("Il faut au moins une commune membre.");
      if (confirm(`Supprimer « ${state.communes[+a].nom} » ?`)) { state.communes.splice(+a, 1); commit(); }
    },
    addHors: () => {
      if (!Array.isArray(state.horsMembres)) state.horsMembres = [];
      state.horsMembres.push({ id: uid("h"), nom: "Nouvelle commune hors membre", enfants: Object.fromEntries(YEARS().map((y) => [y, 1])), tendance: 0, facturee: true });
      commit();
    },
    delHors: (a) => { if (confirm(`Supprimer « ${state.horsMembres[+a].nom} » ?`)) { state.horsMembres.splice(+a, 1); commit(); } },
    addLigne: (a) => {
      const after = state.lignes.map((l) => l.sens).lastIndexOf(a);
      state.lignes.splice(after + 1, 0, { id: uid("l"), sens: a, chap: a === "dep" ? "011" : "70", art: "", lib: "Nouvelle ligne", bp25: 0, real25: 0, montant: 0, montants: Object.fromEntries(YEARS().map((y) => [y, 0])), cat: "ADM", com: "" });
      commit();
    },
    delLigne: (a) => { if (confirm(`Supprimer la ligne « ${state.lignes[+a].lib} » dans toutes les années ?`)) { state.lignes.splice(+a, 1); commit(); } },
    copyPrev: (a) => {
      const y = +a;
      if (!confirm(`Remplacer tous les montants de ${y} par ceux de ${y - 1} ?`)) return;
      state.lignes.forEach((l) => { if (l.montants) l.montants[y] = l.montants[y - 1]; });
      commit();
    },
    hausse: (a) => {
      const y = +a, t = ui.hausse;
      if (!confirm(`Dépenses de ${y} = dépenses de ${y - 1} + ${nfp.format(t)} % ?`)) return;
      state.lignes.forEach((l) => { if (l.sens === "dep" && l.montants && !l.nature) l.montants[y] = Math.round((+l.montants[y - 1] || 0) * (1 + t / 100) * 100) / 100; });
      commit();
    },
    addPoste: () => { if (!Array.isArray(state.postes)) state.postes = []; state.postes.push({ id: uid("p"), lib: "Nouveau poste", cat: "SCO", heures: 0 }); commit(); },
    delPoste: (a) => { state.postes.splice(+a, 1); commit(); },
    exportJson: () => download("sisbmt-sauvegarde.json", JSON.stringify(state, null, 2), "application/json"),
    importJson: () => document.getElementById("fileIn").click(),
    exportCsv,
    print: () => window.print(),
    reset: () => { if (confirm("Revenir aux données d'origine du budget 2026 ? Toutes vos modifications seront perdues (pensez à « Sauvegarder » avant).")) { state = clone(window.DEFAULT_STATE); commit(); } },
  };
  function toast(msg) {
    const t = document.createElement("div");
    t.textContent = msg;
    Object.assign(t.style, { position: "fixed", bottom: "20px", left: "50%", transform: "translateX(-50%)", background: "#1d2433", color: "#fff", padding: "10px 16px", borderRadius: "8px", fontSize: ".9rem", zIndex: 99 });
    document.body.appendChild(t); setTimeout(() => t.remove(), 3000);
  }

  /* ---------------- Événements ---------------- */
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    e.preventDefault();
    const f = ACTIONS[el.dataset.act];
    if (f) f(el.dataset.arg);
  });
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.id === "fileIn") {
      const f = el.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const s = migrer(JSON.parse(rd.result));
          if (!s.lignes || !s.communes || s.version !== window.DEFAULT_STATE.version) throw new Error("format");
          state = s; commit(); toast("Sauvegarde ouverte.");
        } catch (err) { alert("Fichier non reconnu : il doit s'agir d'une sauvegarde de cette version du simulateur."); }
      };
      rd.readAsText(f); el.value = "";
      return;
    }
    const p = el.dataset.p;
    if (!p) return;
    const t = el.dataset.t;
    const v = el.dataset.vide === "null" && !el.value.trim() ? null : t === "n" ? parseNum(el.value) : t === "b" ? el.checked : el.value;
    if (p === "__hausse") { ui.hausse = v; return; }
    setPath(p, v);
    // Projection automatique des effectifs
    let m;
    if ((m = p.match(/^(communes|horsMembres)\.(\d+)\.(tendance|enfants\.(\d+))$/)) && (m[3] === "tendance" || +m[4] === BASE())) {
      const c = state[m[1]][+m[2]];
      projeterEffectifs(c.enfants, c.tendance || 0);
    }
    if (p === "cle.pop") state.cle.enf = Math.round((100 - v) * 100) / 100;
    if (p === "cle.enf") state.cle.pop = Math.round((100 - v) * 100) / 100;
    commit();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches("input.num, input.txt")) e.target.blur();
  });

  render();
  if (migre) toast("Nouvelle version du simulateur : données de départ rechargées.");
})();
