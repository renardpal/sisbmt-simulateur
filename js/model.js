/* =====================================================================
   Moteur de calcul – aucune dépendance au DOM.
   compute(state) → { 2026: {…}, 2027: {…}, … }
   Chaque année utilise ses propres montants (modifiables dans l'onglet
   de l'année) ; seules les cotisations et le résultat reporté sont calculés.
   ===================================================================== */
(function (root) {
  const CATS = {
    SCO: { lib: "Scolaire & pédagogie", color: "#2f6fab" },
    RES: { lib: "Restauration scolaire", color: "#d08a2c" },
    TRA: { lib: "Transport", color: "#3c9a74" },
    GAR: { lib: "Garderie / périscolaire", color: "#2f9bb3" },
    BAT: { lib: "Bâtiments & entretien", color: "#8a6bb8" },
    ADM: { lib: "Administration générale", color: "#6b7a8f" },
    PER: { lib: "Personnel (non ventilé)", color: "#c4566b" },
    ELU: { lib: "Élus", color: "#a3a03a" },
    FIN: { lib: "Opérations financières", color: "#999999" },
    FDR: { lib: "Fonds de roulement", color: "#cfcfcf" },
    HORS: { lib: "Participations des communes hors membre", color: "#b9b9b9" },
  };
  const CHAP_LIB = {
    "002": "Résultat reporté", "023": "Virement à l'investissement", "011": "Charges à caractère général",
    "012": "Charges de personnel", "65": "Autres charges de gestion", "67": "Charges spécifiques",
    "70": "Produits des services", "74": "Dotations et participations", "75": "Autres produits", "77": "Produits spécifiques", "013": "Atténuations de charges",
  };

  const n = (v) => (typeof v === "number" && isFinite(v) ? v : parseFloat(v) || 0);
  const enfantsDe = (c, y) => n(c.enfants && c.enfants[y] != null ? c.enfants[y] : c.enfants && c.enfants[2026]);
  // Année des effectifs qui servent à la clé : rentrée N−1 pour les cotisations N (si connue)
  const anneeCle = (state, c, y) => (state.meta.cleDecalee && c.enfants && c.enfants[y - 1] != null ? y - 1 : y);
  const montantDe = (l, y) => n(l.montants && l.montants[y] != null ? l.montants[y] : l.montant);

  // Répartition du personnel entre services : au prorata des heures des postes
  // Poids d'un poste : son coût annuel s'il est renseigné pour les postes, sinon ses heures
  function poidsPostes(ps) {
    const parCout = ps.some((p) => n(p.cout) > 0);
    return ps.map((p) => (parCout ? n(p.cout) : n(p.heures)));
  }
  function ventiler(state, analytique, postes) {
    const out = { ...analytique };
    const key = {};
    const ps = Array.isArray(postes) ? postes : state.postes;
    if (Array.isArray(ps) && ps.length) { const w = poidsPostes(ps); ps.forEach((p, i) => (key[p.cat] = (key[p.cat] || 0) + w[i])); }
    else Object.assign(key, (state.hyp && state.hyp.cleCalculPersonnel) || {});
    const keyTot = Object.values(key).reduce((s, v) => s + n(v), 0);
    if (keyTot > 0) {
      const per = out.PER;
      out.PER = 0;
      for (const k in key) out[k] = (out[k] || 0) + per * n(key[k]) / keyTot;
    }
    return out;
  }

  /* ---------- Une année ---------- */
  function computeYear(state, y) {
    const base = state.meta.baseYear;
    const membres = state.communes.filter((c) => c.statut === "membre");
    const horsListe = Array.isArray(state.horsMembres) ? state.horsMembres : [];
    const enf = membres.reduce((s, c) => s + enfantsDe(c, y), 0);
    const enfHors = horsListe.reduce((s, h) => s + enfantsDe(h, y), 0);
    const enfTotal = enf + enfHors;

    const lignes = [];
    for (const l of state.lignes) {
      if (l.nature === "report" || l.nature === "cotisations") continue;
      lignes.push({ src: "ligne", id: l.id, sens: l.sens, chap: l.chap, art: l.art, lib: l.lib, cat: l.cat, v: montantDe(l, y) });
    }

    // Participation des communes hors membre
    const tarif = n((state.hyp.tarifHors || {})[y]);
    const horsDetail = horsListe.map((h) => {
      const e = enfantsDe(h, y);
      return { id: h.id, nom: h.nom, enf: e, facturee: !!h.facturee, participation: h.facturee ? e * tarif : 0 };
    });
    for (const h of horsDetail)
      if (h.participation > 0.005) lignes.push({ src: "hors", sens: "rec", chap: "74", art: "74748", lib: `Participation ${h.nom} (${h.enf} enfant${h.enf > 1 ? "s" : ""} × ${tarif} €)`, cat: "HORS", v: h.participation });

    const dep = lignes.filter((l) => l.sens === "dep").reduce((s, l) => s + l.v, 0);
    const recAutres = lignes.filter((l) => l.sens === "rec").reduce((s, l) => s + l.v, 0);
    const report = y === base ? montantDe(state.lignes.find((l) => l.nature === "report") || {}, y) : n(state.hyp.fdr[y - 1]);
    const fdr = n(state.hyp.fdr[y]);
    const variationFdr = fdr - report;
    const besoin = dep - recAutres - report + fdr;

    // Répartition entre communes membres (effectifs de la rentrée précédente)
    const popTot = membres.reduce((s, c) => s + n(c.pop), 0) || 1;
    const wP = n(state.cle.pop) / 100, wE = n(state.cle.enf) / 100;
    const enfCle = membres.reduce((s, c) => s + enfantsDe(c, anneeCle(state, c, y)), 0);
    const anneeEnfCle = membres.length ? anneeCle(state, membres[0], y) : y;
    const communes = membres.map((c) => {
      const e = enfantsDe(c, y), ek = enfantsDe(c, anneeCle(state, c, y));
      const sp = n(c.pop) / popTot, se = ek / (enfCle || 1);
      const partPop = besoin * wP * sp, partEnf = besoin * wE * se;
      return { id: c.id, nom: c.nom, pop: n(c.pop), enf: e, enfCle: ek, sp, se, share: wP * sp + wE * se, partPop, partEnf, cotis: partPop + partEnf };
    });

    // Coût net par service
    const analytique = {};
    Object.keys(CATS).forEach((k) => (analytique[k] = 0));
    for (const l of lignes) analytique[l.cat] = (analytique[l.cat] || 0) + (l.sens === "dep" ? l.v : -l.v);
    analytique.FDR = variationFdr;
    const analytiqueVentile = ventiler(state, analytique);

    // Coûts moyens par enfant accueilli (membres + hors membre)
    const recHors = horsDetail.reduce((s, h) => s + h.participation, 0);
    const coutNet = dep - (recAutres - recHors);
    const coutBrutEnfant = dep / (enfTotal || 1);
    const coutNetEnfant = coutNet / (enfTotal || 1);
    const horsCharge = coutNetEnfant * enfHors;
    const horsResteMembres = horsCharge - recHors;

    const chapitres = { dep: {}, rec: {} };
    for (const l of lignes) chapitres[l.sens][l.chap] = (chapitres[l.sens][l.chap] || 0) + l.v;

    return {
      y, lignes, dep, recAutres, report, fdr, variationFdr, besoin, recTotal: recAutres + report + besoin,
      enf, enfCle, anneeEnfCle, enfHors, enfTotal, popTot, communes, horsDetail, tarifHors: tarif, recHors, coutNet, coutBrutEnfant, coutNetEnfant, horsCharge, horsResteMembres,
      analytique, analytiqueVentile, chapitres,
    };
  }

  /* ---------- Année passée (BP 2025, lecture seule) ----------
     Cotisations totales et équilibre tirés du document (colonne « Prévu BP »).
     Répartition par commune : montant saisi (cotis2025) sinon estimation avec
     la clé actuelle et les effectifs 2026 (effectifs 2025 inconnus). */
  function computeHisto(state) {
    const y = state.meta.histYear, base = state.meta.baseYear;
    if (!y) return null;
    const bp = (l) => n(l.bp25);
    const dep = state.lignes.filter((l) => l.sens === "dep").reduce((s, l) => s + bp(l), 0);
    const recAutres = state.lignes.filter((l) => l.sens === "rec" && l.nature !== "report" && l.nature !== "cotisations").reduce((s, l) => s + bp(l), 0);
    const report = bp(state.lignes.find((l) => l.nature === "report") || {});
    const besoin = bp(state.lignes.find((l) => l.nature === "cotisations") || {});
    const fdr = besoin - dep + recAutres + report; // excédent prévu au BP
    const membres = state.communes.filter((c) => c.statut === "membre");
    const popTot = membres.reduce((s, c) => s + n(c.pop), 0) || 1;
    // Effectifs de la rentrée de l'année (à défaut, ceux de l'année de base)
    const eff = (c) => enfantsDe(c, c.enfants && c.enfants[y] != null ? y : base);
    const enf = membres.reduce((s, c) => s + eff(c), 0);
    const enfHors = (Array.isArray(state.horsMembres) ? state.horsMembres : []).reduce((s, h) => s + eff(h), 0);
    const enfTotal = enf + enfHors;
    const wP = n(state.cle.pop) / 100, wE = n(state.cle.enf) / 100;
    const communes = membres.map((c) => {
      const e = eff(c), sp = n(c.pop) / popTot, se = e / (enf || 1);
      const shareCle = wP * sp + wE * se;
      const saisi = c.cotis2025 != null && c.cotis2025 !== "";
      const cotis = saisi ? n(c.cotis2025) : besoin * shareCle;
      const k = shareCle ? cotis / (besoin * shareCle) : 0; // répartit un montant saisi entre part pop. / enfants
      return { id: c.id, nom: c.nom, pop: n(c.pop), enf: e, enfCle: e, sp, se, share: besoin ? cotis / besoin : 0, partPop: besoin * wP * sp * k, partEnf: besoin * wE * se * k, cotis, estime: !saisi };
    });
    // Coût net par service (BP 2025)
    const analytique = {};
    Object.keys(CATS).forEach((k) => (analytique[k] = 0));
    for (const l of state.lignes) {
      if (l.nature === "report" || l.nature === "cotisations") continue;
      analytique[l.cat] = (analytique[l.cat] || 0) + (l.sens === "dep" ? bp(l) : -bp(l));
    }
    analytique.FDR = fdr - report;
    const analytiqueVentile = ventiler(state, analytique, state.postes2025);
    const coutNet = dep - recAutres;
    const chap = (sens, f) => state.lignes.filter((l) => l.sens === sens && f(l)).reduce((s, l) => s + bp(l), 0);
    return {
      y, histo: true, dep, recAutres, report, fdr, variationFdr: fdr - report, besoin, popTot, enf, enfCle: enf, anneeEnfCle: y, enfHors, enfTotal, communes, chap,
      horsDetail: [], recHors: 0, coutNet, coutBrutEnfant: dep / (enfTotal || 1), coutNetEnfant: coutNet / (enfTotal || 1),
      horsCharge: (coutNet / (enfTotal || 1)) * enfHors, horsResteMembres: (coutNet / (enfTotal || 1)) * enfHors, analytique, analytiqueVentile,
    };
  }

  function compute(state) {
    const out = {};
    const h = computeHisto(state);
    if (h) out[h.y] = h;
    for (const y of state.meta.years) out[y] = computeYear(state, y);
    return out;
  }

  const api = { compute, computeYear, computeHisto, poidsPostes, CATS, CHAP_LIB };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Model = api;
})(typeof window !== "undefined" ? window : globalThis);
