/* Render style: "real" (default, physically based) or "cel" (cartoon).
   Toggle with ?style=cel / ?style=real, the V key, or the title STYLE button.
   Preference is stored in localStorage (tt-kart-style). */
(function (G) {
  function readQuery() {
    try { return new URLSearchParams(location.search); } catch (e) { return null; }
  }
  function readStyle() {
    const q = readQuery();
    if (q) {
      const s = (q.get("style") || "").toLowerCase();
      if (s === "cel" || s === "toon" || s === "cartoon") return "cel";
      if (s === "real" || s === "pbr" || s === "realistic") return "real";
    }
    try {
      const s = localStorage.getItem("tt-kart-style");
      if (s === "cel" || s === "real") return s;
    } catch (e) {}
    return "real";
  }

  G.style = readStyle();
  G.timeOfDay = G.timeOfDay || "day";
  G.isCel = function () { return G.style === "cel"; };
  G.isReal = function () { return G.style !== "cel"; };

  G.persistStyle = function (s) {
    G.style = (s === "cel") ? "cel" : "real";
    try { localStorage.setItem("tt-kart-style", G.style); } catch (e) {}
    return G.style;
  };

  /* Reload so materials, ink, lights, and post all rebuild cleanly. */
  G.setStyle = function (s) {
    const next = G.persistStyle(s);
    try { location.reload(); } catch (e) {}
    return next;
  };
  G.toggleStyle = function () {
    return G.setStyle(G.isCel() ? "real" : "cel");
  };

  G.applyAutoQuality = function () {
    const q = readQuery();
    if (q) {
      const want = (q.get("quality") || "").toLowerCase();
      if (want === "high" || want === "low") {
        G.quality = want;
        return G.quality;
      }
    }
    /* Phones and coarse pointers start on the low tier; Q still toggles. */
    if (G.showTouch) G.quality = "low";
    else G.quality = G.quality || "high";
    return G.quality;
  };
})(window.TK = window.TK || {});
