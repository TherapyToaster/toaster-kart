/* Cel-shading pass (cartoon overhaul, pass 1).
   Every lit surface becomes a MeshToonMaterial on ONE hard-stepped ramp:
   shadow / mid / lit, nearest-filtered so the band edges are crisp.
   MeshToonMaterial only reads the ramp's red channel, so the colored
   (blue-violet) shadows come from a tinted ambient + the sun's shadow map. */
(function (G) {
  function THREE() { return window.THREE; }
  const INK = 0x161a38; /* dark navy outline */
  G.CEL_INK = INK;

  /* ===== SKY SWITCH (Monday Errands) =====
     "cycle"  = blue day at the green light, shifting to the cel sunset by the final lap
     "day"    = always blue cartoon noon
     "sunset" = always coral cel sunset                                          */
  G.SKY_MODE = "cycle";

  let _ramp = null, _rampK = null;
  /* Karts get their own ramp with a raised shadow floor so the stainless never
     drops to slate: shadow 0.45 / mid 0.72 / lit 1.0 of the key light. */
  G.celRampKart = function () {
    if (_rampK) return _rampK;
    const vals = [115, 115, 115, 115, 184, 184, 255, 255];
    const c = document.createElement("canvas");
    c.width = vals.length; c.height = 1;
    const ctx = c.getContext("2d");
    vals.forEach(function (v, i) { ctx.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; ctx.fillRect(i, 0, 1, 1); });
    const tx = new (THREE().CanvasTexture)(c);
    tx.minFilter = tx.magFilter = THREE().NearestFilter;
    tx.generateMipmaps = false;
    tx.colorSpace = THREE().NoColorSpace;
    _rampK = tx;
    return tx;
  };
  G.celRamp = function () {
    if (_ramp) return _ramp;
    /* coord = dotNL*0.5+0.5 over 8 texels:
       dotNL < 0      -> shadow (0)
       0 .. 0.5       -> mid    (0.5)
       > 0.5          -> lit    (1) */
    const vals = [18, 18, 72, 72, 168, 168, 255, 255];
    const c = document.createElement("canvas");
    c.width = vals.length; c.height = 1;
    const ctx = c.getContext("2d");
    vals.forEach(function (v, i) { ctx.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; ctx.fillRect(i, 0, 1, 1); });
    const tx = new (THREE().CanvasTexture)(c);
    tx.minFilter = tx.magFilter = THREE().NearestFilter;
    tx.generateMipmaps = false;
    tx.colorSpace = THREE().NoColorSpace;
    tx.needsUpdate = true;
    _ramp = tx;
    return tx;
  };

  /* Lights: one warm key sun (bands + crisp shadow) and a tinted flat ambient.
     Fill/key/hemi lights would add extra band edges, so they go dark. */
  const LIGHTS = {
    suburb:    { amb: 0xc8d0f2, ambI: 2.1, sun: 0xfff4dc, sunI: 2.0 },
    graveyard: { amb: 0xd4c4f2, ambI: 2.1, sun: 0xfff0f6, sunI: 1.95 },
    sunset:    { amb: 0xd6c0ec, ambI: 2.05, sun: 0xffe2c0, sunI: 2.0 },
    coast:     { amb: 0xd2e6ff, ambI: 2.15, sun: 0xfff4dc, sunI: 2.05 },
  };
  G.applyCelLights = function (theme) {
    const L = LIGHTS[theme] || LIGHTS.suburb;
    if (G._amb) { G._amb.color.set(L.amb); G._amb.intensity = L.ambI; }
    if (G._hemi) G._hemi.intensity = 0;
    if (G._fill) G._fill.intensity = 0;
    if (G._key) G._key.intensity = 0;
    if (G._sun) {
      G._sun.color.set(L.sun);
      G._sun.intensity = L.sunI;
      if (G._sun.shadow) { G._sun.shadow.radius = 1; G._sun.shadow.bias = -0.0005; G._sun.shadow.normalBias = 0.45; }
    }
  };

  const LIGHT_TYPES = { MeshStandardMaterial: 1, MeshPhysicalMaterial: 1, MeshLambertMaterial: 1, MeshPhongMaterial: 1, MeshToonMaterial: 1 };

  function underSky(m) {
    let o = m;
    while (o) {
      if (o === G._skyRoot || (o.userData && o.userData.noCel)) return true;
      o = o.parent;
    }
    return false;
  }

  function inKart(m) {
    let o = m;
    while (o) {
      if (o.userData && (o.userData.kartId != null || o.userData.isKart)) return true;
      if (o.name && /kart|truck|cybertoaster|driver|skeleton/i.test(o.name)) return true;
      o = o.parent;
    }
    return false;
  }

  function wantsBasicToToon(mat, m) {
    if (mat.userData && mat.userData.keepBasic) return false;
    if (mat.transparent && !(mat.userData && mat.userData.celOK)) return false; /* FX, flames, glass stay unlit */
    if (mat.depthWrite === false) return false;
    if (mat.blending && mat.blending !== THREE().NormalBlending) return false;
    if (mat.alphaTest > 0 && mat.map) return false; /* cutout decals / signage */
    const c = mat.color;
    if (!c) return false;
    const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b);
    /* lamps / LEDs / glowing signage stay unlit */
    if (mx > 0.93 && !mat.map && !mat.vertexColors) return false;
    if (mx > 0.85 && (mx - mn) > 0.7) return false; /* saturated emitter (tail LED) */
    if (mat.map && !inKart(m) && !(mat.userData && mat.userData.celOK)) return false; /* painted walls / signs */
    return true;
  }

  function toToon(src, dropVC, kart) {
    const key = (dropVC ? "_celVC0" : "_celDst") + (kart ? "K" : "");
    if (src.userData && src.userData[key]) return src.userData[key];
    const T = THREE();
    const m = new (T.MeshToonMaterial)({
      color: src.color ? src.color.clone() : new (T.Color)(0xffffff),
      map: src.map || null,
      gradientMap: kart ? G.celRampKart() : G.celRamp(),
      vertexColors: dropVC ? false : !!src.vertexColors,
      transparent: !!src.transparent,
      opacity: src.opacity == null ? 1 : src.opacity,
      alphaTest: src.alphaTest || 0,
      side: src.side,
      fog: src.fog !== false,
      depthWrite: src.depthWrite !== false,
      depthTest: src.depthTest !== false,
      emissive: src.emissive ? src.emissive.clone() : new (T.Color)(0x000000),
      emissiveMap: src.emissiveMap || null,
      emissiveIntensity: src.emissiveIntensity == null ? 1 : src.emissiveIntensity,
    });
    if (src.polygonOffset) {
      m.polygonOffset = true;
      m.polygonOffsetFactor = src.polygonOffsetFactor;
      m.polygonOffsetUnits = src.polygonOffsetUnits;
    }
    /* Metals were tinted by an env map; give them their cool-grey albedo back. */
    if (src.metalness != null && src.metalness > 0.4 && m.color) {
      m.color.lerp(new (T.Color)(0xd4d8e2), 0.35);
    }
    /* karts: small emissive floor so no part of the truck sinks below charcoal */
    if (kart && m.color && m.emissive && m.emissive.getHex() === 0) {
      m.emissive.copy(m.color).multiplyScalar(0.2);
      if (m.map) m.emissiveMap = m.map;
    }
    m.name = (src.name || "") + "#cel";
    m.userData = Object.assign({}, src.userData || {}, { celFrom: src.type });
    src.userData = src.userData || {};
    src.userData[key] = m;
    return m;
  }

  function convert(mat, m) {
    if (!mat || mat.userData && mat.userData.celFrom) return mat;
    if (mat.isShaderMaterial || mat.isPointsMaterial || mat.isSpriteMaterial || mat.isLineBasicMaterial) return mat;
    const kart = inKart(m);
    if (LIGHT_TYPES[mat.type]) {
      if (mat.type === "MeshToonMaterial" && (mat.gradientMap === G.celRamp() || mat.gradientMap === G.celRampKart())) return mat;
      return toToon(mat, false, kart);
    }
    if (mat.isMeshBasicMaterial && wantsBasicToToon(mat, m)) {
      /* truck steel carried baked per-face shading in vertex colors — real light replaces it */
      const dropVC = !!(mat.vertexColors && mat.userData && mat.userData.celSteel);
      return toToon(mat, dropVC, kart);
    }
    return mat;
  }

  G.celify = function (root) {
    if (G.isReal && G.isReal()) return 0;
    if (!root) return 0;
    let n = 0;
    root.traverse(function (m) {
      if (!m.isMesh || m.isInstancedMesh && false) {}
      if (!m.isMesh || m.userData.isOutline || m.userData._celDone) return;
      if (underSky(m)) { m.userData._celDone = true; return; }
      /* karts: no self-shadow speckle across the bed/rails; they still cast */
      if (inKart(m)) m.receiveShadow = false;
      if (Array.isArray(m.material)) {
        m.material = m.material.map(function (x) { return convert(x, m); });
      } else {
        m.material = convert(m.material, m);
      }
      m.userData._celDone = true;
      n += 1;
    });
    return n;
  };

  /* Outline hulls -> one consistent navy */
  G.celInkHulls = function (root) {
    if (G.isReal && G.isReal()) return;
    if (!root) return;
    const col = new (THREE().Color)(INK);
    root.traverse(function (m) {
      if (!m.userData || !m.userData.isOutline || m.userData._celInk) return;
      const mat = m.material;
      if (mat && mat.isShaderMaterial && mat.fragmentShader.indexOf("0.04, 0.04, 0.045") >= 0) {
        mat.fragmentShader = "void main(){ gl_FragColor = vec4(" +
          col.r.toFixed(4) + "," + col.g.toFixed(4) + "," + col.b.toFixed(4) + ", 1.0); }";
        mat.needsUpdate = true;
      }
      m.userData._celInk = true;
    });
  };

  let _tick = 0;
  G.celPass = function (scene, force) {
    if (G.isReal && G.isReal()) return;
    if (!scene) return;
    _tick += 1;
    if (!force && (_tick % 15) !== 1) return;
    G.celify(scene);
    G.celInkHulls(scene);
  };

  /* ---------- cartoon skies: hard-stepped bands, day <-> sunset blend ---------- */
  /* v=0 zenith, 0.5 horizon. Same band count in both so we interpolate band
     COLORS and edges; every band stays a flat fill (crisp cel steps). */
  const SKY_BANDS = {
    day:    [[0.00, "#2486e8"], [0.14, "#2f9af8"], [0.25, "#4ab0ff"], [0.34, "#74c8ff"], [0.41, "#a8e2ff"], [0.46, "#def4ff"], [0.49, "#fff4c0"], [0.56, "#96e06a"]],
    golden: [[0.00, "#3f7ee0"], [0.155, "#5a94ec"], [0.265, "#86aef2"], [0.355, "#c4bce8"], [0.425, "#ffc8a8"], [0.468, "#ffdc96"], [0.495, "#fff0b0"], [0.56, "#9fd87a"]],
    sunset: [[0.00, "#5a4cb8"], [0.16, "#8a5cc8"], [0.27, "#c86ab8"], [0.36, "#f27a98"], [0.425, "#ff9a78"], [0.47, "#ffc070"], [0.50, "#ffe49a"], [0.56, "#9fd87a"]],
    /* Toaster Town: butter-toast morning, warm horizon (fixed, no sunset cycle) */
    town: [[0.00, "#2a8ee8"], [0.14, "#44a6f6"], [0.25, "#6cbcfc"], [0.34, "#9cd4fc"], [0.41, "#cce8f4"], [0.46, "#ffeec0"], [0.49, "#ffd88a"], [0.56, "#8cc850"]],
    /* Prize Floor: neon arcade night (mostly hidden by the ceiling) */
    arcade: [[0.00, "#120828"], [0.14, "#1c0e3a"], [0.25, "#2a1450"], [0.34, "#3a1a68"], [0.41, "#5a2080"], [0.46, "#8a2a9a"], [0.49, "#ff3bd4"], [0.56, "#1a0c30"]],
    graveyard: [[0.00, "#8a5cd0"], [0.18, "#a670dc"], [0.30, "#c784e0"], [0.39, "#ea98d8"], [0.455, "#ffb6d8"], [0.50, "#ffd4e6"], [0.56, "#c08ab8"]],
  };
  function lerpHex(a, b, t) {
    const ca = new (THREE().Color)(a), cb = new (THREE().Color)(b);
    return ca.lerp(cb, t);
  }
  function lerpCss(a, b, t) { return "#" + lerpHex(a, b, t).getHexString(); }
  function skyBandsAt(theme, t) {
    if (theme === "graveyard" || theme === "town" || theme === "arcade") return SKY_BANDS[theme];
    /* day -> golden hour -> sunset (two segments so the middle never goes grey) */
    const a = t < 0.5 ? SKY_BANDS.day : SKY_BANDS.golden;
    const s = t < 0.5 ? SKY_BANDS.golden : SKY_BANDS.sunset;
    const u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    return a.map(function (b, i) { return [b[0] + (s[i][0] - b[0]) * u, lerpCss(b[1], s[i][1], u)]; });
  }
  function paintSky(ctx, W, H, bands) {
    for (let i = 0; i < bands.length; i++) {
      const y0 = Math.floor(bands[i][0] * H);
      const y1 = i + 1 < bands.length ? Math.floor(bands[i + 1][0] * H) : H;
      ctx.fillStyle = bands[i][1];
      ctx.fillRect(0, y0, W, y1 - y0);
    }
  }
  function modeT() { return G.SKY_MODE === "sunset" ? 1 : (G.SKY_MODE === "day" ? 0 : (G._skyT || 0)); }
  G.makeComicSkyTexture = function (theme) {
    const W = 64, H = 512;
    const { c, ctx } = G.makeCanvas(W, H);
    paintSky(ctx, W, H, skyBandsAt(theme, modeT()));
    const tx = G.texLinear(c);
    tx.minFilter = tx.magFilter = THREE().NearestFilter;
    tx.generateMipmaps = false;
    tx.wrapS = THREE().RepeatWrapping;
    tx.wrapT = THREE().ClampToEdgeWrapping;
    tx.colorSpace = THREE().SRGBColorSpace;
    tx.userData = { celSky: true, canvas: c, ctx: ctx };
    return tx;
  };

  /* Puffy outlined cloud: lit top, flat cel shade bottom, thick navy rim. */
  const CLOUD = { day: ["#ffffff", "#c9dcff"], golden: ["#fff8ec", "#f4ccb8"], sunset: ["#fff0e0", "#f6a8b8"], graveyard: ["#fff2f8", "#e9b4dc"],
    town: ["#fffaf0", "#f6d8a8"], arcade: ["#4a2a7a", "#2a1650"] };
  function key3(o, t, i) {
    return t < 0.5 ? lerpHex(o.day[i], o.golden[i], t * 2) : lerpHex(o.golden[i], o.sunset[i], (t - 0.5) * 2);
  }
  G.makeComicCloudTexture = function (theme, variant) {
    const W = 512, H = 256;
    const { c, ctx } = G.makeCanvas(W, H);
    ctx.clearRect(0, 0, W, H);
    const gy = theme === "graveyard";
    const t = modeT();
    const fixed = CLOUD[theme] && (gy || theme === "town" || theme === "arcade") ? CLOUD[theme] : null;
    const fill = fixed ? fixed[0] : "#" + key3(CLOUD, t, 0).getHexString();
    const shade = fixed ? fixed[1] : "#" + key3(CLOUD, t, 1).getHexString();
    const cx = 256, cy = 138;
    const layouts = [
      [[-110, 18, 60, 52], [-50, -14, 74, 70], [30, -34, 82, 78], [104, -2, 66, 60], [150, 26, 46, 40], [-4, 34, 150, 48]],
      [[-126, 22, 52, 44], [-62, -8, 70, 64], [12, -30, 76, 72], [88, -14, 70, 64], [146, 20, 50, 44], [6, 34, 156, 46]],
      [[-96, 14, 62, 54], [-24, -30, 80, 76], [62, -18, 74, 68], [132, 18, 54, 46], [10, 34, 140, 46]],
    ];
    const bumps = layouts[variant % 3];
    function blob(color, inflate, dy) {
      ctx.fillStyle = color;
      ctx.beginPath();
      bumps.forEach(function (b) {
        ctx.moveTo(cx + b[0] + b[2] + inflate, cy + b[1] + (dy || 0));
        ctx.ellipse(cx + b[0], cy + b[1] + (dy || 0), b[2] + inflate, b[3] + inflate, 0, 0, Math.PI * 2);
      });
      ctx.fill("nonzero");
    }
    blob("#161a38", 9, 0);
    blob(shade, 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, cy + 6); ctx.clip();
    blob(fill, 0, -8);
    ctx.restore();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(cx - 30, cy - 60, 14, 8, -0.3, 0, Math.PI * 2); ctx.fill();
    const tx = G.texLinear(c);
    tx.colorSpace = THREE().SRGBColorSpace;
    tx.premultiplyAlpha = false;
    return tx;
  };

  /* Lights / fog per sky state (suburb). */
  const SKY_LIGHT = {
    day:    { amb: 0xc8d0f2, ambI: 2.1, sun: 0xfff4dc, sunI: 2.0, sunH: 118, fog: 0xc8e8ff, clear: 0x8fd0ff },
    golden: { amb: 0xd0ccee, ambI: 2.08, sun: 0xffeac0, sunI: 2.0, sunH: 105, fog: 0xf4dcc8, clear: 0xffc8a8 },
    sunset: { amb: 0xd8bce8, ambI: 2.05, sun: 0xffd6b0, sunI: 2.05, sunH: 92, fog: 0xffc4b0, clear: 0xff9a78 },
  };
  function lk(key, t) {
    const a = t < 0.5 ? SKY_LIGHT.day : SKY_LIGHT.golden, b = t < 0.5 ? SKY_LIGHT.golden : SKY_LIGHT.sunset;
    const u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    return typeof a[key] === "number" && key.indexOf("I") < 0 && key !== "sunH" ? lerpHex(a[key], b[key], u) : a[key] + (b[key] - a[key]) * u;
  }
  let _skyQ = -1, _skyTheme = null;
  /* Fixed cel lighting for the kit tracks (own palettes, not the suburb cycle). */
  const CEL_THEME_LIGHT = {
    town:   { amb: 0xf0e2cc, ambI: 2.1, sun: 0xfff0d0, sunI: 2.0, sunH: 118, fog: 0xffe8c4, clear: 0xffd88a },
    arcade: { amb: 0xc0a8ff, ambI: 2.5, sun: 0xe0d0ff, sunI: 1.7, sunH: 124, fog: 0x2a1848, clear: 0x1a0c30 },
  };
  G.CEL_THEME_LIGHT = CEL_THEME_LIGHT;
  G.applyCelSky = function (theme, t, force) {
    /* Realistic mode has its own lights (applyRealLights). The cel ambient is
       a cool #c8d0f2 at intensity 2.1, which was overwriting those lights every
       frame and turning shadowed rubber navy. */
    if (G.isReal && G.isReal()) return;
    if (theme === "graveyard") { G._sunH = 118; return; }
    const fixedL = CEL_THEME_LIGHT[theme];
    if (fixedL) {
      if (G._amb) { G._amb.color.set(fixedL.amb); G._amb.intensity = fixedL.ambI; }
      if (G._sun) { G._sun.color.set(fixedL.sun); G._sun.intensity = fixedL.sunI; }
      G._sunH = fixedL.sunH;
      if (G.scene && G.scene.fog) G.scene.fog.color.set(fixedL.fog);
      if (G.renderer) G.renderer.setClearColor(fixedL.clear, 1);
      if (!force && theme === _skyTheme) return;
      _skyTheme = theme; _skyQ = -1;
      const fmap = G._skyMesh && G._skyMesh.material && G._skyMesh.material.map;
      if (fmap && fmap.userData && fmap.userData.celSky) {
        paintSky(fmap.userData.ctx, 64, 512, SKY_BANDS[theme]);
        fmap.needsUpdate = true;
      }
      return;
    }
    if (G._amb) { G._amb.color.copy(lk("amb", t)); G._amb.intensity = lk("ambI", t); }
    if (G._sun) { G._sun.color.copy(lk("sun", t)); G._sun.intensity = lk("sunI", t); }
    G._sunH = lk("sunH", t);
    if (G.scene && G.scene.fog) G.scene.fog.color.copy(lk("fog", t));
    if (G.renderer) G.renderer.setClearColor(lk("clear", t), 1);
    /* textures: quantized so we redraw ~48 times across a race, not per frame */
    const q = Math.round(t * 48);
    if (!force && q === _skyQ && theme === _skyTheme) return;
    _skyQ = q; _skyTheme = theme;
    const map = G._skyMesh && G._skyMesh.material && G._skyMesh.material.map;
    if (map && map.userData && map.userData.celSky) {
      paintSky(map.userData.ctx, 64, 512, skyBandsAt(theme, t));
      map.needsUpdate = true;
    }
    if (G._comicClouds) {
      const seen = new Set();
      G._comicClouds.children.forEach(function (m, i) {
        const mat = m.material;
        if (!mat || seen.has(mat)) return;
        seen.add(mat);
        const v = mat.userData.cloudVariant != null ? mat.userData.cloudVariant : (i % 3);
        const old = mat.map;
        mat.map = G.makeComicCloudTexture(theme, v);
        mat.needsUpdate = true;
        if (old && old.dispose) old.dispose();
      });
    }
  };

  /* Race progress -> sky. Full sunset by the start of the final lap (+1/4). */
  G.celSkyTick = function (field, phase) {
    if (G.isReal && G.isReal()) return;
    const theme = G.track && G.track.theme;
    if (theme === "graveyard" || !theme) return;
    let t;
    if (G.SKY_MODE === "day") t = 0;
    else if (G.SKY_MODE === "sunset") t = 1;
    else {
      const p = field && field.player;
      const laps = (G.race && G.race.laps) || 3;
      const n = (G.track && G.track.checks && G.track.checks.length) || 1;
      let prog = 0;
      if (p && phase !== "title" && phase !== "countdown") {
        const idx = (((p.nextCheck || 1) - 1) % n + n) % n;
        prog = (p.laps || 0) + idx / n;
      }
      if (p && p.finished) prog = laps;
      const u = Math.min(1, prog / Math.max(0.5, laps - 0.75));
      const target = u * u * (3 - 2 * u);
      /* ease so checkpoint steps glide instead of popping */
      const now = performance.now();
      const dt = Math.min(0.1, Math.max(0, (now - (G._skyLastMs || now)) / 1000));
      G._skyLastMs = now;
      const cur = G._skyT == null ? target : G._skyT;
      t = (G._skySnap || phase === "title" || phase === "countdown") ? target : cur + (target - cur) * Math.min(1, dt * 0.6);
    }
    G._skyT = t;
    G.applyCelSky(theme, t, false);
  };

  const _buildClouds = G.buildStylizedClouds;
  G.buildStylizedClouds = function (theme) {
    const g = _buildClouds ? _buildClouds(theme) : new (THREE().Group)();
    /* Bigger, chunkier, a little lower so they read as cartoon puffs. */
    g.children.forEach(function (m, i) {
      if (m.material) m.material.userData.cloudVariant = i % 3;
      const s = 2.45 + (i % 3) * 0.4;
      m.scale.set(s, s, 1);
      /* Lift coast clouds above the high-rise deck (~70) so they stay in the sky. */
      m.position.y = 70 + (theme === "coast" ? 90 : 0) + (i % 4) * 22;
      m.lookAt(0, m.position.y * 0.9, 0);
    });
    return g;
  };

  const _pal = G.applyTrackPalette;
  if (G.TRACK_PALETTES) {
    /* fog toward the horizon band so far things fade into the sky, lighter */
    G.TRACK_PALETTES.suburb.fog = 0xc8e8ff; G.TRACK_PALETTES.suburb.fogDensity = 0.00030;
    G.TRACK_PALETTES.suburb.clear = 0x74c8ff;
    G.TRACK_PALETTES.graveyard.fog = 0xf2c4e6; G.TRACK_PALETTES.graveyard.fogDensity = 0.00030;
    G.TRACK_PALETTES.graveyard.clear = 0xea98d8;
    G.TRACK_PALETTES.coast = G.TRACK_PALETTES.coast || {};
    G.TRACK_PALETTES.coast.fog = 0xc8e8ff; G.TRACK_PALETTES.coast.fogDensity = 0.00028;
    G.TRACK_PALETTES.coast.clear = 0x74c8ff;
    G.TRACK_PALETTES.coast.hemiSky = 0xe8f6ff; G.TRACK_PALETTES.coast.hemiGround = 0x8a9a88;
    G.TRACK_PALETTES.coast.amb = 0xeef6ff; G.TRACK_PALETTES.coast.grassTint = 0xffffff;
  }
  G.applyTrackPalette = function (theme) {
    if (G.TRACK_PALETTES && G.TRACK_PALETTES.suburb) {
      const s = G.TRACK_PALETTES.suburb;
      if (G.SKY_MODE === "sunset") { s.fog = 0xffc8b0; s.clear = 0xff9a78; }
      else { s.fog = 0xc8e8ff; s.clear = 0x8fd0ff; }
    }
    if (G.TRACK_PALETTES && G.TRACK_PALETTES.coast) {
      const c = G.TRACK_PALETTES.coast;
      if (G.SKY_MODE === "sunset") { c.fog = 0xffc8b0; c.clear = 0xff9a78; }
      else { c.fog = 0xc8e8ff; c.clear = 0x8fd0ff; }
    }
    if (_pal) _pal(theme);
    if (G.isReal && G.isReal()) {
      if (G.applyRealLights) G.applyRealLights(theme);
      if (G.refreshRealSky) G.refreshRealSky();
    } else {
      G.applyCelLights(theme);
      if (G.scene) G.celPass(G.scene, true);
    }
  };
})(window.TK = window.TK || {});
/* flat cartoon ground textures (no hatch, no cracks) */
(function (G) {
  function THREE() { return window.THREE; }
  G.makeComicGrassTexture = function (theme) {
    const S = 256;
    const { c, ctx } = G.makeCanvas(S, S);
    const gy = theme === "graveyard";
    const co = theme === "coast";
    const tw = theme === "town";
    const rnd = G.seeded(gy ? 77 : co ? 210 : tw ? 314 : 88);
    ctx.fillStyle = gy ? "#7d5aa8" : co ? "#7cc85a" : tw ? "#86c450" : "#58bc44";
    ctx.fillRect(0, 0, S, S);
    /* a few flat lighter tufts, cel style */
    for (let i = 0; i < 26; i++) {
      const x = rnd() * S, y = rnd() * S;
      ctx.fillStyle = gy ? "#8c68b6" : co ? "#8ed868" : tw ? (i % 3 ? "#98d25e" : "#e8d070") : "#68c852";
      ctx.beginPath();
      ctx.ellipse(x, y, 10 + rnd() * 14, 5 + rnd() * 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = THREE().RepeatWrapping;
    tx.colorSpace = THREE().SRGBColorSpace;
    return tx;
  };
  G.makeComicAsphaltTexture = function () {
    const S = 256;
    const { c, ctx } = G.makeCanvas(S, S);
    ctx.fillStyle = "#9a9cac";
    ctx.fillRect(0, 0, S, S);
    const rnd = G.seeded(41);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = rnd() > 0.5 ? "#a0a2b2" : "#9496a6";
      ctx.beginPath();
      ctx.ellipse(rnd() * S, rnd() * S, 6 + rnd() * 10, 3 + rnd() * 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = THREE().RepeatWrapping;
    tx.colorSpace = THREE().SRGBColorSpace;
    return tx;
  };
})(window.TK = window.TK || {});
