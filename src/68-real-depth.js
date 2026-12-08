/* TKS3: distant depth layers for the realistic renderer: two rings of
   low hill / treeline silhouettes past the map edge so the horizon is not a
   flat lawn meeting the sky. One mesh per ring, unlit + fog-tinted (cheap
   on mobile). Original procedural geometry. */
(function (G) {
  function THREE() { return window.THREE; }
  const PAL = {
    suburb: [0x6f8578, 0x93a6b4],
    coast: [0x7c8f76, 0x9fb2c0],
    town: [0x6c7f74, 0x90a2b2],
  };
  function ring(T, cx, cz, R, hMin, hMax, col, seed, segs) {
    const r = G.seeded ? G.seeded(seed) : Math.random;
    const pos = [], idx = [];
    const n = segs;
    /* smooth random skyline: sum of a few sines + jitter */
    const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const h = hMin + (hMax - hMin) * (0.5 + 0.25 * Math.sin(a * 3 + ph[0]) + 0.17 * Math.sin(a * 7 + ph[1]) + 0.08 * Math.sin(a * 17 + ph[2]));
      const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
      pos.push(x, -20, z, x, h, z);
      if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const m = new T.MeshBasicMaterial({ color: col, side: T.DoubleSide, fog: true });
    m.userData.keepBasic = true;
    const mesh = new T.Mesh(g, m);
    mesh.userData.noOutline = true;
    mesh.userData.realOnly = true;
    mesh.frustumCulled = false;
    return mesh;
  }
  G.addRealDepthLayers = function (root, Tck) {
    if (!root || !Tck || !(G.isReal && G.isReal())) return;
    const pal = PAL[Tck.theme];
    if (!pal) return;
    const T = THREE();
    const S = Tck.size || 2400, c = S / 2;
    const R1 = S * 0.62 + 260, R2 = S * 0.62 + 820;
    root.add(ring(T, c, c, R2, 150, 360, pal[1], 77, 96));
    root.add(ring(T, c, c, R1, 40, 120, pal[0], 41, 128));
  };
})(window.TK = window.TK || {});
