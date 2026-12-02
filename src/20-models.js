/* Procedural low-poly 3D models — Coty's Cybertruck, rivals, props */
(function (G) {
  function THREE() { return window.THREE; }

  function box(sx, sy, sz, mat, x, y, z, rx, ry, rz) {
    const m = new (THREE().Mesh)(new (THREE().BoxGeometry)(sx, sy, sz), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  function cyl(rTop, rBot, h, segs, mat, x, y, z, rx, ry, rz) {
    const m = new (THREE().Mesh)(new (THREE().CylinderGeometry)(rTop, rBot, h, segs || 8), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    m.castShadow = true;
    return m;
  }

  G.texLinear = function (c) {
    const tx = new (THREE().CanvasTexture)(c);
    tx.colorSpace = THREE().SRGBColorSpace;
    tx.anisotropy = (G.maxAniso && G.maxAniso()) || 8;
    tx.generateMipmaps = true;
    tx.minFilter = THREE().LinearMipmapLinearFilter;
    tx.magFilter = THREE().LinearFilter;
    tx.needsUpdate = true;
    return tx;
  };

  function brushedMap(color) {
    const { c, ctx } = G.makeCanvas(512, 512);
    ctx.fillStyle = color || "#c8ccd2";
    ctx.fillRect(0, 0, 512, 512);
    /* Fine hairline grain — real stainless, not corrugated siding */
    for (let i = 0; i < 420; i++) {
      const y = Math.random() * 512;
      const a = 0.018 + Math.random() * 0.028;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(70,74,80,${a})`;
      ctx.fillRect(0, y, 512, 1);
    }
    return G.texLinear(c);
  }

  function asphaltMap() {
    return G.makeComicAsphaltTexture ? G.makeComicAsphaltTexture() : (function () {
      const { c, ctx } = G.makeCanvas(512, 512);
      ctx.fillStyle = "#9a9aa4";
      ctx.fillRect(0, 0, 512, 512);
      return G.texLinear(c);
    })();
  }

  function paintMap(base, dots, stripes) {
    const { c, ctx } = G.makeCanvas(512, 512);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    if (stripes) {
      const [a, b] = stripes;
      for (let x = 0; x < 512; x += 48) {
        ctx.fillStyle = ((x / 48) & 1) ? a : b;
        ctx.fillRect(x, 0, 48, 512);
      }
    }
    if (dots) {
      dots.forEach((col, i) => {
        for (let n = 0; n < 18; n++) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc((i * 90 + n * 47) % 512, (n * 73 + i * 40) % 512, 6 + (n % 4), 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }
    return G.texLinear(c);
  }

  /* Ribbed dark-grey tonneau (not near-black), so the bed cover reads from chase view. */
  G.makeTonneauTexture = function () {
    const { c, ctx } = G.makeCanvas(512, 256);
    /* cel charcoal: mid-dark, never a black slab */
    ctx.fillStyle = "#74788a";
    ctx.fillRect(0, 0, 512, 256);
    for (let x = 0; x < 512; x += 22) {
      ctx.fillStyle = "#84889a";
      ctx.fillRect(x, 0, 12, 256);
      ctx.fillStyle = "#9a9eb0";
      ctx.fillRect(x, 0, 2, 256);
      ctx.fillStyle = "#545868";
      ctx.fillRect(x + 16, 0, 4, 256);
    }
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = THREE().RepeatWrapping;
    tx.anisotropy = 8;
    return tx;
  };

  /* Diagonal ink hatch for shade panels and dark-grey glass. */
  G.makeInkHatchTexture = function (bg, line, gap) {
    const { c, ctx } = G.makeCanvas(256, 256);
    ctx.fillStyle = bg || "#c8c8ce";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = line || "rgba(20,20,24,0.45)";
    ctx.lineWidth = 2;
    const step = gap || 10;
    for (let i = -256; i < 512; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = THREE().RepeatWrapping;
    tx.anisotropy = 4;
    return tx;
  };

  G.makeBrushedTailgateTexture = function () {
    const { c, ctx } = G.makeCanvas(512, 256);
    ctx.fillStyle = "#d4d6dc";
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 180; i++) {
      const y = Math.random() * 256;
      const a = 0.04 + Math.random() * 0.08;
      ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255," + a + ")" : "rgba(90,92,100," + a + ")";
      ctx.fillRect(0, y, 512, 1 + Math.random());
    }
    /* slightly brighter left, like a comic highlight */
    const grd = ctx.createLinearGradient(0, 0, 512, 0);
    grd.addColorStop(0, "rgba(255,255,255,0.12)");
    grd.addColorStop(0.6, "rgba(255,255,255,0)");
    grd.addColorStop(1, "rgba(70,72,80,0.08)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 512, 256);
    const tx = G.texLinear(c);
    tx.anisotropy = 8;
    return tx;
  };

  G.makeGlassHatchTexture = function () {
    return G.makeInkHatchTexture("#4a5560", "rgba(12,14,18,0.55)", 9);
  };

  G.makeSignTexture = function (lines, opts) {
    opts = opts || {};
    const W = opts.w || 1024, H = opts.h || 512;
    const { c, ctx } = G.makeCanvas(W, H);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = opts.bg || "#120814";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = opts.frame || "#00f0ff";
    ctx.lineWidth = 18;
    ctx.strokeRect(18, 18, W - 36, H - 36);
    ctx.strokeStyle = opts.frame2 || "#ff2bd6";
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    const arr = Array.isArray(lines) ? lines : [lines];
    const scale = opts.scale || 7;
    const totalH = arr.length * (7 * scale + 16);
    let y = Math.round((H - totalH) / 2);
    arr.forEach((ln) => {
      G.drawText(ctx, ln, W / 2, y, opts.color || "#ffd400", scale, "center", !!opts.rgb);
      y += 7 * scale + 16;
    });
    const tx = G.texLinear(c);
    tx.anisotropy = 16;
    return tx;
  };

  /* Front plate: two-line THERAPY / TOASTER on yellow */
  G.makeFrontPlateTexture = function () {
    const { c, ctx } = G.makeCanvas(1024, 512);
    ctx.fillStyle = "#ffd400";
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = "#1a1200";
    ctx.fillRect(0, 0, 1024, 28);
    ctx.fillRect(0, 484, 1024, 28);
    ctx.fillRect(0, 0, 28, 512);
    ctx.fillRect(996, 0, 28, 512);
    G.drawText(ctx, "THERAPY", 512, 90, "#1a1200", 22, "center", false);
    G.drawText(ctx, "TOASTER", 512, 280, "#1a1200", 22, "center", false);
    const tx = G.texLinear(c);
    tx.anisotropy = 16;
    return tx;
  };

  /* Rear lower-left sticker: thin flag over a yellow THERAPYTOASTER.com strip.
     Transparent outside the sticker so the stainless tailgate stays visible. */
  G.makeRearStickerTexture = function () {
    const { c, ctx } = G.makeCanvas(1024, 512);
    ctx.clearRect(0, 0, 1024, 512);
    const fx = 48, fy = 24, fw = 700, fh = 250;
    /* Thin black-and-white US flag with a yellow honor stripe. */
    const stripeH = fh / 13;
    for (let i = 0; i < 13; i++) {
      ctx.fillStyle = (i % 2 === 0) ? "#f4f4f4" : "#161616";
      if (i === 6) ctx.fillStyle = "#e6c400";
      ctx.fillRect(fx, fy + i * stripeH, fw, stripeH + 1);
    }
    /* Canton */
    const cw = fw * 0.38, ch = stripeH * 7;
    ctx.fillStyle = "#161616";
    ctx.fillRect(fx, fy, cw, ch);
    ctx.fillStyle = "#f4f4f4";
    for (let r = 0; r < 5; r++) {
      for (let c2 = 0; c2 < 6; c2++) {
        const sx = fx + 16 + c2 * (cw - 28) / 6;
        const sy = fy + 12 + r * (ch - 20) / 5;
        ctx.beginPath();
        ctx.arc(sx, sy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = "#0a0a0a";
    ctx.lineWidth = 8;
    ctx.strokeRect(fx, fy, fw, fh);
    /* Yellow url bumper sticker under the flag */
    const bx = fx, by = fy + fh + 8, bw = 920, bh = 200;
    ctx.fillStyle = "#ffd400";
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = "#0a0a0a";
    ctx.lineWidth = 8;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = "#111111";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 92px TTPoster, 'Permanent Marker', Impact, cursive";
    ctx.fillText("THERAPYTOASTER.com", bx + bw / 2, by + bh / 2 + 4);
    const tx = G.texLinear(c);
    tx.premultiplyAlpha = false;
    tx.anisotropy = 16;
    return tx;
  };

  /* Original grille emblem: a little slice of toast (no real-brand shapes). */
  G.makeToastBadgeTexture = function (bg) {
    const { c, ctx } = G.makeCanvas(256, 128);
    ctx.fillStyle = bg || "#111111";
    ctx.fillRect(0, 0, 256, 128);
    function slice(inset, col) {
      ctx.beginPath();
      ctx.moveTo(88 + inset, 112 - inset);
      ctx.lineTo(88 + inset, 52);
      ctx.arc(104, 44, 22 - inset, Math.PI, Math.PI * 1.75);
      ctx.arc(152, 44, 22 - inset, Math.PI * 1.25, 0);
      ctx.lineTo(168 - inset, 112 - inset);
      ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
    }
    slice(0, "#a8641c");
    slice(7, "#f2c26a");
    ctx.fillStyle = "#7a3a10";
    ctx.beginPath(); ctx.arc(116, 70, 4, 0, Math.PI * 2); ctx.arc(140, 70, 4, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = "#7a3a10";
    ctx.beginPath(); ctx.arc(128, 82, 12, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    return G.texLinear(c);
  };

  G.makeMotorsSignTexture = function () {
    const { c, ctx } = G.makeCanvas(2048, 384);
    ctx.fillStyle = "#ffd400";
    ctx.fillRect(0, 0, 2048, 384);
    ctx.fillStyle = "#110800";
    ctx.fillRect(0, 0, 2048, 28);
    ctx.fillRect(0, 356, 2048, 28);
    ctx.fillRect(0, 0, 28, 384);
    ctx.fillRect(2020, 0, 28, 384);
    G.drawText(ctx, "MONDAY MOTORS", 1024, 140, "#110800", 13, "center", false);
    return G.texLinear(c);
  };

  G.makeAeroCapTexture = function () {
    const { c, ctx } = G.makeCanvas(256, 256);
    ctx.clearRect(0, 0, 256, 256);
    ctx.translate(128, 128);
    /* Mid-grey aero cover with radial slots, like the illustration. */
    ctx.beginPath(); ctx.arc(0, 0, 126, 0, Math.PI * 2);
    ctx.fillStyle = "#7a7688";
    ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 126, 0, Math.PI * 2);
    ctx.strokeStyle = "#110517";
    ctx.lineWidth = 8;
    ctx.stroke();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a0 = (i + 0.12) / n * Math.PI * 2;
      const a1 = (i + 0.88) / n * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, 108, a0, a1);
      ctx.arc(0, 0, 42, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = "#4e4a5a";
      ctx.fill();
      ctx.strokeStyle = "#1a1520";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fillStyle = "#6a6676";
    ctx.fill();
    ctx.strokeStyle = "#110517";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#2a2830";
    ctx.fill();
    return G.texLinear(c);
  };

  G.buildMaterials = function (envMap) {
    const grad = G.toonGradient ? G.toonGradient() : null;
    G._toonGrad = grad;
    const real = G.isReal && G.isReal();
    const paint = function (hex, extras) {
      const e = Object.assign({}, extras || {});
      if (real) {
        return new (THREE().MeshStandardMaterial)(Object.assign({
          color: hex, roughness: e.roughness != null ? e.roughness : 0.72,
          metalness: e.metalness != null ? e.metalness : 0.04,
          envMap: envMap || G.envMap || null,
          envMapIntensity: e.envMapIntensity != null ? e.envMapIntensity : 0.45,
        }, e));
      }
      delete e.metalness; delete e.roughness; delete e.envMap; delete e.envMapIntensity;
      return new (THREE().MeshToonMaterial)(Object.assign({
        color: hex, gradientMap: grad,
      }, e));
    };
    /* Player-truck stainless. */
    const steelGrad = (G.steelGradient && G.steelGradient()) || grad;
    const steelMaps = (real && G.makeBrushSteelMaps) ? G.makeBrushSteelMaps() : null;
    const steel = real
      ? new (THREE().MeshPhysicalMaterial)({
          color: 0xd4d3cf, metalness: 0.82, roughness: 0.30, envMap: envMap || null,
          envMapIntensity: 0.85, clearcoat: 0.10, clearcoatRoughness: 0.45,
          map: steelMaps && steelMaps.map, roughnessMap: steelMaps && steelMaps.roughnessMap,
        })
      : new (THREE().MeshToonMaterial)({ color: 0xffffff, gradientMap: steelGrad });
    const steelDark = real
      ? new (THREE().MeshPhysicalMaterial)({
          color: 0x9aa0aa, metalness: 0.9, roughness: 0.4, envMap: envMap || null, envMapIntensity: 0.9,
        })
      : new (THREE().MeshToonMaterial)({ color: 0xffffff, gradientMap: steelGrad });
    const steelShade = new (THREE().MeshBasicMaterial)({ color: 0xb4b6bc, map: G.makeInkHatchTexture("#b4b6bc", "rgba(30,30,36,0.5)", 11) });
    const steelMid = new (THREE().MeshBasicMaterial)({ color: 0xd0d2d8 });
    const steelLit = new (THREE().MeshBasicMaterial)({ color: 0xffffff, map: G.makeBrushedTailgateTexture() });
    const mats = {
      steel, steelDark, steelShade, steelMid, steelLit,
      cladding: new (THREE().MeshBasicMaterial)({ color: 0x4a4e56, toneMapped: false }),
      tonneau: paint(0x5a5a62),
      glass: real
        ? new (THREE().MeshPhysicalMaterial)({
            color: 0x8aa0b8, metalness: 0.05, roughness: 0.05, transmission: 0.0,
            transparent: true, opacity: 0.42, envMap: envMap || null, envMapIntensity: 1.3,
            clearcoat: 1, clearcoatRoughness: 0.04, ior: 1.45, side: THREE().DoubleSide,
          })
        : new (THREE().MeshBasicMaterial)({ color: 0xffffff, map: G.makeGlassHatchTexture(), transparent: true, opacity: 0.92 }),
      rubber: real
        ? new (THREE().MeshStandardMaterial)({ color: 0x1a1a1c, roughness: 0.92, metalness: 0.02 })
        : paint(0x3a3a40),
      aero: paint(0x6a6678),
      ledW: real
        ? new (THREE().MeshStandardMaterial)({ color: 0xf4f7ff, emissive: 0xf4f7ff, emissiveIntensity: 3.2, roughness: 0.25, metalness: 0.1 })
        : new (THREE().MeshToonMaterial)({ color: 0xffffff, emissive: 0xf4f7ff, emissiveIntensity: 1.4, gradientMap: grad }),
      ledR: real
        ? new (THREE().MeshStandardMaterial)({ color: 0xff3030, emissive: 0xff1a1a, emissiveIntensity: 4.0, roughness: 0.3, metalness: 0.1 })
        : new (THREE().MeshToonMaterial)({ color: 0xff3030, emissive: 0xff1a1a, emissiveIntensity: 1.8, gradientMap: grad }),
      ledA: real
        ? new (THREE().MeshStandardMaterial)({ color: 0xffb020, emissive: 0xff8a00, emissiveIntensity: 2.8, roughness: 0.3, metalness: 0.1 })
        : new (THREE().MeshToonMaterial)({ color: 0xffb020, emissive: 0xff8a00, emissiveIntensity: 1.3, gradientMap: grad }),
      gold: paint(0xffd400, { metalness: 0.7, roughness: 0.3, envMapIntensity: 1.1 }),
      frontPlate: paint(0xffffff, { map: G.makeFrontPlateTexture(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      sticker: paint(0xffffff, { map: G.makeRearStickerTexture(), transparent: true, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      toast: paint(0xe0a050, { roughness: 0.8, metalness: 0.05 }),
      butter: paint(0xffd400, { roughness: 0.55 }),
      skin: paint(0xf0d0a0, { roughness: 0.8, metalness: 0 }),
      cap: paint(0x141414, { roughness: 0.7, metalness: 0 }),
      shades: paint(0xffd400, { metalness: 0.9, roughness: 0.15, envMapIntensity: 1.2 }),
      black: paint(0x0c0c10, { roughness: 0.6 }),
      pink: paint(0xff5aa0, { map: paintMap("#ff5aa0", ["#00f0ff", "#ffd400", "#ffffff", "#ff3040"]) }),
      pinkD: paint(0xc02060),
      hazard: paint(0xffffff, { map: paintMap("#111111", null, ["#111111", "#ffd400"]) }),
      goldBody: paint(0xffc830),
      cape: paint(0xffd400, { side: THREE().DoubleSide }),
      soda: paint(0xff3040, { roughness: 0.4 }),
      sodaCup: paint(0xf4f0e8, { roughness: 0.55 }),
      mag: paint(0xff2bd6, { emissive: 0xff2bd6, emissiveIntensity: 0.8 }),
      cyan: paint(0x00f0ff, { emissive: 0x00f0ff, emissiveIntensity: 0.6 }),
      chrome: paint(0xd8dce0, { metalness: 0.95, roughness: 0.18, envMapIntensity: 1.3 }),
      cruiserWhite: paint(0xe8eaee, { metalness: 0.55, roughness: 0.38, envMapIntensity: 1.0 }),
      cruiserHood: paint(0x5a6a78, { metalness: 0.5, roughness: 0.42 }),
      jamRed: paint(0xa31c1c, { metalness: 0.35, roughness: 0.45 }),
      jamBlue: paint(0x164a8c, { metalness: 0.35, roughness: 0.45 }),
      toastBadge: paint(0x111111, { map: G.makeToastBadgeTexture("#111") }),
      motorsSign: paint(0xffffff, { map: G.makeMotorsSignTexture() }),
      showGlass: new (THREE().MeshStandardMaterial)({
        color: 0x88b8d8, metalness: 0.4, roughness: 0.08, transparent: true, opacity: 0.38,
        envMap: envMap || null, envMapIntensity: 1.2, side: THREE().DoubleSide,
      }),
      asphalt: real
        ? new (THREE().MeshStandardMaterial)({
            color: 0xffffff, map: (G.makeRealAsphaltTexture && G.makeRealAsphaltTexture()) || asphaltMap(),
            roughness: 0.86, metalness: 0.04, envMapIntensity: 0.2,
          })
        : new (THREE().MeshToonMaterial)({ color: 0xe8e8ee, map: asphaltMap(), gradientMap: grad }),
      grass: real
        ? new (THREE().MeshStandardMaterial)({
            color: 0xffffff, map: G.makeRealGrassTexture && G.makeRealGrassTexture((G.track && G.track.theme) || "suburb"),
            roughness: 0.92, metalness: 0.0, envMapIntensity: 0.15,
          })
        : paint(0x5fcf4a),
      curbGold: paint(0xffd400, { metalness: 0.4, roughness: 0.4 }),
      curbBlk: paint(0x141830, { roughness: 0.6 }),
      wood: paint(0xa86a3a, { roughness: 0.85, metalness: 0 }),
      leaf: paint(0x45c43c, { roughness: 0.8 }),
      concrete: paint(0xa4aac0, { roughness: 0.88 }),
      whiteWall: paint(0xe8eaee, { roughness: 0.85, metalness: 0.05 }),
      jamBlueBand: paint(0x1a56a8, { roughness: 0.5 }),
      lamp: real
        ? new (THREE().MeshStandardMaterial)({ color: 0xffe8a0, emissive: 0xffc060, emissiveIntensity: 2.8, roughness: 0.4, metalness: 0 })
        : new (THREE().MeshToonMaterial)({ color: 0xffe8a0, emissive: 0xffc060, emissiveIntensity: 2.2, gradientMap: grad }),
      bone: new (THREE().MeshToonMaterial)({ color: 0xffffff, emissive: 0x666666, emissiveIntensity: 0.4, gradientMap: grad }),
      jacket: new (THREE().MeshToonMaterial)({ color: 0xf0b41a, emissive: 0xa07010, emissiveIntensity: 0.22, gradientMap: grad }),
      jacketDark: paint(0xc48a10),
      pants: paint(0x34406a),
      shoe: paint(0x121214),
      toastDecal: paint(0xffffff, {
        map: G.makeToastDecalTexture && G.makeToastDecalTexture(),
        transparent: true, depthWrite: false,
      }),
    };
    G.mats = mats;
    return mats;
  };

  G.setMaterialEnv = function (mats, env) {
    Object.values(mats).forEach((m) => {
      if (m && m.isMaterial && "envMap" in m) {
        if (m.metalness === undefined || m.metalness > 0.08 || (G.isReal && G.isReal())) {
          m.envMap = env;
          m.needsUpdate = true;
        }
      }
    });
  };

  function wedgeHull(stations, mat) {
    const pos = [];
    function quad(a, b, c, d) {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      pos.push(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    }
    function st(s) {
      return [
        [-s.hw, s.by, s.z], [s.hw, s.by, s.z],
        [s.hwt, s.ty, s.z], [-s.hwt, s.ty, s.z],
      ];
    }
    for (let i = 0; i < stations.length - 1; i++) {
      const A = st(stations[i]), B = st(stations[i + 1]);
      /* Left face outward (-X), right face outward (+X) */
      quad(A[0], A[3], B[3], B[0]);
      quad(A[1], B[1], B[2], A[2]);
      /* Skip the roof between open-top bed stations so a tonneau can sit in the well. */
      if (!(stations[i].openTop && stations[i + 1].openTop)) {
        quad(A[3], B[3], B[2], A[2]);
      }
      /* Bottom faces outward (-Y) */
      quad(A[0], B[0], B[1], A[1]);
    }
    const F = st(stations[0]), R = st(stations[stations.length - 1]);
    quad(F[0], F[1], F[2], F[3]);
    quad(R[1], R[0], R[3], R[2]);
    const geo = new (THREE().BufferGeometry)();
    geo.setAttribute("position", new (THREE().Float32BufferAttribute)(pos, 3));
    geo.computeVertexNormals();
    const mesh = new (THREE().Mesh)(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /* ONE watertight prism: left/right rings at +/- halfW (upper greenhouse
     inset), every profile edge stitched with a quad, planar side fans.
     pts are {z,y} CCW when viewed from +X. DoubleSide off; winding verified. */
  function watertightHull(pts, halfW, mat, opts) {
    opts = opts || {};
    const greenhouse = opts.greenhouse != null ? opts.greenhouse : 0.08;
    const beltY = opts.beltY != null ? opts.beltY : 2.55;
    const maxY = Math.max.apply(null, pts.map((p) => p.y)) || 1;
    function xOf(p, sign) {
      let frac = 0;
      if (p.y > beltY && maxY > beltY) frac = greenhouse * (p.y - beltY) / (maxY - beltY);
      return sign * halfW * (1 - frac);
    }
    const L = pts.map((p) => [xOf(p, -1), p.y, p.z]);
    const R = pts.map((p) => [xOf(p, 1), p.y, p.z]);
    const pos = [], uvs = [];
    function pushV(p, u, v) { pos.push(p[0], p[1], p[2]); uvs.push(u, v); }
    function quad(a, b, c, d, u0, v0, u1, v1) {
      /* u0/v0 at a, u1/v0 at b, u1/v1 at c, u0/v1 at d */
      pushV(a, u0, v0); pushV(b, u1, v0); pushV(c, u1, v1);
      pushV(a, u0, v0); pushV(c, u1, v1); pushV(d, u0, v1);
    }
    const n = pts.length;
    const faces = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      /* Skin: L[i] -> R[i] -> R[j] -> L[j]  (outward via +X × profile dir) */
      const v0 = i / n, v1 = (i + 1) / n;
      quad(L[i], R[i], R[j], L[j], 0, v0, 1, v1);
      const ax = R[i][0] - L[i][0], ay = R[i][1] - L[i][1], az = R[i][2] - L[i][2];
      const bx = L[j][0] - L[i][0], by = L[j][1] - L[i][1], bz = L[j][2] - L[i][2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const len = Math.hypot(nx, ny, nz) || 1;
      faces.push({
        i: i, j: j,
        L0: L[i], R0: R[i], R1: R[j], L1: L[j],
        n: [nx / len, ny / len, nz / len],
      });
    }
    for (let i = 1; i < n - 1; i++) {
      /* Winding: (0, i+1, i) on the right so the normal faces +X; opposite on the left. */
      const uv = (p) => [p[2] * 0.045 + 0.5, p[1] * 0.07];
      const u0 = uv(R[0]), ui = uv(R[i]), uj = uv(R[i + 1]);
      pushV(R[0], u0[0], u0[1]); pushV(R[i + 1], uj[0], uj[1]); pushV(R[i], ui[0], ui[1]);
      const l0 = uv(L[0]), li = uv(L[i]), lj = uv(L[i + 1]);
      pushV(L[0], l0[0], l0[1]); pushV(L[i], li[0], li[1]); pushV(L[i + 1], lj[0], lj[1]);
    }
    const geo = new (THREE().BufferGeometry)();
    geo.setAttribute("position", new (THREE().Float32BufferAttribute)(pos, 3));
    geo.setAttribute("uv", new (THREE().Float32BufferAttribute)(uvs, 2));
    geo.computeVertexNormals();
    const mesh = new (THREE().Mesh)(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.faces = faces;
    mesh.userData.L = L;
    mesh.userData.R = R;
    return mesh;
  }

  function faceDecal(face, mat, edgeInset, along) {
    const ins = edgeInset == null ? 0.08 : edgeInset;
    const off = along == null ? 0.005 : along;
    const n = face.n;
    const c = [
      (face.L0[0] + face.R0[0] + face.R1[0] + face.L1[0]) / 4,
      (face.L0[1] + face.R0[1] + face.R1[1] + face.L1[1]) / 4,
      (face.L0[2] + face.R0[2] + face.R1[2] + face.L1[2]) / 4,
    ];
    function p(q) {
      return [
        q[0] + (c[0] - q[0]) * ins + n[0] * off,
        q[1] + (c[1] - q[1]) * ins + n[1] * off,
        q[2] + (c[2] - q[2]) * ins + n[2] * off,
      ];
    }
    const A = p(face.L0), B = p(face.R0), C = p(face.R1), D = p(face.L1);
    const pos = [
      A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2],
      A[0], A[1], A[2], C[0], C[1], C[2], D[0], D[1], D[2],
    ];
    const uvs = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
    const geo = new (THREE().BufferGeometry)();
    geo.setAttribute("position", new (THREE().Float32BufferAttribute)(pos, 3));
    geo.setAttribute("uv", new (THREE().Float32BufferAttribute)(uvs, 2));
    geo.computeVertexNormals();
    const m = new (THREE().Mesh)(geo, mat);
    m.castShadow = false;
    m.receiveShadow = true;
    return m;
  }

  function sideWindow(L, cowlI, ridgeI, mat, sign) {
    const A = L[cowlI], B = L[ridgeI];
    function lerp(t) {
      return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
    }
    const hiF = lerp(0.22), hiR = lerp(0.78);
    const loF = [A[0], A[1] + 0.38, A[2] - 0.25];
    const loR = [A[0] * 0.45 + B[0] * 0.55, A[1] + 0.42, A[2] * 0.4 + B[2] * 0.6];
    const nx = sign, off = 0.008;
    const pts = [loF, hiF, hiR, loR].map((q) => [q[0] + nx * off, q[1], q[2]]);
    const pos = [
      pts[0][0], pts[0][1], pts[0][2], pts[1][0], pts[1][1], pts[1][2], pts[2][0], pts[2][1], pts[2][2],
      pts[0][0], pts[0][1], pts[0][2], pts[2][0], pts[2][1], pts[2][2], pts[3][0], pts[3][1], pts[3][2],
    ];
    /* If sign is -1, flip winding so the normal points outward (-X) */
    if (sign < 0) {
      pos.length = 0;
      pos.push(
        pts[0][0], pts[0][1], pts[0][2], pts[3][0], pts[3][1], pts[3][2], pts[2][0], pts[2][1], pts[2][2],
        pts[0][0], pts[0][1], pts[0][2], pts[2][0], pts[2][1], pts[2][2], pts[1][0], pts[1][1], pts[1][2]
      );
    }
    const geo = new (THREE().BufferGeometry)();
    geo.setAttribute("position", new (THREE().Float32BufferAttribute)(pos, 3));
    geo.computeVertexNormals();
    const m = new (THREE().Mesh)(geo, mat);
    m.castShadow = false;
    return m;
  }

  /* Lower black cladding as a thin shell hugging the body rocker */
  function claddingBand(pts, halfW, yTop, outset, mat, opts) {
    const loop = [];
    function atY(a, b, y) {
      const t = (y - a.y) / ((b.y - a.y) || 1);
      return { z: a.z + (b.z - a.z) * t, y: y };
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const aIn = a.y <= yTop, bIn = b.y <= yTop;
      if (aIn) loop.push({ z: a.z, y: a.y });
      if (aIn !== bIn) loop.push(atY(a, b, yTop));
    }
    if (loop.length < 3) return new (THREE().Group)();
    return watertightHull(loop, halfW + outset, mat, Object.assign({ greenhouse: 0, beltY: 99 }, opts || {}));
  }

  /* Black roof / header cap: keeps the profile above yBot. */
  function roofCap(pts, halfW, yBot, outset, mat, opts) {
    const loop = [];
    function atY(a, b, y) {
      const t = (y - a.y) / ((b.y - a.y) || 1);
      return { z: a.z + (b.z - a.z) * t, y: y };
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const aIn = a.y >= yBot, bIn = b.y >= yBot;
      if (aIn) loop.push({ z: a.z, y: a.y });
      if (aIn !== bIn) loop.push(atY(a, b, yBot));
    }
    if (loop.length < 3) return new (THREE().Group)();
    return watertightHull(loop, halfW + outset, mat, Object.assign({ greenhouse: 0, beltY: 99 }, opts || {}));
  }

  /* Trapezoid flare whose inner face sits on the body side (no gap) */
  function flushFlare(group, mat, z, sign, radius, innerX) {
    const x0 = sign * innerX, x1 = sign * (innerX + 0.95);
    const y0 = 0.25, y1 = radius * 1.72;
    const z0 = z - radius * 1.25, z1 = z + radius * 1.25;
    const z0o = z - radius * 1.45, z1o = z + radius * 1.45; /* outer wider = trapezoid */
    const pos = [];
    function quad(a, b, c, d) {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      pos.push(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    }
    const I = [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]];
    const O = [[x1, y0, z0o], [x1, y1, z0o], [x1, y1, z1o], [x1, y0, z1o]];
    /* outer, top, front, rear, bottom — skip inner (sits on hull) */
    if (sign > 0) {
      quad(O[0], O[3], O[2], O[1]);
      quad(I[1], I[2], O[2], O[1]);
      quad(I[0], O[0], O[1], I[1]);
      quad(I[3], I[2], O[2], O[3]);
      quad(I[0], I[3], O[3], O[0]);
    } else {
      quad(O[0], O[1], O[2], O[3]);
      quad(I[1], O[1], O[2], I[2]);
      quad(I[0], I[1], O[1], O[0]);
      quad(I[3], O[3], O[2], I[2]);
      quad(I[0], O[0], O[3], I[3]);
    }
    const geo = new (THREE().BufferGeometry)();
    geo.setAttribute("position", new (THREE().Float32BufferAttribute)(pos, 3));
    geo.computeVertexNormals();
    const m = new (THREE().Mesh)(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  function extrudeProfile(pts, halfW, topInset, mat) {
    const maxY = Math.max.apply(null, pts.map((p) => p.y)) || 1;
    const gh = (topInset || 0) / (halfW || 1);
    return watertightHull(pts, halfW, mat, { greenhouse: gh, beltY: 1.0 });
  }


    function makeWheels(group, mats, zF, zR, x, radius, width) {
    const wheels = [];
    const places = [
      [x, radius, zF], [-x, radius, zF],
      [x, radius, zR], [-x, radius, zR],
    ];
    places.forEach((p, i) => {
      let w;
      if (G.buildAtWheel) {
        w = G.buildAtWheel(mats, radius, width);
        if (p[0] < 0) w.rotation.y = Math.PI;
      } else {
        w = new (THREE().Group)();
        const tire = cyl(radius, radius, width, 10, mats.rubber, 0, 0, 0, 0, 0, Math.PI / 2);
        const cap = cyl(radius * 0.78, radius * 0.78, 0.18, 10, mats.aero, (i % 2 === 0 ? 1 : -1) * (width * 0.52), 0, 0, 0, 0, Math.PI / 2);
        cap.castShadow = false;
        w.add(tire, cap);
      }
      w.position.set(p[0], p[1], p[2]);
      group.add(w);
      wheels.push(w);
    });
    group.userData.wheels = wheels;
  }

  function makeDriver(mats, kind) {
    const g = new (THREE().Group)();
    const skin = kind === "blankey" ? mats.gold : mats.skin;
    const torso = box(1.8, 1.8, 1.4, kind === "fat" ? mats.pink : mats.black, 0, 0.5, 0);
    const head = box(1.35, 1.35, 1.35, skin, 0, 1.7, 0.05);
    const cap = box(1.55, 0.45, 1.6, mats.cap, 0, 2.45, 0.05);
    const brim = box(1.6, 0.16, 0.7, mats.cap, 0, 2.28, 0.7);
    const acid = box(0.55, 0.2, 0.2, mats.gold, 0, 2.52, 0.82);
    const shades = box(1.3, 0.28, 0.22, mats.shades, 0, 1.78, 0.7);
    g.add(torso, head, cap, brim, acid, shades);
    if (kind === "fat") {
      torso.scale.set(1.45, 1.2, 1.35);
      head.scale.set(1.2, 1.15, 1.2);
    }
    return g;
  }

  function addFlares(group, mat, zF, zR, x, y, zlen) {
    [zF, zR].forEach((z) => {
      [-1, 1].forEach((side) => {
        group.add(box(0.75, 1.85, zlen, mat, side * x, y, z));
        group.add(box(0.28, 0.22, zlen + 0.5, mat, side * (x + 0.38), y + 1.0, z));
      });
    });
  }

  /* Trapezoidal wheel-arch cladding that hugs a big tire */
  function addArchFlare(group, mat, z, xSide, radius) {
    const s = Math.sign(xSide) || 1;
    const y = radius * 0.9;
    /* outer vertical panel */
    group.add(box(0.9, radius * 1.65, radius * 2.15, mat, xSide, y, z));
    /* top cap (wider than the legs — trapezoid) */
    group.add(box(1.15, 0.38, radius * 2.45, mat, xSide + s * 0.12, radius * 1.62, z));
    /* front / rear legs, slightly inset */
    group.add(box(0.8, radius * 1.15, 0.55, mat, xSide, y, z + radius * 1.2));
    group.add(box(0.8, radius * 1.15, 0.55, mat, xSide, y, z - radius * 1.2));
  }

  /* ======== Coty's Cybertruck — ONE watertight prism + flush decals ======== */
  G.buildCyberToaster = function (mats) {
    const g = new (THREE().Group)();
    const halfW = 5.15;
    /* ~10 side-profile verts, CCW from +X */
    const profile = [
      { z:  12.25, y: 0.30 }, /* front bumper bottom */
      { z:  12.18, y: 1.55 }, /* front bumper top / light-bar line */
      { z:  11.55, y: 2.62 }, /* hood front edge */
      { z:   6.20, y: 3.55 }, /* windshield base */
      { z:   1.50, y: 6.10 }, /* roof ridge (full-width) */
      { z: -11.70, y: 3.32 }, /* tonneau end / tailgate top */
      { z: -12.12, y: 1.48 }, /* tailgate bottom */
      { z: -12.25, y: 0.30 }, /* rear bumper bottom */
      { z:   0.00, y: 0.30 }, /* rocker line */
    ];
    const hull = watertightHull(profile, halfW, mats.steel, { greenhouse: 0.08, beltY: 2.62 });
    g.add(hull);
    const faces = hull.userData.faces;
    const L = hull.userData.L, R = hull.userData.R;

    /* Glass lying exactly on the body planes */
    const windFace = faces.find((f) => f.i === 3); /* cowl -> ridge */
    if (windFace) g.add(faceDecal(windFace, mats.glass, 0.07, 0.005));
    g.add(sideWindow(L, 3, 4, mats.glass, -1));
    g.add(sideWindow(R, 3, 4, mats.glass, 1));

    /* Black tonneau flush on the long sail (ridge -> tail top) */
    const sailFace = faces.find((f) => f.i === 4);
    if (sailFace) g.add(faceDecal(sailFace, mats.tonneau, 0.04, 0.006));

    /* Cladding hugging the rocker, plus front/rear bumper lips */
    const band = claddingBand(profile, halfW, 1.52, 0.06, mats.cladding);
    g.add(band);
    g.add(box(halfW * 2 + 0.2, 0.62, 0.7, mats.cladding, 0, 0.48, 12.22));
    g.add(box(halfW * 2 + 0.15, 0.55, 0.95, mats.cladding, 0, 0.72, -12.28));
    g.add(box(8.2, 0.62, 0.7, mats.cladding, 0, 1.22, -12.05));

    /* Light bars sitting ON the front/rear/roof faces */
    const ledF = box(halfW * 2 - 0.2, 0.26, 0.12, mats.ledW, 0, 1.55, 12.22);
    ledF.castShadow = false;
    g.add(ledF);
    g.add(box(1.05, 0.16, 0.1, mats.ledA, -3.85, 1.12, 12.22));
    g.add(box(1.05, 0.16, 0.1, mats.ledA,  3.85, 1.12, 12.22));
    const fplate = box(2.7, 1.15, 0.06, mats.frontPlate, 0, 0.95, 12.48);
    fplate.castShadow = false;
    g.add(fplate);

    const roofBar = box(5.0, 0.18, 0.5, mats.ledW, 0, 6.22, 1.45);
    roofBar.castShadow = false;
    g.add(roofBar);
    g.add(box(5.2, 0.08, 0.6, mats.cladding, 0, 6.10, 1.45));

    const ledR = box(halfW * 2 - 0.15, 0.36, 0.14, mats.ledR, 0, 3.22, -12.16);
    ledR.castShadow = false;
    g.add(ledR);

    const rplate = box(2.4, 0.7, 0.06, mats.frontPlate, 0, 1.12, -12.52);
    rplate.castShadow = false;
    g.add(rplate);
    const sticker = box(2.85, 1.15, 0.04, mats.sticker, -2.55, 2.05, -12.18);
    sticker.castShadow = false;
    sticker.receiveShadow = false;
    g.add(sticker);

    /* Rails on the tonneau, slightly above the sail */
    const bedTilt = Math.atan2(3.32 - 6.10, 1.50 + 11.70);
    [-2.9, 2.9].forEach((x) => {
      g.add(box(0.14, 0.12, 10.6, mats.cladding, x, 4.86, -5.10, bedTilt, 0, 0));
    });
    for (let i = 0; i < 4; i++) {
      g.add(box(5.9, 0.08, 0.12, mats.cladding, 0, 4.96 - i * 0.22, -1.4 - i * 2.45, bedTilt, 0, 0));
    }

    /* Wheels filling flush trapezoid arches */
    const zF = 6.45, zR = -6.75, wR = 1.92, wX = halfW - 0.22;
    flushFlare(g, mats.cladding, zF,  1, wR, halfW - 0.02);
    flushFlare(g, mats.cladding, zF, -1, wR, halfW - 0.02);
    flushFlare(g, mats.cladding, zR,  1, wR, halfW - 0.02);
    flushFlare(g, mats.cladding, zR, -1, wR, halfW - 0.02);
    makeWheels(g, mats, zF, zR, wX, wR, 1.5);

    const drv = makeDriver(mats, "toasty");
    drv.position.set(-1.2, 2.15, 3.05);
    drv.scale.set(0.9, 0.9, 0.9);
    g.add(drv);
    [-1, 1].forEach((s) => {
      g.add(box(0.95, 0.34, 0.5, mats.cladding, s * (halfW + 0.25), 3.75, 5.5));
    });

    g.userData.kind = "toasty";
    g.userData.roofBar = roofBar;
    g.userData.ledFront = ledF;
    g.userData.ledRear = ledR;
    return g;
  };

  /* ======== persona rivals (readable liveries) ======== */
  G.buildFatCoty = function (mats) {
    const g = new (THREE().Group)();
    const hull = extrudeProfile([
      { z: 11.2, y: 0.55 }, { z: 10.4, y: 3.4 }, { z: 4.2, y: 4.0 },
      { z: 1.2, y: 5.4 }, { z: -5.0, y: 4.6 }, { z: -11.0, y: 3.2 }, { z: -11.3, y: 0.55 },
    ], 5.6, 0.25, mats.pink);
    g.add(hull);
    g.add(box(9.4, 0.1, 3.6, mats.glass, 0, 4.55, 3.2, -0.35, 0, 0));
    [-1, 1].forEach((s) => g.add(box(0.1, 1.6, 2.6, mats.glass, s * 5.4, 4.15, 2.4)));
    g.add(box(10.6, 0.35, 0.28, mats.ledW, 0, 1.7, 11.15));
    g.add(box(10.6, 0.4, 0.24, mats.ledR, 0, 2.0, -11.2));
    /* Giant soda cup in the bed */
    const cup = cyl(1.7, 2.05, 4.2, 10, mats.sodaCup, 0, 5.4, -5.4);
    const lid = cyl(2.0, 2.0, 0.4, 10, mats.soda, 0, 7.6, -5.4);
    const straw = cyl(0.18, 0.18, 2.6, 6, mats.ledW, 0.55, 8.9, -5.4);
    straw.rotation.z = -0.28;
    g.add(cup, lid, straw);
    /* Extra sprinkle bumps */
    const cols = [mats.cyan, mats.gold, mats.ledW, mats.soda];
    for (let i = 0; i < 14; i++) {
      const sx = ((i * 3) % 9) - 4;
      const sz = 4 - (i * 1.3) % 12;
      g.add(box(0.45, 0.25, 0.45, cols[i % cols.length], sx, 4.15, sz));
    }
    addFlares(g, mats.pinkD, 6.2, -6.6, 5.85, 1.55, 3.3);
    makeWheels(g, mats, 6.2, -6.6, 5.35, 1.9, 1.5);
    const drv = makeDriver(mats, "fat");
    drv.position.set(0, 3.05, 1.5);
    drv.scale.set(1.15, 1.15, 1.15);
    g.add(drv);
    g.userData.kind = "fat";
    g.userData.exhaust = true;
    return g;
  };

  G.buildTriggered = function (mats) {
    const g = new (THREE().Group)();
    const hull = extrudeProfile([
      { z: 10.8, y: 0.5 }, { z: 10.0, y: 2.5 }, { z: 4.6, y: 3.1 },
      { z: 1.4, y: 5.5 }, { z: -4.0, y: 4.4 }, { z: -11.0, y: 2.8 }, { z: -11.2, y: 0.5 },
    ], 4.85, 0.22, mats.hazard);
    g.add(hull);
    g.add(box(8.2, 0.1, 3.4, mats.glass, 0, 4.2, 3.3, -0.45, 0, 0));
    [-1, 1].forEach((s) => g.add(box(0.1, 1.7, 2.5, mats.glass, s * 4.7, 3.9, 2.5)));
    g.add(box(9.5, 0.3, 0.2, mats.ledW, 0, 1.5, 10.85));
    g.add(box(9.5, 0.32, 0.2, mats.ledR, 0, 1.9, -11.2));
    /* Neon lightning bolts along the sides */
    [-1, 1].forEach((s) => {
      const bolt = new (THREE().Group)();
      bolt.add(box(0.22, 0.35, 2.4, mats.cyan, 0, 0, 1.1, 0, 0, s * 0.7));
      bolt.add(box(0.22, 0.35, 2.0, mats.mag, 0, 0.7, -0.6, 0, 0, -s * 0.85));
      bolt.add(box(0.22, 0.35, 2.2, mats.cyan, 0, -0.15, -2.2, 0, 0, s * 0.55));
      bolt.position.set(s * 5.0, 3.15, 0.2);
      g.add(bolt);
    });
    const rage = box(2.6, 0.55, 2.6, mats.mag, 0, 5.85, 1.15);
    rage.castShadow = false;
    g.add(rage);
    addFlares(g, mats.curbBlk, 6.0, -6.5, 5.1, 1.5, 3.1);
    makeWheels(g, mats, 6.0, -6.5, 4.55, 1.85, 1.35);
    const drv = makeDriver(mats, "trig");
    drv.position.set(0, 2.7, 1.65);
    drv.scale.set(1.05, 1.05, 1.05);
    g.add(drv);
    g.userData.kind = "trig";
    g.userData.rageLight = rage;
    return g;
  };

  G.buildBlankey = function (mats) {
    const g = new (THREE().Group)();
    const hull = extrudeProfile([
      { z: 10.9, y: 0.5 }, { z: 10.1, y: 2.6 }, { z: 4.8, y: 3.2 },
      { z: 1.5, y: 5.6 }, { z: -3.6, y: 4.6 }, { z: -11.1, y: 2.9 }, { z: -11.3, y: 0.5 },
    ], 4.95, 0.22, mats.goldBody);
    g.add(hull);
    g.add(box(8.4, 0.1, 3.5, mats.glass, 0, 4.3, 3.35, -0.45, 0, 0));
    [-1, 1].forEach((s) => g.add(box(0.1, 1.7, 2.6, mats.glass, s * 4.8, 4.0, 2.5)));
    g.add(box(9.6, 0.28, 0.2, mats.ledW, 0, 1.5, 11.0));
    g.add(box(9.6, 0.3, 0.2, mats.ledR, 0, 1.9, -11.3));
    g.add(box(0.22, 0.28, 12.4, mats.mag, -5.1, 2.4, 0));
    g.add(box(0.22, 0.28, 12.4, mats.cyan, 5.1, 2.4, 0));
    /* Flapping yellow blanket cape off the back */
    const capes = [];
    for (let i = 0; i < 4; i++) {
      const cape = box(4.2 - i * 0.35, 0.1, 6.4, mats.cape, 0.2, 4.7 - i * 0.2, -6.8 - i * 0.55, 0.4 + i * 0.1, 0, 0.08 * ((i % 2) ? 1 : -1));
      cape.castShadow = false;
      g.add(cape);
      capes.push(cape);
    }
    g.userData.capes = capes;
    addFlares(g, mats.gold, 6.1, -6.6, 5.2, 1.5, 3.2);
    makeWheels(g, mats, 6.1, -6.6, 4.65, 1.85, 1.35);
    const drv = makeDriver(mats, "blankey");
    drv.position.set(0, 2.75, 1.7);
    drv.scale.set(1.05, 1.05, 1.05);
    g.add(drv);
    g.userData.kind = "blankey";
    return g;
  };

  /* ======== Crumb Cruiser — white wedge, retro square grille, round lights, toast badge, blue-gray hood ======== */
  G.buildCrumbCruiser = function (mats) {
    const g = new (THREE().Group)();
    const halfW = 5.15;
    const profile = [
      { z:  11.55, y: 0.35 },
      { z:  11.45, y: 1.50 },
      { z:  10.85, y: 2.75 },
      { z:   6.20, y: 3.35 },
      { z:   1.80, y: 6.00 },
      { z: -11.35, y: 3.20 },
      { z: -11.65, y: 1.40 },
      { z: -11.70, y: 0.35 },
      { z:   0.00, y: 0.35 },
    ];
    const hull = watertightHull(profile, halfW, mats.cruiserWhite, { greenhouse: 0.08, beltY: 2.75 });
    g.add(hull);
    const faces = hull.userData.faces;
    const L = hull.userData.L, R = hull.userData.R;
    const hoodFace = faces.find((f) => f.i === 2);
    if (hoodFace) g.add(faceDecal(hoodFace, mats.cruiserHood, 0.04, 0.006));
    const windFace = faces.find((f) => f.i === 3);
    if (windFace) g.add(faceDecal(windFace, mats.glass, 0.08, 0.005));
    g.add(sideWindow(L, 3, 4, mats.glass, -1));
    g.add(sideWindow(R, 3, 4, mats.glass, 1));
    g.add(claddingBand(profile, halfW, 1.45, 0.05, mats.cladding));
    /* dark hood stripe */
    g.add(box(1.5, 0.05, 4.6, mats.cladding, 0, 3.12, 8.4, 0.12, 0, 0));
    /* retro square grille flush on the front slab */
    g.add(box(5.2, 1.7, 0.28, mats.cladding, 0, 2.0, 11.52));
    for (let i = 0; i < 5; i++) g.add(box(5.0, 0.12, 0.16, mats.chrome, 0, 1.35 + i * 0.32, 11.68));
    const badge = box(1.5, 0.7, 0.06, mats.toastBadge, 0, 2.05, 11.74);
    badge.castShadow = false;
    g.add(badge);
    [-1, 1].forEach((s) => {
      const ring = cyl(0.62, 0.62, 0.18, 12, mats.chrome, s * 3.15, 2.0, 11.58, Math.PI / 2, 0, 0);
      const lens = cyl(0.48, 0.48, 0.14, 12, mats.ledW, s * 3.15, 2.0, 11.68, Math.PI / 2, 0, 0);
      lens.castShadow = false;
      g.add(ring, lens);
    });
    g.add(box(halfW * 2 - 0.3, 0.28, 0.14, mats.ledR, 0, 2.5, -11.72));
    const zF = 6.3, zR = -6.9, wR = 1.9;
    /* thin upper arches so the tires stay visible, matching the player truck language */
    function thinArch(z, sign) {
      const segs = 5, a0 = 0.28, a1 = Math.PI - 0.28, r0 = wR + 0.04, r1 = wR + 0.22;
      const x0 = sign * (halfW - 0.02), x1 = sign * (halfW + 0.12);
      const pos = [];
      function V(p) { pos.push(p[0], p[1], p[2]); }
      function quad(a, b, c, d) { V(a); V(b); V(c); V(a); V(c); V(d); }
      function pt(x, a, r) { return [x, wR + Math.sin(a) * r, z + Math.cos(a) * r]; }
      for (let i = 0; i < segs; i++) {
        const aA = a0 + (a1 - a0) * (i / segs), aB = a0 + (a1 - a0) * ((i + 1) / segs);
        const A = pt(x0, aA, r0), B = pt(x0, aB, r0), C = pt(x0, aB, r1), D = pt(x0, aA, r1);
        const E = pt(x1, aA, r0), F = pt(x1, aB, r0), G2 = pt(x1, aB, r1), H = pt(x1, aA, r1);
        if (sign > 0) { quad(E, H, G2, F); quad(D, C, G2, H); }
        else { quad(E, F, G2, H); quad(D, H, G2, C); }
      }
      const geo = new (THREE().BufferGeometry)();
      geo.setAttribute("position", new (THREE().Float32BufferAttribute)(pos, 3));
      geo.computeVertexNormals();
      const m = new (THREE().Mesh)(geo, mats.cladding);
      m.userData.noOutline = true;
      g.add(m);
    }
    thinArch(zF, 1); thinArch(zF, -1); thinArch(zR, 1); thinArch(zR, -1);
    [-1, 1].forEach(function (s) {
      g.add(box(0.06, 2.2, 0.06, mats.cladding, s * (halfW + 0.04), 3.4, 4.0));
    });
    makeWheels(g, mats, zF, zR, halfW - 0.25, wR, 1.45);
    const drv = makeDriver(mats, "cruiser");
    drv.position.set(-0.9, 2.4, 2.0);
    g.add(drv);
    [-1, 1].forEach((s) => g.add(box(0.9, 0.32, 0.5, mats.cladding, s * (halfW + 0.2), 3.55, 5.1)));
    g.userData.kind = "crumbcruiser";
    return g;
  };

  /* ======== Jam Hauler pickup (strawberry red or blueberry blue) ======== */
  G.buildJamHauler = function (mats, color) {
    const g = new (THREE().Group)();
    const body = color === "blue" ? mats.jamBlue : mats.jamRed;
    /* boxy cab */
    g.add(box(8.6, 3.4, 8.4, body, 0, 3.4, 3.2));
    /* greenhouse */
    g.add(box(8.2, 2.4, 4.6, body, 0, 6.1, 2.6));
    g.add(box(7.6, 1.8, 0.12, mats.glass, 0, 6.15, 4.95));
    g.add(box(0.12, 1.8, 3.4, mats.glass, 4.2, 6.15, 2.7));
    g.add(box(0.12, 1.8, 3.4, mats.glass, -4.2, 6.15, 2.7));
    g.add(box(7.6, 1.8, 0.12, mats.glass, 0, 6.15, 0.35));
    /* hood */
    g.add(box(8.4, 1.3, 5.2, body, 0, 2.7, 9.4));
    /* chrome bumper */
    g.add(box(9.2, 0.7, 0.8, mats.chrome, 0, 0.9, 12.0));
    /* grille */
    g.add(box(5.4, 1.6, 0.3, mats.cladding, 0, 2.15, 12.15));
    for (let i = 0; i < 4; i++) g.add(box(5.1, 0.14, 0.18, mats.chrome, 0, 1.55 + i * 0.38, 12.3));
    const badge = box(1.4, 0.65, 0.08, mats.toastBadge, 0, 2.2, 12.38);
    badge.castShadow = false;
    g.add(badge);
    /* headlights */
    [-1, 1].forEach((s) => {
      g.add(box(1.5, 0.7, 0.25, mats.ledW, s * 3.4, 2.15, 12.2));
    });
    /* bed */
    g.add(box(8.4, 2.2, 8.2, body, 0, 2.9, -5.8));
    g.add(box(8.4, 0.2, 8.2, mats.cladding, 0, 4.1, -5.8));
    g.add(box(0.25, 1.6, 8.0, body, 4.1, 4.8, -5.8));
    g.add(box(0.25, 1.6, 8.0, body, -4.1, 4.8, -5.8));
    g.add(box(8.4, 1.6, 0.25, body, 0, 4.8, -9.9));
    /* tail lights */
    [-1, 1].forEach((s) => g.add(box(1.6, 0.7, 0.2, mats.ledR, s * 3.2, 3.4, -10.05)));
    /* rear bumper */
    g.add(box(9.0, 0.55, 0.7, mats.chrome, 0, 0.85, -10.2));
    /* running boards, door seams, modest wheel-arch lips */
    [-1, 1].forEach(function (s) {
      g.add(box(0.55, 0.22, 14.5, mats.cladding, s * 4.55, 0.95, 1.0));
      g.add(box(0.08, 2.4, 0.08, mats.cladding, s * 4.35, 3.6, 3.2));
      g.add(box(0.08, 2.2, 0.08, mats.cladding, s * 4.35, 3.5, 5.8));
      [7.6, -6.2].forEach(function (z) {
        g.add(box(0.35, 1.1, 3.4, mats.cladding, s * 4.45, 2.35, z));
        g.add(box(0.4, 0.28, 3.8, mats.cladding, s * 4.5, 2.95, z));
      });
    });
    makeWheels(g, mats, 7.6, -6.2, 4.3, 1.85, 1.35);
    const drv = makeDriver(mats, "hauler");
    drv.position.set(-1.0, 3.3, 2.8);
    g.add(drv);
    [-1, 1].forEach((s) => g.add(box(0.9, 0.4, 0.6, mats.cladding, s * 4.7, 4.4, 5.6)));
    g.userData.kind = color === "blue" ? "jamhaulerB" : "jamhaulerR";
    return g;
  };

  G.buildKart = function (id, mats) {
    if (id === "fat") return G.buildFatCoty(mats);
    if (id === "trig") return G.buildTriggered(mats);
    if (id === "blankey") return G.buildBlankey(mats);
    if (id === "crumbcruiser") return G.buildCrumbCruiser(mats);
    if (id === "jamhaulerR") return G.buildJamHauler(mats, "red");
    if (id === "jamhaulerB") return G.buildJamHauler(mats, "blue");
    return G.buildCyberToaster(mats);
  };

  /* model +Z is the nose; game ang 0 faces +X */
  G.poseKart = function (mesh, k) {
    mesh.position.set(k.x, k.alt || 0, k.y);
    mesh.rotation.order = "YXZ";
    mesh.rotation.y = -k.ang + Math.PI / 2;
    if (k.spinT > 0) mesh.rotation.y += Math.sin(k.spinT * 18) * 0.7;
    mesh.rotation.x = G.clamp(-(k.vz || 0) * 0.012, -0.35, 0.28);
    /* Negative steer / driftDir is a screen-left turn; +local Z roll leans left. */
    const leanSrc = k.drifting ? k.driftDir : (k.steer || 0);
    mesh.rotation.z = G.clamp(-leanSrc * (k.drifting ? 0.32 : 0.18), -0.38, 0.38);
    /* World-space contact blobs stay flat and shrink with height.
       This parented disc pitches with the truck and smears a dark
       half-moon on the road during jumps, so keep it off in-race. */
    if (mesh.userData.groundShadow) {
      mesh.userData.groundShadow.visible = false;
    }
  };

  /* ---- buildings / props ---- */
  G.buildStore = function (kind, mats) {
    const g = new (THREE().Group)();
    const real = G.isReal && G.isReal();
    const pal = (real ? {
      vhs: { wall: 0xcbb59a, trim: 0x6a4a3a, awning: 0x4a6e6c, name: ["VHS HUT"] },
      utility: { wall: 0xb8c4c8, trim: 0x8a7a50, awning: 0xa86a3a, name: ["TOAST", "UTILITY"] },
      nook: { wall: 0xe4d2b0, trim: 0x8a5a3a, awning: 0xd8c48a, name: ["BUTTER", "NOOK"] },
    } : {
      vhs: { wall: 0xb88cf0, trim: 0xff4fc8, awning: 0x2ee6ff, name: ["VHS HUT"] },
      utility: { wall: 0x7cc8ff, trim: 0xffd400, awning: 0xff8a2a, name: ["TOAST", "UTILITY"] },
      nook: { wall: 0xffc878, trim: 0xff7a3a, awning: 0xfff07a, name: ["BUTTER", "NOOK"] },
    })[kind] || { wall: 0x222, trim: 0xffd400, awning: 0xffd400, name: ["SHOP"] };
    const wall = new (THREE().MeshStandardMaterial)({ color: pal.wall, roughness: 0.85 });
    const trim = new (THREE().MeshStandardMaterial)({ color: pal.trim, roughness: 0.4, metalness: 0.3 });
    const awn = new (THREE().MeshStandardMaterial)({ color: pal.awning, roughness: 0.5, emissive: pal.awning, emissiveIntensity: (G.isReal && G.isReal()) ? 0.04 : 0.25 });
    /* chunky cartoon shop: rounded corner posts, puffy cornice, striped barrel awning */
    g.add(box(20, 12, 16, wall, 0, 6, 0));
    g.add(box(22, 12, 14, wall, 0, 6, 0));
    [[-10, -7], [10, -7], [-10, 7], [10, 7]].forEach((c) => g.add(cyl(1.0, 1.0, 12, 14, wall, c[0], 6, c[1])));
    const corn = new (THREE().Mesh)(new (THREE().CapsuleGeometry)(1.0, 22, 6, 12), trim);
    corn.rotation.z = Math.PI / 2; corn.position.set(0, 12.4, 7.6); g.add(corn);
    const corn2 = corn.clone(); corn2.position.z = -7.6; g.add(corn2);
    g.add(box(22.5, 1.4, 15.5, trim, 0, 12.4, 0));
    const roofTop = new (THREE().MeshStandardMaterial)({ color: 0x5a5ea0, roughness: 0.8 });
    g.add(box(21, 0.6, 14.5, roofTop, 0, 13.2, 0));
    for (let i = 0; i < 6; i++) {
      const stripe = cyl(1.7, 1.7, 3.6, 14, i % 2 ? awn : new (THREE().MeshStandardMaterial)({ color: 0xffffff, roughness: 0.6 }), -9 + i * 3.6, 8.4, 8.6, 0, 0, Math.PI / 2);
      stripe.scale.set(1, 1, 0.75);
      g.add(stripe);
    }
    const win = new (THREE().MeshStandardMaterial)({ color: 0x8aa8b8, emissive: 0x4a90c0, emissiveIntensity: (G.isReal && G.isReal()) ? 0.06 : 0.35, roughness: 0.12, metalness: 0.1, envMapIntensity: 0.8 });
    const frame = new (THREE().MeshStandardMaterial)({ color: 0x2a2e5a, roughness: 0.6 });
    [-5.5, 5.5].forEach((x) => {
      g.add(box(6.2, 3.6, 0.25, win, x, 4.6, 8.15));
      g.add(cyl(3.1, 3.1, 0.25, 18, win, x, 6.4, 8.15, Math.PI / 2, 0, 0));
      g.add(box(6.8, 0.5, 0.4, frame, x, 2.6, 8.25));
    });
    g.add(box(3.4, 4.6, 0.3, frame, 0, 2.3, 8.2));
    g.add(cyl(1.7, 1.7, 0.3, 16, frame, 0, 4.6, 8.2, Math.PI / 2, 0, 0));
    const signTex = G.makeSignTexture(pal.name, { w: 1024, h: 384, scale: 9, rgb: true, bg: "#2a2e5a", color: "#ffe14a" });
    const signMat = new (THREE().MeshStandardMaterial)({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: (G.isReal && G.isReal()) ? 0.12 : 0.45, roughness: 0.5 });
    const sign = box(16, 5.5, 0.4, signMat, 0, 15.6, 0.2);
    sign.castShadow = false;
    g.add(sign);
    g.userData.kind = kind;
    return g;
  };

  /* Monday Motors dealership — glass showroom, mullions, lot, flags, tube man */
  G.buildDealership = function (mats) {
    const g = new (THREE().Group)();
    const wallH = 16, hallW = 40, hallD = 44;
    const stucco = mats.whiteWall;
    g.add(box(2.4, wallH, hallD, stucco, -hallW / 2, wallH / 2, 0));
    g.add(box(2.4, wallH, hallD, stucco,  hallW / 2, wallH / 2, 0));
    g.add(box(hallW + 4, 0.9, hallD + 3, stucco, 0, wallH + 0.3, 0));
    /* lintels */
    g.add(box(hallW, 3.6, 1.8, stucco, 0, wallH - 1.6, -hallD / 2));
    g.add(box(hallW + 1.2, 3.8, 2.0, stucco, 0, wallH - 1.6, hallD / 2));
    g.add(box(2.6, wallH, 2.0, stucco, -hallW / 2, wallH / 2, hallD / 2));
    g.add(box(2.6, wallH, 2.0, stucco,  hallW / 2, wallH / 2, hallD / 2));
    /* blue fascia band */
    g.add(box(hallW + 5, 1.4, 2.2, mats.jamBlueBand, 0, wallH - 0.1, hallD / 2 + 0.4));
    g.add(box(hallW + 5, 1.4, 2.2, mats.jamBlueBand, 0, wallH - 0.1, -hallD / 2 - 0.4));
    /* Lit MONDAY MOTORS sign */
    const sign = box(30, 5.6, 0.55, mats.motorsSign, 0, wallH + 3.5, hallD / 2 + 0.5);
    sign.castShadow = false;
    if (sign.material) { sign.material.emissive = new (THREE().Color)(0xffffff); sign.material.emissiveMap = sign.material.map; sign.material.emissiveIntensity = 0.85; }
    g.add(sign);
    const floor = box(hallW - 2, 0.18, hallD - 2, mats.asphalt, 0, 0.08, 0);
    floor.receiveShadow = true;
    g.add(floor);
    /* parking lot apron */
    const lot = box(hallW + 28, 0.06, 22, mats.asphalt, 0, 0.03, hallD / 2 + 14);
    lot.receiveShadow = true;
    g.add(lot);
    const lineM = new (THREE().MeshStandardMaterial)({ color: 0xfff2c0, emissive: 0x332200, emissiveIntensity: 0.2, roughness: 0.6 });
    for (let i = -3; i <= 3; i++) {
      g.add(box(0.18, 0.04, 16, lineM, i * 6.5, 0.08, hallD / 2 + 14));
    }
    /* mullions */
    const mull = mats.whiteWall;
    [-15, -5, 5, 15].forEach((x) => {
      g.add(box(0.45, 13, 0.4, mull, x, 7, hallD / 2 + 0.35));
      g.add(box(0.45, 13, 0.4, mull, x, 7, -hallD / 2 - 0.35));
    });
    g.add(box(hallW - 2, 0.4, 0.4, mull, 0, 3.2, hallD / 2 + 0.35));
    g.add(box(hallW - 2, 0.4, 0.4, mull, 0, 3.2, -hallD / 2 - 0.35));
    /* showroom cars inside */
    try {
      const a = G.buildJamHauler(mats, "red");
      a.scale.setScalar(0.72); a.position.set(-8, 0, 2); a.rotation.y = 0.4; g.add(a);
      const b = G.buildJamHauler(mats, "blue");
      b.scale.setScalar(0.72); b.position.set(8, 0, -2); b.rotation.y = -0.35; g.add(b);
    } catch (err) {}
    /* flags */
    [-1, 1].forEach((s) => {
      g.add(cyl(0.18, 0.22, 18, 6, mats.steelDark, s * (hallW / 2 + 3), 9, hallD / 2 + 2));
      const flag = box(0.12, 2.6, 4.2, mats.jamBlueBand, s * (hallW / 2 + 3), 16.2, hallD / 2 + 4.1);
      flag.castShadow = false;
      g.add(flag);
    });
    /* inflatable tube man */
    const tube = new (THREE().Group)();
    const infl = new (THREE().MeshStandardMaterial)({ color: 0xff2bd6, emissive: 0x4a1028, emissiveIntensity: 0.35, roughness: 0.55 });
    for (let i = 0; i < 5; i++) {
      const seg = cyl(0.7 - i * 0.05, 0.8 - i * 0.05, 2.4, 6, infl, 0, 1.2 + i * 2.15, 0);
      seg.userData.wobble = i;
      tube.add(seg);
    }
    const head = new (THREE().Mesh)(new (THREE().SphereGeometry)(1.1, 8, 6), infl);
    head.position.y = 12.2;
    tube.add(head);
    const arms = box(4.6, 0.5, 0.5, infl, 0, 9.2, 0);
    tube.add(arms);
    tube.position.set(hallW / 2 + 8, 0, hallD / 2 + 8);
    tube.userData.tubeMan = true;
    g.add(tube);
    g.userData.tubeMan = tube;

    const glasses = [];
    function addGlass(x, y, z, sx, sy, faceZ) {
      const mesh = box(sx, sy, 0.16, mats.showGlass, x, y, z);
      mesh.castShadow = false;
      mesh.userData.breakable = true;
      mesh.userData.local = { x, y, z, sx, sy, faceZ };
      g.add(mesh);
      glasses.push(mesh);
    }
    [-10, 0, 10].forEach((x) => addGlass(x, 7, hallD / 2 + 0.22, 9.4, 13, 1));
    [-10, 0, 10].forEach((x) => addGlass(x, 7, -hallD / 2 - 0.22, 9.4, 13, -1));
    g.userData.glasses = glasses;
    g.userData.hall = { w: hallW, d: hallD, h: wallH };
    g.userData.kind = "dealership";
    return g;
  };

  G.buildBillboard = function (lines, mats, opts) {
    const g = new (THREE().Group)();
    g.add(box(0.7, 10, 0.7, mats.steelDark, -7, 5, 0));
    g.add(box(0.7, 10, 0.7, mats.steelDark,  7, 5, 0));
    const tex = G.makeSignTexture(lines, Object.assign({ w: 1024, h: 512, scale: 6, rgb: true, bg: "#120814", color: "#ffd400" }, opts || {}));
    const mat = new (THREE().MeshStandardMaterial)({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.45 });
    const board = box(16, 8, 0.45, mat, 0, 12.2, 0);
    board.castShadow = false;
    g.add(board);
    g.add(box(16.2, 8.2, 0.2, mats.black, 0, 12.2, -0.28));
    return g;
  };

  G.buildMailbox = function (mats) {
    const g = new (THREE().Group)();
    g.add(box(0.28, 2.2, 0.28, mats.steelDark, 0, 1.1, 0));
    g.add(box(1.1, 0.9, 0.7, mats.gold, 0, 2.4, 0));
    g.add(box(0.2, 0.5, 0.15, mats.ledA, 0.6, 2.4, 0));
    return g;
  };

  G.buildLamp = function (mats) {
    const g = new (THREE().Group)();
    g.add(cyl(0.22, 0.28, 10, 6, mats.steelDark, 0, 5, 0));
    g.add(box(2.4, 0.25, 0.35, mats.steelDark, 0.8, 10.1, 0));
    const bulb = box(1.6, 0.45, 1.0, mats.lamp, 1.6, 9.85, 0);
    bulb.castShadow = false;
    g.add(bulb);
    const poolMat = new (THREE().MeshBasicMaterial)({ color: 0xffd080, transparent: true, opacity: 0.28, depthWrite: false });
    const pool = new (THREE().Mesh)(new (THREE().CircleGeometry)(14, 14), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(1.6, 0.04, 0);
    g.add(pool);
    const coneMat = new (THREE().MeshBasicMaterial)({
      color: 0xffd080, transparent: true, opacity: 0.12, depthWrite: false, side: THREE().DoubleSide,
    });
    const cone = new (THREE().Mesh)(new (THREE().ConeGeometry)(7, 9.2, 10, 1, true), coneMat);
    cone.position.set(1.6, 5.3, 0);
    cone.rotation.x = Math.PI;
    cone.castShadow = false;
    g.add(cone);
    return g;
  };

  G.buildPalm = function (mats) {
    const g = new (THREE().Group)();
    const trunkMat = new (THREE().MeshStandardMaterial)({ color: 0x8a6a3a, roughness: 0.85 });
    g.add(cyl(0.28, 0.55, 11.5, 7, trunkMat, 0, 5.7, 0));
    /* slight lean */
    g.rotation.z = (Math.random() - 0.5) * 0.12;
    const frond = new (THREE().MeshStandardMaterial)({
      color: 0x3aaa40, roughness: 0.7, side: THREE().DoubleSide,
    });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = box(0.35, 0.12, 5.8, frond, 0, 11.4, 2.1, 0.55, a, 0);
      leaf.castShadow = true;
      g.add(leaf);
    }
    /* a few hanging fronds */
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      g.add(box(0.28, 0.1, 4.4, frond, 0, 10.6, 1.4, 0.95, a, 0));
    }
    return g;
  };

  G.buildTree = function (mats) {
    const g = new (THREE().Group)();
    g.add(cyl(0.45, 0.7, 4.2, 6, mats.wood, 0, 2.1, 0));
    const leaf = new (THREE().MeshStandardMaterial)({ color: 0x1c3a14, roughness: 0.85 });
    const s1 = new (THREE().Mesh)(new (THREE().ConeGeometry)(3.2, 5.2, 6), leaf);
    s1.position.y = 6.2; s1.castShadow = true;
    const s2 = new (THREE().Mesh)(new (THREE().ConeGeometry)(2.4, 4.0, 6), leaf);
    s2.position.y = 8.6; s2.castShadow = true;
    g.add(s1, s2);
    return g;
  };

  G.buildHouse = function (mats, seed) {
    const g = new (THREE().Group)();
    const rnd = G.seeded(seed || 1);
    const wallC = [0x6a5a48, 0x4a5a50, 0x7a6a58, 0x3e4a58][(seed || 0) % 4];
    const wall = new (THREE().MeshStandardMaterial)({ color: wallC, roughness: 0.9 });
    const w = 10 + rnd() * 6, d = 8 + rnd() * 5, h = 6 + rnd() * 3;
    g.add(box(w, h, d, wall, 0, h / 2, 0));
    const roof = new (THREE().Mesh)(new (THREE().ConeGeometry)(Math.max(w, d) * 0.78, 3.2, 4), mats.curbBlk);
    roof.position.y = h + 1.5;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    g.add(roof);
    const win = new (THREE().MeshStandardMaterial)({ color: 0xffe8b0, emissive: 0xffc060, emissiveIntensity: 1.35 });
    g.add(box(1.6, 1.6, 0.15, win, -w * 0.22, 3.2, d / 2 + 0.05));
    g.add(box(1.6, 1.6, 0.15, win,  w * 0.22, 3.2, d / 2 + 0.05));
    return g;
  };

  G.buildItemBox = function (mats) {
    const g = new (THREE().Group)();
    const frame = new (THREE().MeshStandardMaterial)({ color: 0xffd400, metalness: 0.6, roughness: 0.3, emissive: 0xffd400, emissiveIntensity: 0.35 });
    const glass = new (THREE().MeshStandardMaterial)({ color: 0x00f0ff, transparent: true, opacity: 0.35, emissive: 0x00f0ff, emissiveIntensity: 0.5, roughness: 0.2 });
    g.add(box(3.2, 3.2, 3.2, glass, 0, 0, 0));
    [[3.3, 0.22, 0.22], [0.22, 3.3, 0.22], [0.22, 0.22, 3.3]].forEach((s, i) => {
      const signs = [-1, 1];
      signs.forEach((a) => signs.forEach((b) => {
        let x = 0, y = 0, z = 0;
        if (i === 0) { y = a * 1.55; z = b * 1.55; }
        if (i === 1) { x = a * 1.55; z = b * 1.55; }
        if (i === 2) { x = a * 1.55; y = b * 1.55; }
        g.add(box(s[0], s[1], s[2], frame, x, y, z));
      }));
    });
    g.add(box(1.2, 1.6, 0.3, mats.toast, 0, 0, 0));
    return g;
  };

  G.buildNametag = function (text, color) {
    const { c, ctx } = G.makeCanvas(256, 64);
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = "rgba(12,10,14,0.45)";
    ctx.fillRect(8, 16, 240, 32);
    G.drawText(ctx, text, 128, 24, color || "#ffffff", 2, "center", false);
    const tx = G.texLinear(c);
    const mat = new (THREE().SpriteMaterial)({ map: tx, transparent: true, depthTest: true, depthWrite: false });
    const spr = new (THREE().Sprite)(mat);
    spr.scale.set(5.5, 1.35, 1);
    spr.position.y = 9.2;
    return spr;
  };

  G.buildMoon = function () {
    const { c, ctx } = G.makeCanvas(256, 256);
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = "#ffd400";
    ctx.beginPath(); ctx.arc(128, 128, 100, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath(); ctx.arc(168, 108, 90, 0, Math.PI * 2); ctx.fill();
    const tx = G.texLinear(c);
    const mat = new (THREE().SpriteMaterial)({ map: tx, transparent: true, depthWrite: false });
    const s = new (THREE().Sprite)(mat);
    s.scale.set(220, 220, 1);
    return s;
  };

  G.buildStudioPad = function (mats) {
    const g = new (THREE().Group)();
    const disc = new (THREE().Mesh)(new (THREE().CylinderGeometry)(18, 18, 0.4, 32), mats.steelDark);
    disc.receiveShadow = true;
    g.add(disc);
    const ring = new (THREE().Mesh)(new (THREE().TorusGeometry)(18, 0.18, 8, 40), mats.gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.25;
    g.add(ring);
    return g;
  };
  G._mdl = {
    box: box, cyl: cyl, watertightHull: watertightHull,
    faceDecal: faceDecal, sideWindow: sideWindow, claddingBand: claddingBand, roofCap: roofCap,
    flushFlare: flushFlare, makeWheels: makeWheels, makeDriver: makeDriver,
    extrudeProfile: extrudeProfile
  };
})(window.TK = window.TK || {});

