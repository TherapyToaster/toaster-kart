/* Procedural PBR textures, sky/environment, water, lights, and terrain dressing
   for the realistic renderer. All original; no copyrighted assets. */
(function (G) {
  function THREE() { return window.THREE; }

  function canvas(w, h) { return G.makeCanvas(w, h); }
  G.maxAniso = function () {
    try {
      if (G.renderer && G.renderer.capabilities && G.renderer.capabilities.getMaxAnisotropy)
        return Math.max(1, G.renderer.capabilities.getMaxAnisotropy());
    } catch (e) {}
    return 8;
  };
  G.applyAniso = function (tx) {
    if (!tx) return tx;
    const T = THREE();
    tx.anisotropy = G.maxAniso();
    tx.generateMipmaps = true;
    tx.minFilter = T.LinearMipmapLinearFilter;
    tx.magFilter = T.LinearFilter;
    tx.needsUpdate = true;
    return tx;
  };
  function tex(c, opts) {
    const T = THREE();
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping;
    tx.colorSpace = (opts && opts.linear) ? T.NoColorSpace : T.SRGBColorSpace;
    G.applyAniso(tx);
    return tx;
  }
  function blurCanvas(src, passes) {
    const w = src.width, h = src.height;
    const a = canvas(w, h), b = canvas(w, h);
    a.ctx.imageSmoothingEnabled = true;
    b.ctx.imageSmoothingEnabled = true;
    a.ctx.drawImage(src, 0, 0);
    let from = a, to = b;
    const n = passes == null ? 2 : passes;
    for (let i = 0; i < n; i++) {
      to.ctx.setTransform(1, 0, 0, 1, 0, 0);
      to.ctx.globalAlpha = 1;
      to.ctx.clearRect(0, 0, w, h);
      to.ctx.drawImage(from.c, 0, 0);
      to.ctx.globalAlpha = 0.5;
      to.ctx.drawImage(from.c, -1, 0);
      to.ctx.drawImage(from.c, 1, 0);
      to.ctx.globalAlpha = 0.35;
      to.ctx.drawImage(from.c, 0, -1);
      to.ctx.drawImage(from.c, 0, 1);
      to.ctx.globalAlpha = 1;
      const s = from; from = to; to = s;
    }
    return from.c;
  }
  function rnd(seed) { return G.seeded ? G.seeded(seed) : Math.random; }

  G.makeRealGrassTexture = function (theme) {
    const S = 512, { c, ctx } = canvas(S, S), r = rnd(theme === "graveyard" ? 91 : theme === "coast" ? 203 : 44);
    const gy = theme === "graveyard", co = theme === "coast";
    /* Warm natural greens (coastal-NC lawn / dune grass), not teal. */
    const base = gy ? [86, 72, 70] : co ? [78, 122, 48] : [72, 118, 44];
    ctx.fillStyle = "rgb(" + base.join(",") + ")";
    ctx.fillRect(0, 0, S, S);
    /* Coarse patches first, then a little blade variation — no 1px noise. */
    for (let i = 0; i < 90; i++) {
      const j = (r() - 0.5) * 22;
      const g = gy
        ? [86 + j, 70 + j * 0.5, 68 + j * 0.4]
        : [base[0] + j * 0.35, base[1] + j * 0.7, base[2] + j * 0.15];
      ctx.fillStyle = "rgba(" + (g[0]|0) + "," + (g[1]|0) + "," + (g[2]|0) + "," + (0.18 + r() * 0.28) + ")";
      ctx.beginPath();
      ctx.ellipse(r() * S, r() * S, 16 + r() * 36, 10 + r() * 22, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 400; i++) {
      const j = (r() - 0.5) * 16;
      ctx.fillStyle = "rgba(" + ((base[0] + j * 0.3)|0) + "," + ((base[1] + j)|0) + "," + ((base[2] + j * 0.15)|0) + "," + (0.16 + r() * 0.22) + ")";
      ctx.fillRect(r() * S, r() * S, 6 + r() * 10, 8 + r() * 14);
    }
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = gy ? "rgba(70,54,50,0.18)" : "rgba(110,92,46,0.16)";
      ctx.beginPath();
      ctx.ellipse(r() * S, r() * S, 20 + r() * 34, 12 + r() * 18, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return tex(blurCanvas(c, 2));
  };

  G.makeRealAsphaltTexture = function () {
    /* Neutral dark grey, low-frequency variation, no 1px grit (that smears at grazing angles). */
    const S = 1024, { c, ctx } = canvas(S, S), r = rnd(17);
    const CELL = 32, cw = (S / CELL) | 0, ch = (S / CELL) | 0;
    const { c: lc, ctx: lctx } = canvas(cw, ch);
    const img = lctx.getImageData(0, 0, cw, ch), d = img.data;
    for (let i = 0; i < cw * ch; i++) {
      const n = (r() - 0.5) * 14;
      const k = i * 4;
      d[k] = 62 + n; d[k + 1] = 62 + n; d[k + 2] = 62 + n * 0.4; d[k + 3] = 255;
    }
    lctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(lc, 0, 0, S, S);
    /* Soft tar seams — wide and low contrast so mips stay clean. */
    ctx.strokeStyle = "rgba(28,28,28,0.16)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(r() * S, 0);
      ctx.quadraticCurveTo(r() * S, S * 0.5, r() * S, S);
      ctx.stroke();
    }
    /* Sparse, soft aggregate (4–7px, low alpha). */
    for (let i = 0; i < 180; i++) {
      const v = 70 + r() * 30;
      ctx.fillStyle = "rgba(" + (v|0) + "," + (v|0) + "," + (v|0) + "," + (0.07 + r() * 0.08) + ")";
      ctx.beginPath();
      ctx.ellipse(r() * S, r() * S, 2 + r() * 4, 1.5 + r() * 3, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return tex(blurCanvas(c, 2));
  };

  G.makeRealSandTexture = function () {
    const S = 512, { c, ctx } = canvas(S, S), r = rnd(31);
    ctx.fillStyle = "#e4d0a0";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = "rgba(" + (200 + r() * 36 | 0) + "," + (176 + r() * 28 | 0) + "," + (120 + r() * 28 | 0) + ",0.22)";
      ctx.beginPath();
      ctx.ellipse(r() * S, r() * S, 18 + r() * 40, 10 + r() * 22, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return tex(blurCanvas(c, 2));
  };

  G.makeRealConcreteTexture = function () {
    const S = 512, { c, ctx } = canvas(S, S), r = rnd(52);
    ctx.fillStyle = "#9c9a94";
    ctx.fillRect(0, 0, S, S);
    const CELL = 16, cw = (S / CELL) | 0, ch = (S / CELL) | 0;
    const { c: lc, ctx: lctx } = canvas(cw, ch);
    const img = lctx.getImageData(0, 0, cw, ch), d = img.data;
    for (let i = 0; i < cw * ch; i++) {
      const n = (r() - 0.5) * 16;
      const k = i * 4;
      d[k] = 156 + n; d[k + 1] = 154 + n; d[k + 2] = 148 + n * 0.5; d[k + 3] = 255;
    }
    lctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(lc, 0, 0, S, S);
    ctx.strokeStyle = "rgba(70,68,64,0.14)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(r() * S, r() * S);
      ctx.lineTo(r() * S, r() * S);
      ctx.stroke();
    }
    return tex(blurCanvas(c, 2));
  };

  G.makeBrushSteelMaps = function () {
    if (G._brushSteelMaps) return G._brushSteelMaps;
    const S = 1024, { c, ctx } = canvas(S, S);
    const r = rnd(9);
    /* Neutral, slightly warm silver — not cool blue. Subtle anisotropic hairlines only. */
    ctx.fillStyle = "#d5d4d1";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) {
      const y = r() * S, h = 1;
      const light = r() > 0.5;
      const a = 0.03 + r() * 0.05;
      ctx.fillStyle = light ? "rgba(255,254,250," + a + ")" : "rgba(96,96,94," + a + ")";
      ctx.fillRect(0, y, S, h);
    }
    /* A few slightly wider, softer bands for anisotropy, still low contrast. */
    for (let i = 0; i < 18; i++) {
      const y = r() * S;
      ctx.fillStyle = "rgba(255,253,248," + (0.025 + r() * 0.03) + ")";
      ctx.fillRect(0, y, S, 2 + r() * 2);
    }
    const albedo = tex(blurCanvas(c, 1));
    albedo.wrapS = albedo.wrapT = THREE().RepeatWrapping;
    /* Almost-flat roughness with faint streaks (avoids blotchy panels). */
    const { c: c2, ctx: ctx2 } = canvas(S, S);
    ctx2.fillStyle = "#5c5c5c";
    ctx2.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) {
      ctx2.fillStyle = "rgba(255,255,255," + (0.04 + r() * 0.05) + ")";
      ctx2.fillRect(0, r() * S, S, 1);
    }
    const rough = tex(blurCanvas(c2, 1), { linear: true });
    rough.wrapS = rough.wrapT = THREE().RepeatWrapping;
    G._brushSteelMaps = { map: albedo, roughnessMap: rough };
    return G._brushSteelMaps;
  };

  G.makeContactShadowTex = function () {
    if (G._contactShadowTex) return G._contactShadowTex;
    const S = 256, { c, ctx } = canvas(S, S);
    const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 8, S * 0.5, S * 0.5, S * 0.48);
    g.addColorStop(0, "rgba(0,0,0,0.92)");
    g.addColorStop(0.28, "rgba(0,0,0,0.55)");
    g.addColorStop(0.62, "rgba(0,0,0,0.16)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = THREE().ClampToEdgeWrapping;
    tx.colorSpace = THREE().NoColorSpace;
    G._contactShadowTex = tx;
    return tx;
  };

  /* Smooth sky (not cel bands) with a sun disc and soft clouds. */
  G.makeRealSkyTexture = function (theme, tod) {
    const W = 1024, H = 512, { c, ctx } = canvas(W, H);
    tod = tod || G.timeOfDay || "day";
    const gy = theme === "graveyard";
    let zen, mid, hor, ground;
    if (tod === "night") {
      zen = gy ? "#141028" : "#0b1228"; mid = gy ? "#2a1848" : "#162448"; hor = "#3a2a40"; ground = "#1a1c18";
    } else if (tod === "dusk") {
      zen = gy ? "#3a2068" : "#2a3a78"; mid = "#c06070"; hor = "#ffb070"; ground = "#3a4030";
    } else if (gy) {
      zen = "#5a48a0"; mid = "#c090d0"; hor = "#f0d0e0"; ground = "#4a3850";
    } else {
      /* Sunny coastal-NC afternoon: deeper blue zenith, warm hazy horizon. */
      zen = "#2f68b8"; mid = "#6e9fd0"; hor = "#dfe6ec"; ground = "#8a9488";
    }
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, zen);
    g.addColorStop(0.28, mid);
    g.addColorStop(0.46, mid);
    g.addColorStop(0.54, hor);
    g.addColorStop(0.58, hor);
    g.addColorStop(1, ground);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    /* sun / moon — warm glow, small disc, no huge white orb */
    const sx = tod === "dusk" ? W * 0.72 : W * 0.58, sy = tod === "night" ? H * 0.22 : (tod === "dusk" ? H * 0.44 : H * 0.36);
    const sunCol = tod === "night" ? "rgba(230,230,255,0.85)" : tod === "dusk" ? "rgba(255,190,100,1)" : "rgba(255,244,214,1)";
    const glowR = tod === "dusk" ? 90 : 70;
    const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, glowR);
    glow.addColorStop(0, sunCol);
    glow.addColorStop(0.12, tod === "dusk" ? "rgba(255,170,80,0.55)" : "rgba(255,236,180,0.40)");
    glow.addColorStop(0.35, tod === "dusk" ? "rgba(255,140,60,0.16)" : "rgba(255,220,150,0.12)");
    glow.addColorStop(1, "rgba(255,220,150,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.beginPath();
    ctx.fillStyle = tod === "night" ? "#e8e8ff" : "#fff6d4";
    ctx.arc(sx, sy, tod === "night" ? 10 : 9, 0, Math.PI * 2);
    ctx.fill();
    /* Soft volumetric-looking cumulus. Mid-sky only (avoid pole/orb distortion). */
    if (tod !== "night") {
      const r = rnd(theme === "coast" ? 71 : 55);
      const dusk = tod === "dusk";
      function puff(x, y, rx, ry, a) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
        const col = dusk ? "255,220,200" : "255,255,252";
        g.addColorStop(0, "rgba(" + col + "," + a + ")");
        g.addColorStop(0.55, "rgba(" + col + "," + (a * 0.45).toFixed(3) + ")");
        g.addColorStop(1, "rgba(" + col + ",0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 7; i++) {
        const cx = (0.06 + r() * 0.88) * W;
        const cy = H * (0.26 + r() * 0.16);
        const scale = 0.7 + r() * 0.7;
        const a = (dusk ? 0.28 : 0.42) * (0.75 + r() * 0.35);
        puff(cx, cy, 70 * scale, 22 * scale, a);
        puff(cx - 36 * scale, cy + 6 * scale, 48 * scale, 16 * scale, a * 0.85);
        puff(cx + 40 * scale, cy + 4 * scale, 52 * scale, 17 * scale, a * 0.8);
        puff(cx + 8 * scale, cy - 10 * scale, 38 * scale, 14 * scale, a * 0.7);
      }
    } else {
      /* a few stars */
      const r = rnd(3);
      for (let i = 0; i < 80; i++) {
        ctx.fillStyle = "rgba(255,255,255," + (0.35 + r() * 0.6) + ")";
        ctx.fillRect(r() * W, r() * H * 0.45, 1 + r() * 1.5, 1 + r() * 1.5);
      }
    }
    const tx = G.texLinear(c);
    tx.colorSpace = THREE().SRGBColorSpace;
    tx.wrapS = THREE().ClampToEdgeWrapping;
    tx.wrapT = THREE().ClampToEdgeWrapping;
    return tx;
  };

  G.makeSkyEnv = function (renderer, theme, tod) {
    const T = THREE();
    const pmrem = new (T.PMREMGenerator)(renderer);
    const sc = new (T.Scene)();
    const skyTex = G.makeRealSkyTexture(theme, tod);
    const dome = new (T.Mesh)(
      new (T.SphereGeometry)(40, 32, 20),
      new (T.MeshBasicMaterial)({ map: skyTex, side: T.BackSide, depthWrite: false, fog: false })
    );
    sc.add(dome);
    const hemiI = (tod === "night") ? 0.25 : (tod === "dusk") ? 0.7 : 0.9;
    sc.add(new (T.HemisphereLight)(tod === "night" ? 0x8899cc : tod === "dusk" ? 0xffd0a0 : 0xf0f4fa, 0x77777a, hemiI));
    const sun = new (T.DirectionalLight)(tod === "dusk" ? 0xffc080 : 0xfff6ea, tod === "night" ? 0.15 : 1.35);
    sun.position.set(12, tod === "dusk" ? 6 : 16, 8);
    sc.add(sun);
    const ground = new (T.Mesh)(
      new (T.CircleGeometry)(40, 24),
      /* TKS: sunlit pale-concrete ground so metals do not mirror a dark olive floor */
      new (T.MeshStandardMaterial)({ color: tod === "night" ? 0x2a2a34 : 0xb2b4b5, roughness: 1, metalness: 0 })
    );
    ground.rotation.x = -Math.PI / 2;
    sc.add(ground);
    const env = pmrem.fromScene(sc, 0.04).texture;
    pmrem.dispose();
    return env;
  };

  const WATER_VERT = [
    "varying vec2 vUv; varying vec3 vWorld; varying vec3 vN;",
    "uniform float time;",
    "void main(){",
    "  vUv = uv;",
    "  vec3 p = position;",
    "  p.y += sin(position.x * 0.031 + position.z * 0.027 + time * 0.45) * 0.12 + sin(position.x * 0.017 - position.z * 0.023 + time * 0.3) * 0.08;",
    "  vec4 wp = modelMatrix * vec4(p, 1.0);",
    "  vWorld = wp.xyz;",
    "  vN = normalize(mat3(modelMatrix) * normal);",
    "  gl_Position = projectionMatrix * viewMatrix * wp;",
    "}"
  ].join("\n");
  const WATER_FRAG = [
    "uniform float time; uniform vec3 deep; uniform vec3 shallow; uniform vec3 skyCol;",
    "uniform vec3 sunDir; uniform sampler2D envMap; uniform float hasEnv;",
    "varying vec2 vUv; varying vec3 vWorld; varying vec3 vN;",
    "vec3 envSample(vec3 d){",
    "  if (hasEnv < 0.5) return skyCol;",
    "  vec3 v = normalize(d);",
    "  vec2 uv = vec2(atan(v.z, v.x) * 0.15915 + 0.5, 1.0 - (asin(clamp(v.y,-1.0,1.0)) * 0.31831 + 0.5));",
    "  return texture2D(envMap, uv).rgb;",
    "}",
    "float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }",
    "float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);",
    "  return mix(mix(hash21(i),hash21(i+vec2(1.0,0.0)),f.x), mix(hash21(i+vec2(0.0,1.0)),hash21(i+vec2(1.0,1.0)),f.x), f.y); }",
    "float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<4;i++){ v+=a*vnoise(p); p=p*2.07+13.0; a*=0.5;} return v; }",
    "float bayer4(vec2 p){ vec2 i=mod(floor(p),4.0); float x=i.x+i.y*4.0; float m=0.0;",
    "  if(x==0.0)m=0.0; else if(x==1.0)m=8.0; else if(x==2.0)m=2.0; else if(x==3.0)m=10.0;",
    "  else if(x==4.0)m=12.0; else if(x==5.0)m=4.0; else if(x==6.0)m=14.0; else if(x==7.0)m=6.0;",
    "  else if(x==8.0)m=3.0; else if(x==9.0)m=11.0; else if(x==10.0)m=1.0; else if(x==11.0)m=9.0;",
    "  else if(x==12.0)m=15.0; else if(x==13.0)m=7.0; else if(x==14.0)m=13.0; else m=5.0;",
    "  return m/16.0; }",
    "void main(){",
    "  vec2 wp = vWorld.xz * 0.018;",
    "  float n = fbm(wp + vec2(time * 0.03, time * 0.02));",
    "  n += 0.35 * fbm(wp * 2.3 + vec2(-time * 0.04, time * 0.015));",
    "  vec3 N = normalize(vN + vec3((n - 0.7) * 0.22, 0.0, (n - 0.65) * 0.18));",
    "  vec3 V = normalize(cameraPosition - vWorld);",
    "  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.2);",
    "  vec3 R = reflect(-V, N);",
    "  vec3 refl = envSample(R);",
    "  vec3 col = mix(deep, shallow, fres * 0.5 + 0.1);",
    "  col = mix(col, refl, 0.14 + fres * 0.36);",
    "  float spec = pow(max(0.0, dot(N, normalize(sunDir + V))), 110.0);",
    "  col += vec3(1.0, 0.96, 0.84) * spec * 0.5;",
    "  float foam = smoothstep(0.72, 0.92, n) * 0.18;",
    "  col = mix(col, vec3(0.90, 0.92, 0.88), foam);",
    "  col += (bayer4(gl_FragCoord.xy) - 0.5) / 255.0 * 1.6;",
    "  gl_FragColor = vec4(col, 0.94);",
    "}"
  ].join("\n");

  G.makeOceanMaterial = function (kind) {
    const T = THREE();
    const deep = kind === "ocean" ? 0x0c3e52 : 0x134858;
    const shallow = kind === "ocean" ? 0x2a6e78 : 0x2e7478;
    const mat = new (T.ShaderMaterial)({
      uniforms: {
        time: { value: 0 },
        deep: { value: new (T.Color)(deep) },
        shallow: { value: new (T.Color)(shallow) },
        skyCol: { value: new (T.Color)(0xc8d4e0) },
        sunDir: { value: new (T.Vector3)(0.3, 0.8, 0.4) },
        envMap: { value: null },
        hasEnv: { value: 0 },
      },
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      fog: false,
      toneMapped: true,
    });
    mat.userData.water = kind || "sound";
    mat.userData.keepBasic = true;
    G._waterMats = G._waterMats || [];
    G._waterMats.push(mat);
    return mat;
  };

  G.tickWater = function (t) {
    if (!G._waterMats) return;
    for (let i = 0; i < G._waterMats.length; i++) {
      const u = G._waterMats[i].uniforms;
      if (u && u.time) u.time.value = t;
      const sky2d = G._skyMesh && G._skyMesh.material && G._skyMesh.material.map;
      if (u && u.envMap) u.envMap.value = sky2d || null;
      if (u && u.hasEnv) u.hasEnv.value = sky2d ? 1 : 0;
      if (u && u.sunDir && G._sun) {
        const p = G._sun.position;
        u.sunDir.value.set(p.x, p.y, p.z).normalize();
      }
    }
  };

  const TOD = {
    /* TKS3: neutral daylight (was cream/golden): white sun, cool sky fill, grey-blue haze. */
    day:   { amb: 0xf4f6fa, ambI: 0.5, hemiSky: 0xe8eff8, hemiGnd: 0x8a8984, hemiI: 1.05, sun: 0xfff6e6, sunI: 4.8, fill: 0xdfe8f6, fillI: 0.5, exp: 1.04, fog: 0xc9d3dc },
    dusk:  { amb: 0xffc8a0, ambI: 0.2, hemiSky: 0xffb080, hemiGnd: 0x4a3028, hemiI: 0.6, sun: 0xff9a50, sunI: 2.8, fill: 0x4060a0, fillI: 0.45, exp: 0.88, fog: 0x8a6860 },
    /* TKS3: readable moonlit night (road and props visible, still dark). */
    night: { amb: 0x34456e, ambI: 0.3, hemiSky: 0x4a60a0, hemiGnd: 0x1c1c26, hemiI: 1.15, sun: 0xb8c8ff, sunI: 1.7, fill: 0x2a4aa8, fillI: 0.4, exp: 1.0, fog: 0x161c2a },
  };

  G.applyRealLights = function (theme) {
    const T = THREE();
    const tod = G.timeOfDay || "day";
    const kitL = G.KIT_THEMES && G.KIT_THEMES[theme] && G.KIT_THEMES[theme].lights;
    const L = Object.assign({}, TOD[tod] || TOD.day, kitL || {});
    if (G._amb) { G._amb.color.set(L.amb); G._amb.intensity = L.ambI; }
    if (G._hemi) { G._hemi.color.set(L.hemiSky); G._hemi.groundColor.set(L.hemiGnd); G._hemi.intensity = L.hemiI; }
    if (G._fill) { G._fill.color.set(L.fill); G._fill.intensity = L.fillI; }
    if (G._key) { G._key.intensity = tod === "night" ? 0.05 : 0.15; }
    if (G._sun) {
      G._sun.color.set(L.sun);
      G._sun.intensity = theme === "graveyard" ? L.sunI * 0.85 : L.sunI;
      if (G._sun.shadow) {
        G._sun.shadow.radius = (G.quality === "low") ? 2.5 : 4.5;
        G._sun.shadow.bias = -0.00055;
        G._sun.shadow.normalBias = 0.3;
      }
    }
    if (G.renderer) {
      G.renderer.toneMapping = T.ACESFilmicToneMapping;
      G.renderer.toneMappingExposure = L.exp;
      G.renderer.shadowMap.enabled = true;
      G.renderer.shadowMap.type = T.PCFSoftShadowMap;
      G.renderer.setClearColor(L.fog, 1);
    }
    if (G.scene) {
      if (!G.scene.fog || !G.scene.fog.isFog) G.scene.fog = new (T.Fog)(L.fog, 700, 3800);
      else { G.scene.fog.color.set(L.fog); G.scene.fog.near = tod === "night" ? 420 : 700; G.scene.fog.far = tod === "night" ? 2000 : 3800; }
    }
    G._sunH = tod === "dusk" ? 55 : tod === "night" ? 80 : 130;
  };

  G.setTimeOfDay = function (tod) {
    G.timeOfDay = (tod === "dusk" || tod === "night") ? tod : "day";
    if (G.isReal && G.isReal()) {
      if (G.applyRealLights) G.applyRealLights(G.track && G.track.theme);
      if (G.refreshRealSky) G.refreshRealSky();
    }
    return G.timeOfDay;
  };

  G.refreshRealSky = function () {
    const theme = (G.track && G.track.theme) || "suburb";
    const tod = G.timeOfDay || "day";
    if (G._skyMesh) {
      if (G.makeRealSkyMaterial) {
        const mat = G.makeRealSkyMaterial(tod);
        if (G._skyMesh.material && G._skyMesh.material.dispose) G._skyMesh.material.dispose();
        G._skyMesh.material = mat;
      } else {
        const tx = G.makeRealSkyTexture(theme, tod);
        if (G._skyMesh.material.map && G._skyMesh.material.map.dispose) G._skyMesh.material.map.dispose();
        G._skyMesh.material.map = tx;
        G._skyMesh.material.needsUpdate = true;
      }
    }
    if (G._skyStars) G._skyStars.visible = tod === "night";
    /* TKS3: the sky shader draws the moon/sun disc; the flat quad showed as white slivers */
    if (G._moon) G._moon.visible = false;
    if (G._comicClouds) G._comicClouds.visible = false;
    if (G.renderer) {
      const env = G.makeSkyEnv(G.renderer, theme, tod);
      G.envMap = env;
      if (G.scene) G.scene.environment = env;
      if (G.mats && G.setMaterialEnv) G.setMaterialEnv(G.mats, env);
    }
    if (G.applyHeroSteelEnv) G.applyHeroSteelEnv();
  };

  G.makeGrassBladeTex = function () {
    if (G._grassBladeTex) return G._grassBladeTex;
    const { c, ctx } = canvas(32, 64);
    ctx.clearRect(0, 0, 32, 64);
    ctx.fillStyle = "#3d8a32";
    ctx.beginPath();
    ctx.moveTo(16, 2);
    ctx.quadraticCurveTo(24, 32, 18, 64);
    ctx.lineTo(14, 64);
    ctx.quadraticCurveTo(8, 32, 16, 2);
    ctx.fill();
    ctx.fillStyle = "rgba(180,220,90,0.5)";
    ctx.fillRect(15, 6, 2, 50);
    const tx = G.texLinear(c);
    tx.colorSpace = THREE().SRGBColorSpace;
    G._grassBladeTex = tx;
    return tx;
  };

  G.scatterRealGrass = function (root, track) {
    if (!root || !track || !G.isReal || !G.isReal()) return;
    const T = THREE();
    const high = G.quality !== "low";
    const N = high ? 700 : 0;
    const geo = new (T.PlaneGeometry)(1.1, 2.2);
    const mat = new (T.MeshStandardMaterial)({
      map: G.makeGrassBladeTex(), color: 0xffffff, roughness: 0.85, metalness: 0,
      transparent: true, alphaTest: 0.35, side: T.DoubleSide, depthWrite: false,
    });
    mat.userData.noOutline = true;
    const mesh = new (T.InstancedMesh)(geo, mat, N);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.userData.realOnly = true;
    mesh.userData.noOutline = true;
    const dummy = new (T.Object3D)();
    const path = track.path || [];
    const half = (track.roadW || 88) * 0.5;
    let placed = 0, guard = 0;
    const typWater = (track.TYPE && track.TYPE.WATER) || 5;
    while (placed < N && guard < N * 8) {
      guard++;
      if (!path.length) break;
      const p = path[(Math.random() * path.length) | 0];
      const nx = -p.dy, ny = p.dx;
      const side = Math.random() < 0.5 ? 1 : -1;
      const dist = half + 8 + Math.random() * 70;
      const x = p.x + nx * side * dist + (Math.random() - 0.5) * 10;
      const z = p.y + ny * side * dist + (Math.random() - 0.5) * 10;
      if (track.onRoad && track.onRoad(x, z)) continue;
      if (track.typAt && track.typAt(x, z) === typWater) continue;
      const y = track.heightAt ? track.heightAt(x, z) : 0;
      dummy.position.set(x, y + 1.0, z);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.15);
      const s = 0.7 + Math.random() * 1.1;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed++, dummy.matrix);
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    root.add(mesh);
    G._realGrass = mesh;
  };

  G.dressRealCoast = function (grp, Tck) {
    if (!grp || !G.isReal || !G.isReal()) return;
    grp.traverse(function (m) {
      if (m.isPoints) {
        m.visible = false;
        m.userData.celOnly = true;
        return;
      }
      if (!m.isMesh || !m.material) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach(function (mat) {
        if (!mat) return;
        if (mat.userData && (mat.userData.water || mat.userData.ocean)) {
          m.material = G.makeOceanMaterial(mat.userData.water === "ocean" || mat.userData.ocean ? "ocean" : "sound");
          m.receiveShadow = false;
          m.castShadow = false;
        }
        if (mat.color && !mat.map && mat.type === "MeshToonMaterial" || (mat.isMeshStandardMaterial && mat.userData && mat.userData.flower)) {
          const hex = mat.color.getHex();
          if (hex === 0xff7aa8 || hex === 0xffef7a || hex === 0x7ad0ff || hex === 0xff9a4a) {
            mat.color.set(hex === 0xffef7a ? 0x7ab050 : 0x3d7a32);
            if (mat.roughness == null && mat.isMeshStandardMaterial) mat.roughness = 0.85;
          }
        }
      });
    });
    if (G._tideSparkle) { G._tideSparkle.visible = false; G._tideSparkle.userData.celOnly = true; }
    if (G._sparkles) { G._sparkles.visible = false; }
  };
})(window.TK = window.TK || {});
