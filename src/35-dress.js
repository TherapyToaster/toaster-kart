/* TKS overhaul: shared 3D helpers for kit tracks, plus a scenery density
   pass for every track (instanced bushes, rocks, flowers, tree lines,
   lamps, ambient motes). One InstancedMesh per kind keeps draw calls low. */
(function (G) {
  function THREE() { return window.THREE; }
  const K = G.kit = G.kit || {};

  K.std = function (color, o) {
    return new (THREE().MeshStandardMaterial)(Object.assign({ color: color, roughness: 0.7, metalness: 0.05 }, o || {}));
  };
  K.glow = function (color, intensity, o) {
    return new (THREE().MeshStandardMaterial)(Object.assign({
      color: color, emissive: color, emissiveIntensity: intensity == null ? 1.6 : intensity, roughness: 0.4, metalness: 0,
    }, o || {}));
  };
  K.box = function (w, h, d, mat, x, y, z, ry) {
    const m = new (THREE().Mesh)(new (THREE().BoxGeometry)(w, h, d), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (ry) m.rotation.y = ry;
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };
  K.cyl = function (rt, rb, h, seg, mat, x, y, z) {
    const m = new (THREE().Mesh)(new (THREE().CylinderGeometry)(rt, rb, h, seg || 12), mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };
  K.canvasTex = function (c) {
    const tx = new (THREE().CanvasTexture)(c);
    tx.colorSpace = THREE().SRGBColorSpace;
    tx.anisotropy = 8;
    return tx;
  };
  /* Neon / painted sign texture with the poster font. */
  K.signTex = function (lines, o) {
    o = o || {};
    const w = o.w || 1024, h = o.h || 256;
    const { c, ctx } = G.makeCanvas(w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = o.bg || "#120814";
    ctx.fillRect(0, 0, w, h);
    if (o.border !== false) {
      ctx.strokeStyle = o.border || o.color || "#ffd400";
      ctx.lineWidth = Math.max(6, h * 0.05);
      ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - ctx.lineWidth * 2, h - ctx.lineWidth * 2);
    }
    const n = lines.length;
    const size = o.size || Math.min(h / (n + 0.4) * 0.82, w / Math.max.apply(null, lines.map(function (l) { return l.length; })) * 1.45);
    lines.forEach(function (ln, i) {
      const y = h / 2 + (i - (n - 1) / 2) * size * 1.05 - size * 0.5;
      if (o.neon) {
        ctx.save();
        ctx.shadowColor = o.color || "#ffd400";
        ctx.shadowBlur = size * 0.35;
        G.drawPosterText(ctx, ln, w / 2, y, { size: size, fill: o.color || "#ffd400", stroke: "#000", lw: 0, fringe: 0, banner: o.banner });
        ctx.restore();
        G.drawPosterText(ctx, ln, w / 2, y, { size: size, fill: o.core || "#fff8d0", stroke: "#000", lw: 0, fringe: 0, banner: o.banner });
      } else {
        G.drawPosterText(ctx, ln, w / 2, y, { size: size, fill: o.color || "#ffd400", stroke: o.stroke || "#0a0a0a", banner: o.banner, fringe: o.fringe });
      }
    });
    return K.canvasTex(c);
  };
  /* Image texture from one of Coty's packed data URIs (async load). */
  const _artCache = {};
  K.artTex = function (key) {
    if (_artCache[key]) return _artCache[key];
    const src = G.TKS_ART && G.TKS_ART[key];
    const tx = new (THREE().Texture)();
    tx.colorSpace = THREE().SRGBColorSpace;
    tx.anisotropy = 8;
    if (src) {
      const im = new Image();
      im.onload = function () { tx.image = im; tx.needsUpdate = true; };
      im.src = src;
    }
    _artCache[key] = tx;
    return tx;
  };
  /* A framed picture / poster on two posts or a wall. */
  K.artPanel = function (key, w, h, o) {
    o = o || {};
    const g = new (THREE().Group)();
    const tex = K.artTex(key);
    const mat = new (THREE().MeshStandardMaterial)({
      map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: o.glow == null ? 0.55 : o.glow, roughness: 0.5,
    });
    const face = new (THREE().Mesh)(new (THREE().PlaneGeometry)(w, h), mat);
    face.position.z = (o.depth || 0.5) / 2 + 0.02;
    g.add(face);
    const frame = K.box(w + 0.8, h + 0.8, o.depth || 0.5, o.frameMat || K.std(o.frame || 0x15151a, { roughness: 0.4, metalness: 0.5 }));
    g.add(frame);
    const back = new (THREE().Mesh)(new (THREE().PlaneGeometry)(w + 0.8, h + 0.8), o.frameMat || K.std(o.frame || 0x15151a));
    back.rotation.y = Math.PI; back.position.z = -(o.depth || 0.5) / 2 - 0.02;
    g.add(back);
    return g;
  };
  K.signBoard = function (lines, w, h, o) {
    o = o || {};
    const tex = K.signTex(lines, Object.assign({ w: 1024, h: Math.round(1024 * h / w) }, o));
    const mat = new (THREE().MeshStandardMaterial)({
      map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: o.glow == null ? 0.8 : o.glow, roughness: 0.45,
    });
    const g = new (THREE().Group)();
    const face = new (THREE().Mesh)(new (THREE().PlaneGeometry)(w, h), mat);
    face.position.z = 0.26;
    g.add(face);
    g.add(K.box(w + 0.5, h + 0.5, 0.5, K.std(0x111114, { roughness: 0.5, metalness: 0.4 })));
    g.userData.signMat = mat;
    return g;
  };
  /* Flat drivable ribbon along a polyline (for kit shortcuts in 3D). */
  K.ribbon = function (pts, width, mat, y) {
    const T = THREE();
    const pos = [], uv = [], idx = [];
    let along = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b.x - a.x, dy = b.y - a.y;
      const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      const nx = -dy, ny = dx, p = pts[i];
      if (i) along += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
      pos.push(p.x + nx * width / 2, y, p.y + ny * width / 2, p.x - nx * width / 2, y, p.y - ny * width / 2);
      uv.push(0, along, 1, along);
      if (i < pts.length - 1) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(g, mat);
    m.receiveShadow = true;
    m.userData.trackRibbon = true;
    return m;
  };
  /* Instanced helper: list of {x,y,z,s,ry,sx,sy,sz,col} */
  K.instanced = function (geo, mat, list, o) {
    const T = THREE();
    o = o || {};
    if (!list.length) return null;
    const im = new T.InstancedMesh(geo, mat, list.length);
    const d = new T.Object3D();
    const col = new T.Color();
    list.forEach(function (it, i) {
      d.position.set(it.x, it.z || 0, it.y);
      d.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      d.scale.set((it.sx || 1) * (it.s || 1), (it.sy || 1) * (it.s || 1), (it.sz || 1) * (it.s || 1));
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
      if (it.col != null) { col.set(it.col); im.setColorAt(i, col); }
    });
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = o.shadow !== false;
    im.receiveShadow = true;
    im.userData.noOutline = true;
    return im;
  };

  /* ---------- scenery density pass (all tracks) ---------- */
  const PAL = {
    suburb: { bush: [0x3f6b2e, 0x4c7a34, 0x587f3a, 0x35602a], flower: [0xffd400, 0xff7aa8, 0xffffff, 0xff5a3a], rock: 0x8a857a, tree: [0x3a6a2a, 0x48782f, 0x2f5a24], trunk: 0x5a4030, near: 26, far: 260, nBush: 300, nRock: 70, nFlower: 260, nTree: 220 },
    coast: { bush: [0x6b8a4a, 0x7f9a58, 0x8aa060], flower: [0xfff1a0, 0xffffff], rock: 0xb8a888, tree: [0x56743a, 0x617f40], trunk: 0x6a5038, near: 24, far: 220, nBush: 220, nRock: 40, nFlower: 120, nTree: 90 },
    graveyard: { bush: [0x3a3048, 0x463a58, 0x2e2a3a], flower: [0xffb84a, 0xb8a0ff], rock: 0x5a5466, tree: [0x2a2434, 0x342c40], trunk: 0x2a2028, near: 26, far: 240, nBush: 220, nRock: 120, nFlower: 140, nTree: 120, candles: true },
    town: { bush: [0x3f7030, 0x4e8038, 0x5c8a3e], flower: [0xffd400, 0xff5aa0, 0x00e0ff, 0xffffff], rock: 0x9a948a, tree: [0x3d6e2c, 0x4a7a32], trunk: 0x5a4030, near: 30, far: 260, nBush: 180, nRock: 30, nFlower: 220, nTree: 140 },
    arcade: { bush: [0x2a1a3a], flower: [0xff2bd6, 0x00f0ff, 0xffd400], rock: 0x2a2a36, tree: [0x1a1a24], trunk: 0x1a1a1a, near: 30, far: 200, nBush: 0, nRock: 0, nFlower: 160, nTree: 0, motes: true },
  };
  G.dressDensity = function (root, mats, T) {
    if (!root || !T) return;
    const real = G.isReal && G.isReal();
    const P = PAL[T.theme] || PAL.suburb;
    const lowQ = G.quality === "low";
    const scale = lowQ ? 0.5 : 1;
    const rnd = G.seeded(9100 + (T.total | 0));
    const grp = new (THREE().Group)();
    grp.name = "tks-density";
    const _add = grp.add.bind(grp);
    grp.add = function (o) { if (o) _add(o); return grp; };
    const roadHalf = (T.roadW || 90) / 2;
    function clear(x, y, pad) {
      if (x < 30 || y < 30 || x > T.size - 30 || y > T.size - 30) return false;
      if (T.typeAt) {
        const t = T.typeAt(x, y);
        if (t !== 0) return false;
      }
      if (T.isWater && T.isWater(x, y)) return false;
      const sNear = T.nearestS(x, y);
      const p = T.pointAt(sNear);
      if (Math.hypot(p.x - x, p.y - y) < roadHalf + pad) return false;
      if (T.distToRoad && T.distToRoad(x, y) < pad) return false;
      if (T.keepClear) {
        for (let i = 0; i < T.keepClear.length; i++) {
          const kc = T.keepClear[i];
          if (Math.hypot(kc.x - x, kc.y - y) < kc.r) return false;
        }
      }
      return true;
    }
    function scatter(n, near, far) {
      const out = [];
      let guard = 0;
      while (out.length < n && guard < n * 12) {
        guard++;
        const s = rnd() * T.total;
        const p = T.pointAt(s);
        const side = rnd() < 0.5 ? 1 : -1;
        const d = roadHalf + near + Math.pow(rnd(), 1.6) * (far - near);
        const x = p.x - p.dy * side * d + (rnd() - 0.5) * 20;
        const y = p.y + p.dx * side * d + (rnd() - 0.5) * 20;
        if (!clear(x, y, near)) continue;
        out.push({ x: x, y: y, h: T.heightAt ? T.heightAt(x, y) : 0 });
      }
      return out;
    }
    const T3 = THREE();
    const std = function (c, o) { return real ? K.std(c, Object.assign({ roughness: 0.85 }, o || {})) : new T3.MeshToonMaterial(Object.assign({ color: c, gradientMap: G._toonGrad || null }, o || {})); };
    /* bushes: squashed icosahedron clusters, per-instance colour */
    if (P.nBush) {
      const pts = scatter(Math.round(P.nBush * scale), P.near * 0.6, P.far * 0.7);
      const geo = new T3.IcosahedronGeometry(3.2, 1);
      const mat = std(0xffffff);
      grp.add(K.instanced(geo, mat, pts.map(function (q) {
        const s = 0.7 + rnd() * 1.3;
        return { x: q.x, y: q.y, z: q.h + 1.4 * s, s: s, sy: 0.72, ry: rnd() * 6.28, col: P.bush[(rnd() * P.bush.length) | 0] };
      })));
    }
    if (P.nRock) {
      const pts = scatter(Math.round(P.nRock * scale), P.near * 0.5, P.far);
      const geo = new T3.DodecahedronGeometry(2.2, 0);
      grp.add(K.instanced(geo, std(P.rock, { flatShading: true }), pts.map(function (q) {
        const s = 0.5 + rnd() * 1.4;
        return { x: q.x, y: q.y, z: q.h + 0.6 * s, s: s, sy: 0.6, ry: rnd() * 6.28, rx: rnd() * 0.4 };
      })));
    }
    if (P.nFlower) {
      const pts = scatter(Math.round(P.nFlower * scale), P.near * 0.35, P.far * 0.35);
      const geo = new T3.IcosahedronGeometry(0.7, 0);
      const mat = P.motes ? K.glow(0xffffff, 1.2) : std(0xffffff, { emissive: 0x111111 });
      grp.add(K.instanced(geo, mat, pts.map(function (q) {
        return { x: q.x, y: q.y, z: q.h + (P.motes ? 0.3 : 0.6), s: 0.6 + rnd() * 0.8, col: P.flower[(rnd() * P.flower.length) | 0] };
      }), { shadow: false }));
    }
    if (P.nTree) {
      const pts = scatter(Math.round(P.nTree * scale), P.far * 0.45, P.far * 1.5);
      const trunkGeo = new T3.CylinderGeometry(0.7, 1.0, 9, 6);
      trunkGeo.translate(0, 4.5, 0);
      const crownGeo = new T3.IcosahedronGeometry(6.5, 1);
      crownGeo.translate(0, 13, 0);
      const list = pts.map(function (q) { return { x: q.x, y: q.y, z: q.h, s: 0.8 + rnd() * 0.9, ry: rnd() * 6.28, col: P.tree[(rnd() * P.tree.length) | 0] }; });
      grp.add(K.instanced(trunkGeo, std(P.trunk), list));
      grp.add(K.instanced(crownGeo, std(0xffffff, { flatShading: true }), list.map(function (l) { return Object.assign({}, l, { sy: 1.1 }); })));
    }
    if (P.candles && real) {
      const pts = scatter(Math.round(60 * scale), P.near * 0.3, 90);
      grp.add(K.instanced(new T3.CylinderGeometry(0.35, 0.35, 1.6, 6), K.glow(0xffb84a, 2.2), pts.map(function (q) {
        return { x: q.x, y: q.y, z: q.h + 0.8 };
      }), { shadow: false }));
    }
    /* ambient motes: drifting pollen / crumbs (day) or sparks (night) */
    if (!lowQ) {
      const n = 160;
      const geo = new T3.BufferGeometry();
      const pos = new Float32Array(n * 3);
      const base = [];
      for (let i = 0; i < n; i++) {
        const s = rnd() * T.total, p = T.pointAt(s);
        const side = rnd() < 0.5 ? 1 : -1, d = roadHalf * rnd() * 2.6;
        const x = p.x - p.dy * side * d, y = p.y + p.dx * side * d;
        base.push([x, 2 + rnd() * 14, y, rnd() * 6.28]);
        pos[i * 3] = x; pos[i * 3 + 1] = base[i][1]; pos[i * 3 + 2] = y;
      }
      geo.setAttribute("position", new T3.BufferAttribute(pos, 3));
      const night = T.tod === "night" || T.theme === "graveyard";
      const mat = new T3.PointsMaterial({
        color: night ? 0xffd88a : 0xfff6dc, size: night ? 1.1 : 0.7, transparent: true, opacity: night ? 0.9 : 0.55,
        depthWrite: false, sizeAttenuation: true,
      });
      const pts = new T3.Points(geo, mat);
      pts.frustumCulled = false;
      grp.add(pts);
      G._densityTick = function (dt, time) {
        const a = geo.attributes.position.array;
        for (let i = 0; i < n; i++) {
          const b = base[i];
          a[i * 3] = b[0] + Math.sin(time * 0.4 + b[3]) * 6;
          a[i * 3 + 1] = b[1] + Math.sin(time * 0.7 + b[3] * 2) * 1.6;
          a[i * 3 + 2] = b[2] + Math.cos(time * 0.33 + b[3]) * 6;
        }
        geo.attributes.position.needsUpdate = true;
      };
    }
    grp.children.forEach(function (c) { if (c) c.userData.noOutline = true; });
    root.add(grp);
    G._densityGroup = grp;
  };
})(window.TK = window.TK || {});
