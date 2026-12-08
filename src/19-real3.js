/* real3: sky shader (dithered, no banding), road material, water v2,
   prop textures, soft smoke sprite. All original. */
(function (G) {
  function THREE() { return window.THREE; }
  function canvas(w, h) { return G.makeCanvas(w, h); }

  function bayerFn() {
    return [
      "float bayer4(vec2 p){",
      "  vec2 i = mod(floor(p), 4.0);",
      "  float x = i.x + i.y * 4.0;",
      "  float v = 0.0;",
      "  if (x < 8.0) {",
      "    if (x < 4.0) v = x == 0.0 ? 0.0 : x == 1.0 ? 8.0 : x == 2.0 ? 2.0 : 10.0;",
      "    else v = x == 4.0 ? 12.0 : x == 5.0 ? 4.0 : x == 6.0 ? 14.0 : 6.0;",
      "  } else {",
      "    if (x < 12.0) v = x == 8.0 ? 3.0 : x == 9.0 ? 11.0 : x == 10.0 ? 1.0 : 9.0;",
      "    else v = x == 12.0 ? 15.0 : x == 13.0 ? 7.0 : x == 14.0 ? 13.0 : 5.0;",
      "  }",
      "  return v / 16.0;",
      "}",
    ].join("\n");
  }

  function noiseFn() {
    return [
      "float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
      "float vnoise(vec2 p){",
      "  vec2 i = floor(p), f = fract(p);",
      "  f = f * f * (3.0 - 2.0 * f);",
      "  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));",
      "  float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));",
      "  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);",
      "}",
      "float fbm(vec2 p){",
      "  float v = 0.0, a = 0.5;",
      "  for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }",
      "  return v;",
      "}",
    ].join("\n");
  }

  G.makeRealSkyMaterial = function (tod) {
    const T = THREE();
    tod = tod || G.timeOfDay || "day";
    const pal = {
      day:   { zen: 0x2f72c4, mid: 0x6ea2d4, hor: 0xd6e0e8, gnd: 0xc8cdd0, sun: 0xfff4dc, sunDir: [0.35, 0.62, 0.45] },
      dusk:  { zen: 0x2a3a78, mid: 0xc06070, hor: 0xffb070, gnd: 0x3a4030, sun: 0xffb060, sunDir: [0.72, 0.22, 0.35] },
      night: { zen: 0x0b1228, mid: 0x162448, hor: 0x3a2a40, gnd: 0x1a1c18, sun: 0xe8e8ff, sunDir: [0.3, 0.7, 0.2] },
    }[tod] || { zen: 0x3a7cc8, mid: 0x7eadd8, hor: 0xefe6d0, gnd: 0x8a9460, sun: 0xfff1c8, sunDir: [0.35, 0.62, 0.45] };
    const uniforms = {
      zenith: { value: new T.Color(pal.zen) },
      mid: { value: new T.Color(pal.mid) },
      horizon: { value: new T.Color(pal.hor) },
      groundCol: { value: new T.Color(pal.gnd) },
      sunColor: { value: new T.Color(pal.sun) },
      sunDir: { value: new T.Vector3(pal.sunDir[0], pal.sunDir[1], pal.sunDir[2]).normalize() },
      time: { value: 0 },
      cloudAmt: { value: tod === "night" ? 0.0 : tod === "dusk" ? 0.55 : 0.7 },
      isNight: { value: tod === "night" ? 1 : 0 },
    };
    const mat = new T.ShaderMaterial({
      uniforms: uniforms,
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: true,
      vertexShader: [
        "varying vec3 vDir;",
        "void main(){",
        "  vDir = normalize(position);",
        "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
        "  gl_Position = projectionMatrix * mv;",
        "  gl_Position.z = gl_Position.w * 0.999;",
        "}",
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 zenith, mid, horizon, groundCol, sunColor, sunDir;",
        "uniform float time, cloudAmt, isNight;",
        "varying vec3 vDir;",
        bayerFn(),
        noiseFn(),
        "void main(){",
        "  vec3 d = normalize(vDir);",
        "  float h = d.y;",
        "  vec3 col;",
        "  /* Smooth analytic gradient — no discrete canvas stops, no rings. */",
        "  float hz = smoothstep(-0.08, 0.04, h);",
        "  float midt = smoothstep(0.04, 0.28, h);",
        "  float zen = smoothstep(0.28, 0.95, h);",
        "  col = mix(groundCol, horizon, hz);",
        "  col = mix(col, mid, midt);",
        "  col = mix(col, zenith, zen);",
        "  float mu = max(0.0, dot(d, normalize(sunDir)));",
        "  col += sunColor * (pow(mu, 280.0) * 1.2 + pow(mu, 16.0) * 0.16 + pow(mu, 6.0) * 0.04);",
        "  if (cloudAmt > 0.01 && h > 0.02) {",
        "    float az = atan(d.z, d.x);",
        "    vec2 cuv = vec2(az * 1.2, h * 4.2);",
        "    float n = fbm(cuv + vec2(time * 0.008, 0.0));",
        "    n = n * 0.7 + fbm(cuv * 2.1 + 13.0) * 0.3;",
        "    float mask = smoothstep(0.06, 0.18, h) * smoothstep(0.85, 0.45, h);",
        "    float cld = smoothstep(0.50, 0.72, n) * mask * cloudAmt;",
        "    /* TKS3: shaded cloud bellies so the cumulus has volume, not flat white smears */",
        "    float shade = smoothstep(0.50, 0.80, fbm(cuv * 1.6 + vec2(3.1, -1.7)));",
        "    vec3 ccol = mix(vec3(1.0, 0.99, 0.97), sunColor, 0.10 + (1.0 - h) * 0.12);",
        "    ccol = mix(ccol, ccol * vec3(0.78, 0.82, 0.88), shade * 0.55 * (1.0 - isNight));",
        "    col = mix(col, ccol, cld);",
        "  }",
        "  if (isNight > 0.5) col += sunColor * smoothstep(0.99900, 0.99935, mu) * 0.95;",
        "  if (isNight > 0.5 && h > 0.15) {",
        "    float st = step(0.996, hash21(floor(d.xz * 80.0)));",
        "    col += vec3(st);",
        "  }",
        "  col += (bayer4(gl_FragCoord.xy) - 0.5) / 255.0 * 1.8;",
        "  gl_FragColor = vec4(col, 1.0);",
        "}",
      ].join("\n"),
    });
    mat.userData.keepBasic = true;
    mat.userData.realSky = true;
    G._skyMat = mat;
    return mat;
  };

  G.tickRealSky = function (t) {
    if (G._skyMat && G._skyMat.uniforms && G._skyMat.uniforms.time)
      G._skyMat.uniforms.time.value = t;
  };

  G.makeRealRoadMaterial = function () {
    const T = THREE();
    const mat = new T.MeshStandardMaterial({
      color: 0x4a4740,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.12,
      dithering: true,
    });
    mat.onBeforeCompile = function (shader) {
      shader.vertexShader = "varying vec2 vRoadUv;\nvarying float vRoadDist;\nvarying vec2 vRoadW;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <fog_vertex>",
        "#include <fog_vertex>\n vRoadUv = uv;\n vRoadDist = length(mvPosition.xyz);\n vRoadW = (modelMatrix * vec4(transformed, 1.0)).xz;"
      );
      shader.fragmentShader = "varying vec2 vRoadUv;\nvarying float vRoadDist;\nvarying vec2 vRoadW;\n" + noiseFn() + "\n" + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        [
          "#include <color_fragment>",
          "diffuseColor.rgb = vec3(0.285, 0.284, 0.276);",
          "float rdist = vRoadDist;",
          "/* TKS3: world-space asphalt life: resurfaced patches, darker tire lanes, tar snakes. */",
          "float macro = vnoise(vRoadW * 0.011) * 0.65 + vnoise(vRoadW * 0.037 + 7.0) * 0.35;",
          "diffuseColor.rgb *= 0.9 + macro * 0.2;",
          "float patchN = vnoise(vRoadW * 0.006 + 31.0);",
          "float patchM = smoothstep(0.70, 0.72, patchN);",
          "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.155, 0.155, 0.152), patchM * 0.85);",
          "float lanes = (1.0 - smoothstep(0.03, 0.09, abs(vRoadUv.x - 0.31))) + (1.0 - smoothstep(0.03, 0.09, abs(vRoadUv.x - 0.69)));",
          "diffuseColor.rgb *= 1.0 - lanes * 0.10;",
          "float tarN = vnoise(vRoadW * vec2(0.045, 0.06) + 3.0);",
          "float tar = (1.0 - smoothstep(0.0, 0.006, abs(tarN - 0.5))) * smoothstep(90.0, 20.0, vRoadDist);",
          "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.12, 0.125), tar * 0.45);",
          "float close = smoothstep(55.0, 10.0, rdist);",
          "float midF = smoothstep(220.0, 40.0, rdist);",
          "float u = vRoadUv.x, v = vRoadUv.y;",
          "float dash = step(0.42, fract(v * 0.09));",
          "float center = (1.0 - smoothstep(0.005, 0.012, abs(u - 0.5))) * dash;",
          "float edgeL = 1.0 - smoothstep(0.004, 0.014, abs(u - 0.11));",
          "float edgeR = 1.0 - smoothstep(0.004, 0.014, abs(u - 0.89));",
          "float wear = 0.75 + 0.25 * fract(sin(v * 2.7) * 43758.0);",
          "float mark = max(center, max(edgeL, edgeR) * 0.9) * wear;",
          "vec3 paint = vec3(0.82, 0.78, 0.62);",
          "diffuseColor.rgb = mix(diffuseColor.rgb, paint, mark * (0.2 + 0.7 * midF));",
          "float grain = fract(sin(dot(vec2(u * 40.0, v * 0.35), vec2(12.9898, 78.233))) * 43758.5453);",
          "diffuseColor.rgb *= 1.0 - close * 0.035 * (grain - 0.5);",
        ].join("\n")
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        [
          "#include <roughnessmap_fragment>",
          "float cl2 = smoothstep(40.0, 8.0, vRoadDist);",
          "roughnessFactor = clamp(roughnessFactor + cl2 * 0.04 * (fract(sin(dot(vRoadUv, vec2(41.2, 9.1))) * 90314.0) - 0.5), 0.05, 1.0);",
          "/* polished tire lanes and fresh tar catch a soft sheen */",
          "float lanesR = (1.0 - smoothstep(0.03, 0.09, abs(vRoadUv.x - 0.31))) + (1.0 - smoothstep(0.03, 0.09, abs(vRoadUv.x - 0.69)));",
          "roughnessFactor = clamp(roughnessFactor - lanesR * 0.16 - tar * 0.35, 0.35, 1.0);",
        ].join("\n")
      );
    };
    mat.customProgramCacheKey = function () { return "real3-road-v2"; };
    return mat;
  };

  G.makeSmokeSpriteTex = function () {
    if (G._smokeSpriteTex) return G._smokeSpriteTex;
    const S = 256, { c, ctx } = canvas(S, S);
    ctx.clearRect(0, 0, S, S);
    const g = ctx.createRadialGradient(S * 0.5, S * 0.48, 8, S * 0.5, S * 0.5, S * 0.48);
    g.addColorStop(0, "rgba(230,226,218,0.95)");
    g.addColorStop(0.25, "rgba(210,206,198,0.7)");
    g.addColorStop(0.55, "rgba(180,176,168,0.32)");
    g.addColorStop(1, "rgba(160,156,148,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = THREE().ClampToEdgeWrapping;
    G._smokeSpriteTex = tx;
    return tx;
  };

  G.makeSandPuffTex = function () {
    if (G._sandPuffTex) return G._sandPuffTex;
    const S = 256, { c, ctx } = canvas(S, S);
    ctx.clearRect(0, 0, S, S);
    const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 6, S * 0.5, S * 0.5, S * 0.48);
    g.addColorStop(0, "rgba(210,184,130,0.9)");
    g.addColorStop(0.35, "rgba(196,168,112,0.5)");
    g.addColorStop(1, "rgba(180,150,90,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = THREE().ClampToEdgeWrapping;
    G._sandPuffTex = tx;
    return tx;
  };

  G.makeSidingTexture = function (hex) {
    const S = 256, { c, ctx } = canvas(S, S);
    ctx.fillStyle = hex || "#d8c9b0";
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = "rgba(60,50,40,0.18)";
    ctx.lineWidth = 2;
    for (let y = 18; y < S; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(S, y);
      ctx.stroke();
    }
    return G.applyAniso ? G.applyAniso(G.texLinear(c)) : G.texLinear(c);
  };

  G.makeShingleTexture = function (hex) {
    const S = 256, { c, ctx } = canvas(S, S), col = hex || "#5a4a42";
    ctx.fillStyle = col;
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = "rgba(20,16,14,0.28)";
    ctx.lineWidth = 1.5;
    for (let y = 0, row = 0; y < S + 20; y += 16, row++) {
      const off = (row % 2) * 14;
      for (let x = -20; x < S + 20; x += 28) {
        ctx.strokeRect(x + off, y, 26, 14);
      }
    }
    return G.applyAniso ? G.applyAniso(G.texLinear(c)) : G.texLinear(c);
  };

  G.makeBarkTexture = function () {
    if (G._barkTex) return G._barkTex;
    const S = 256, { c, ctx } = canvas(S, S);
    ctx.fillStyle = "#6a4a28";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = "rgba(40,28,14," + (0.15 + Math.random() * 0.25) + ")";
      ctx.lineWidth = 2 + Math.random() * 4;
      const x = Math.random() * S;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 20, S * 0.5, x + (Math.random() - 0.5) * 16, S);
      ctx.stroke();
    }
    const tx = G.texLinear(c);
    if (G.applyAniso) G.applyAniso(tx);
    G._barkTex = tx;
    return tx;
  };

  G.makeTireTreadTexture = function () {
    if (G._treadTex) return G._treadTex;
    const S = 512, { c, ctx } = canvas(S, S);
    ctx.fillStyle = "#1a1a1c";
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = "#0e0e10";
    for (let y = 0; y < S; y += 28) {
      for (let x = 0; x < S; x += 40) {
        const ox = (Math.floor(y / 28) % 2) * 20;
        ctx.fillRect(x + ox + 2, y + 3, 16, 20);
        ctx.fillRect(x + ox + 22, y + 3, 16, 20);
      }
    }
    const tx = G.texLinear(c);
    tx.wrapS = tx.wrapT = THREE().RepeatWrapping;
    if (G.applyAniso) G.applyAniso(tx);
    G._treadTex = tx;
    return tx;
  };

  G.makeSidewallTexture = function () {
    if (G._sidewallTex) return G._sidewallTex;
    const S = 512, { c, ctx } = canvas(S, 128);
    ctx.fillStyle = "#222226";
    ctx.fillRect(0, 0, S, 128);
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(S, 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 110); ctx.lineTo(S, 110); ctx.stroke();
    ctx.fillStyle = "#8a8a90";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const label = "TOASTER  AT";
    for (let i = 0; i < 4; i++) ctx.fillText(label, 64 + i * 128, 64);
    const tx = G.texLinear(c);
    tx.wrapS = THREE().RepeatWrapping;
    tx.wrapT = THREE().ClampToEdgeWrapping;
    G._sidewallTex = tx;
    return tx;
  };

  /* After houses/stores/palms are built, tone neon and swap to PBR looks. */
  G.dressRealProp = function (root) {
    if (!root || !G.isReal || !G.isReal()) return;
    const T = THREE();
    const muted = {
      0xb88cf0: 0xc9b49a,
      0xff4fc8: 0x6a4038,
      0x2ee6ff: 0x4a7a78,
      0x7cc8ff: 0xb0c0c4,
      0xffd400: 0xc4a86a,
      0xff8a2a: 0xb06a3a,
      0xffc878: 0xe2d0b0,
      0xff7a3a: 0xa06040,
      0xfff07a: 0xe8d9a0,
      0xffd27a: 0xe6d0a8,
      0x8fd4ff: 0xc5d4d8,
      0xff9fb4: 0xd8c4b8,
      0xb6ec96: 0xb8c49a,
      0xfff0c4: 0xe8dcc0,
      0xe8584a: 0x6a4038,
      0x5a6ae0: 0x4a5560,
      0x2fb07a: 0x4a6a48,
      0xff8a3a: 0x8a5a38,
      0xc85ad8: 0x6a5860,
      0x52d84a: 0x3d6b32,
      0x2fae3e: 0x2f5628,
      0xc68a4c: 0x6a4a28,
    };
    root.traverse(function (m) {
      if (!m.isMesh || !m.material) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach(function (mat) {
        if (!mat || !mat.color) return;
        if (mat.isMeshToonMaterial) {
          const c = mat.color.getHex();
          const std = new T.MeshStandardMaterial({
            color: muted[c] != null ? muted[c] : c,
            map: mat.map || null,
            roughness: 0.86,
            metalness: 0.0,
            side: mat.side,
            transparent: !!mat.transparent,
            opacity: mat.opacity,
          });
          if (Array.isArray(m.material)) {
            const i = m.material.indexOf(mat);
            if (i >= 0) m.material[i] = std;
          } else m.material = std;
          mat = std;
        }
        const hex = mat.color.getHex();
        if (muted[hex] != null) mat.color.setHex(muted[hex]);
        if (mat.emissive && mat.emissiveIntensity > 0.15 && !mat.userData.keepEmit) {
          mat.emissiveIntensity = Math.min(mat.emissiveIntensity, 0.12);
        }
        if (mat.metalness != null) mat.envMapIntensity = Math.min(mat.envMapIntensity || 1, 0.25);
      });
    });
  };

  G.addWetSandAndFoam = function (grp) {
    if (!grp || !G.isReal || !G.isReal()) return;
    const T = THREE();
    const sand = new T.MeshStandardMaterial({
      color: 0xc9b07a, roughness: 0.7, metalness: 0, envMapIntensity: 0.15,
    });
    const wet = new T.MeshStandardMaterial({
      color: 0x8a7350, roughness: 0.35, metalness: 0.02, envMapIntensity: 0.2,
    });
    const foamMat = new T.MeshStandardMaterial({
      color: 0xf0f2ee, roughness: 1, metalness: 0, transparent: true, opacity: 0.7, depthWrite: false,
    });
    /* Find existing sand / beach planes and lay a wet strip + foam just seaward. */
    const added = [];
    grp.traverse(function (m) {
      if (!m.isMesh || !m.material) return;
      const col = m.material.color && m.material.color.getHex ? m.material.color.getHex() : 0;
      const isSand = (m.material.userData && m.material.userData.sand) || col === 0xc8b080 || col === 0xe4d0a0 || col === 0xe6d2a4 || col === 0xf0dca0;
      if (!isSand && !(m.material.userData && m.material.userData.sand)) return;
      const w = (m.geometry && m.geometry.parameters && m.geometry.parameters.width) || 400;
      const strip = new T.Mesh(new T.PlaneGeometry(w, 18), wet);
      strip.rotation.copy(m.rotation);
      strip.position.copy(m.position);
      strip.position.y = (m.position.y || 0) + 0.04;
      /* nudge toward +Z if that's the sea in the stock beach; parent will place. */
      strip.userData.wetSand = true;
      strip.receiveShadow = true;
      added.push({ src: m, strip: strip, w: w });
    });
    added.forEach(function (a) {
      a.src.parent.add(a.strip);
      const foam = new T.Mesh(new T.PlaneGeometry(a.w, 7), foamMat);
      foam.rotation.copy(a.src.rotation);
      foam.position.copy(a.strip.position);
      foam.position.y += 0.03;
      foam.userData.foam = true;
      a.src.parent.add(foam);
    });
  };

  G.buildRealHouse = function (mats, seed) {
    const T = THREE();
    function box() { return G._mdl.box.apply(null, arguments); }
    function cyl() { return G._mdl.cyl.apply(null, arguments); }
    const g = new T.Group();
    const rnd = (function (n) { let s = (n || 1) * 9997 + 13; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })(seed || 1);
    const palettes = [
      { side: "#e8d9c0", roof: "#5c4a42", trim: "#f4eee4", stilt: "#6a4e32" },
      { side: "#d5d8d2", roof: "#4a4e52", trim: "#f0f0ea", stilt: "#5a4a38" },
      { side: "#c9c2a8", roof: "#6a5040", trim: "#ece6da", stilt: "#705438" },
      { side: "#d8c8b4", roof: "#3e4a3c", trim: "#f2ece0", stilt: "#624a32" },
      { side: "#eee6d4", roof: "#6a4038", trim: "#f7f2e8", stilt: "#6a5034" }
    ][(seed || 0) % 5];
    const sideTex = G.makeSidingTexture(palettes.side);
    sideTex.wrapS = sideTex.wrapT = T.RepeatWrapping;
    sideTex.repeat.set(3, 2);
    const shingle = G.makeShingleTexture(palettes.roof);
    shingle.wrapS = shingle.wrapT = T.RepeatWrapping;
    shingle.repeat.set(4, 3);
    const siding = new T.MeshStandardMaterial({ map: sideTex, color: 0xffffff, roughness: 0.88, metalness: 0 });
    const trim = new T.MeshStandardMaterial({ color: palettes.trim, roughness: 0.8 });
    const stilt = new T.MeshStandardMaterial({ color: palettes.stilt, roughness: 0.9 });
    const roofM = new T.MeshStandardMaterial({ map: shingle, color: 0xffffff, roughness: 0.92, metalness: 0 });
    const glass = new T.MeshPhysicalMaterial({
      color: 0x8aa8b0, metalness: 0.05, roughness: 0.08, transparent: true, opacity: 0.45,
      envMap: G.envMap || null, envMapIntensity: 1.0, clearcoat: 1, clearcoatRoughness: 0.1
    });
    const frame = new T.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.7 });
    const w = 11 + rnd() * 3, d = 8.5 + rnd() * 2, h = 5.6 + rnd() * 0.8;
    const stiltH = 2.4 + rnd() * 0.7;
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (s) {
      g.add(cyl(0.22, 0.26, stiltH, 8, stilt, s[0] * (w / 2 - 0.8), stiltH / 2, s[1] * (d / 2 - 0.8)));
    });
    g.add(box(w - 2, 0.12, 0.12, stilt, 0, stiltH * 0.45, d / 2 - 0.8));
    g.add(box(w - 2, 0.12, 0.12, stilt, 0, stiltH * 0.45, -(d / 2 - 0.8)));
    const y0 = stiltH;
    g.add(box(w + 0.4, 0.28, d + 0.4, trim, 0, y0, 0));
    g.add(box(w, h, d, siding, 0, y0 + h / 2, 0));
    const roofH = 2.4;
    const hw = w / 2 + 0.35, hd = d / 2 + 0.4, yR = y0 + h, yP = yR + roofH;
    const rp = [
      -hw, yR, -hd,  hw, yR, -hd,  0, yP, -hd,
      -hw, yR,  hd,  hw, yR,  hd,  0, yP,  hd
    ];
    const rpos = [];
    function tri(i, j, k) {
      rpos.push(rp[i*3], rp[i*3+1], rp[i*3+2], rp[j*3], rp[j*3+1], rp[j*3+2], rp[k*3], rp[k*3+1], rp[k*3+2]);
    }
    tri(0, 1, 2); tri(3, 5, 4);
    tri(0, 2, 5); tri(0, 5, 3);
    tri(1, 4, 5); tri(1, 5, 2);
    const roofGeo = new T.BufferGeometry();
    roofGeo.setAttribute("position", new T.Float32BufferAttribute(rpos, 3));
    roofGeo.computeVertexNormals();
    const roof = new T.Mesh(roofGeo, roofM);
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);
    g.add(box(0.12, 0.18, d + 0.8, trim, -hw + 0.05, yR + 0.05, 0));
    g.add(box(0.12, 0.18, d + 0.8, trim, hw - 0.05, yR + 0.05, 0));
    function windowAt(x, z, ry) {
      const grp = new T.Group();
      grp.add(box(1.8, 1.6, 0.08, frame, 0, 0, 0));
      const gl = box(1.5, 1.3, 0.06, glass, 0, 0, 0.03);
      gl.castShadow = false;
      grp.add(gl);
      grp.add(box(0.06, 1.3, 0.07, frame, 0, 0, 0.04));
      grp.add(box(1.5, 0.06, 0.07, frame, 0, 0, 0.04));
      grp.position.set(x, y0 + h * 0.52, z);
      grp.rotation.y = ry || 0;
      g.add(grp);
    }
    windowAt(-w * 0.22, d / 2 + 0.05, 0);
    windowAt(w * 0.22, d / 2 + 0.05, 0);
    windowAt(-w * 0.22, -d / 2 - 0.05, Math.PI);
    windowAt(w * 0.22, -d / 2 - 0.05, Math.PI);
    windowAt(w / 2 + 0.05, 0, Math.PI / 2);
    const door = new T.MeshStandardMaterial({ color: 0x6a4a32, roughness: 0.85 });
    g.add(box(1.2, 2.4, 0.12, door, 0, y0 + 1.2, d / 2 + 0.06));
    g.add(box(1.4, 0.1, 0.14, trim, 0, y0 + 2.45, d / 2 + 0.06));
    g.add(box(3.6, 0.16, 2.2, trim, 0, y0 - 0.02, d / 2 + 1.3));
    g.add(cyl(0.1, 0.1, 1.1, 6, stilt, -1.5, y0 + 0.55, d / 2 + 2.2));
    g.add(cyl(0.1, 0.1, 1.1, 6, stilt, 1.5, y0 + 0.55, d / 2 + 2.2));
    g.add(box(3.2, 0.08, 0.08, trim, 0, y0 + 1.05, d / 2 + 2.2));
    for (let i = 0; i < 4; i++) {
      g.add(box(1.4, 0.14, 0.5, trim, 0, 0.2 + i * (stiltH / 4), d / 2 + 3.4 - i * 0.45));
    }
    g.userData.kind = "house";
    g.castShadow = true;
    return g;
  };

  G.buildRealPalm = function (mats, seed) {
    const T = THREE();
    function box() { return G._mdl.box.apply(null, arguments); }
    function cyl() { return G._mdl.cyl.apply(null, arguments); }
    const g = new T.Group();
    const rnd = (function (n) { let s = (n || 1) * 9997 + 13; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })(seed || ((Math.random() * 1000) | 0));
    const lean = (rnd() - 0.5) * 0.28;
    const h = 16 + rnd() * 10;
    const bark = G.makeBarkTexture();
    bark.wrapS = bark.wrapT = T.RepeatWrapping;
    const trunkMat = new T.MeshStandardMaterial({ map: bark, color: 0xffffff, roughness: 0.95, metalness: 0 });
    const segs = 12;
    let px = 0, py = 0;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const y0 = t0 * h, y1 = t1 * h;
      const x0 = Math.sin(t0 * lean) * t0 * 3.2;
      const x1 = Math.sin(t1 * lean) * t1 * 3.2;
      const r0 = 0.55 * (1 - t0 * 0.5), r1 = 0.55 * (1 - t1 * 0.5);
      const dy = y1 - y0, dx = x1 - x0;
      const len = Math.hypot(dx, dy) + 0.05;
      const midY = (y0 + y1) / 2, midX = (x0 + x1) / 2;
      const seg = cyl(r1, r0, len, 10, trunkMat, midX, midY, 0);
      seg.rotation.z = -Math.atan2(dx, dy);
      g.add(seg);
      px = x1; py = y1;
    }
    const frondMat = new T.MeshStandardMaterial({ color: 0x3a6a30, roughness: 0.86, metalness: 0, side: T.DoubleSide });
    const frondMatD = new T.MeshStandardMaterial({ color: 0x2c5426, roughness: 0.88, metalness: 0, side: T.DoubleSide });
    const fronds = [];
    const nF = 12 + ((seed || 0) % 3);
    for (let i = 0; i < nF; i++) {
      const a = (i / nF) * Math.PI * 2 + rnd() * 0.15;
      const fr = new T.Group();
      const droop = 0.75 + rnd() * 0.5;
      const len = 6 + rnd() * 2.4;
      fr.add(box(0.12, 0.12, len, frondMatD, 0, 0, len * 0.42));
      const leaflets = 9;
      for (let k = 0; k < leaflets; k++) {
        const u = (k + 1) / (leaflets + 1);
        const lw = 0.9 * (1 - u * 0.4);
        const ll = 2.0 * (1 - u * 0.25);
        const leaf = box(lw * 0.2, 0.04, ll, k % 2 ? frondMat : frondMatD, 0, 0, u * len * 0.85);
        leaf.scale.x = 8;
        leaf.rotation.z = (k % 2 ? 1 : -1) * (0.75 + u * 0.35);
        leaf.rotation.x = 0.08;
        fr.add(leaf);
      }
      fr.position.set(px, py + 0.15, 0);
      fr.rotation.set(droop, a, 0, "YXZ");
      fr.traverse(function (m) { if (m.isMesh) m.userData.noOutline = true; });
      g.add(fr);
      fronds.push(fr);
    }
    g.userData.fronds = fronds;
    g.userData.kind = "palm";
    g.castShadow = true;
    return g;
  };
})(window.TK = window.TK || {});
