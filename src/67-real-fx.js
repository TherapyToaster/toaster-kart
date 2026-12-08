/* TKS3 realistic-mode FX: additive spark/ember particles (one draw call),
   a boost glow light, and night headlights. Original code.
   Cel mode keeps its comic star bursts; this file is a no-op there.
   Low tier: fewer particles and no extra lights (keeps mobile fast). */
(function (G) {
  function THREE() { return window.THREE; }

  const VERT = [
    "attribute float aSize; attribute float aAlpha; attribute vec3 aCol;",
    "varying float vA; varying vec3 vC;",
    "uniform float uScale;",
    "void main(){",
    "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
    "  gl_Position = projectionMatrix * mv;",
    "  gl_PointSize = max(1.0, aSize * uScale / max(1.0, -mv.z));",
    "  vA = aAlpha; vC = aCol;",
    "}",
  ].join("\n");
  const FRAG = [
    "varying float vA; varying vec3 vC;",
    "void main(){",
    "  vec2 d = gl_PointCoord - 0.5;",
    "  float r = length(d) * 2.0;",
    "  if (r > 1.0) discard;",
    "  float core = 1.0 - smoothstep(0.0, 0.35, r);",
    "  float halo = 1.0 - smoothstep(0.2, 1.0, r);",
    "  vec3 c = vC * halo + vec3(1.0, 0.97, 0.9) * core * 0.9;",
    "  gl_FragColor = vec4(c * vA, 1.0);",
    "}",
  ].join("\n");

  let FX = null;

  function build(scene) {
    const T = THREE();
    const low = G.quality === "low";
    const N = low ? 140 : 420;
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    const size = new Float32Array(N), alpha = new Float32Array(N);
    geo.setAttribute("position", new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute("aCol", new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute("aSize", new T.BufferAttribute(size, 1).setUsage(T.DynamicDrawUsage));
    geo.setAttribute("aAlpha", new T.BufferAttribute(alpha, 1).setUsage(T.DynamicDrawUsage));
    const mat = new T.ShaderMaterial({
      uniforms: { uScale: { value: 360 } },
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, depthTest: true,
      blending: T.AdditiveBlending, fog: false, toneMapped: false,
    });
    mat.userData.keepBasic = true; mat.userData.noOutline = true;
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    pts.userData.noOutline = true;
    pts.renderOrder = 5;
    scene.add(pts);
    const P = [];
    for (let i = 0; i < N; i++) P.push({ life: 0, max: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, s: 1, drag: 0, grav: 0 });
    let boostLight = null, head = null;
    if (!low) {
      boostLight = new T.PointLight(0xff8a30, 0, 46, 1.6);
      boostLight.castShadow = false;
      scene.add(boostLight);
      head = new T.SpotLight(0xf4f6ff, 0, 360, 0.5, 0.6, 1.4);
      head.castShadow = false;
      scene.add(head);
      scene.add(head.target);
    }
    FX = { scene, pts, geo, mat, P, N, low, next: 0, boostLight, head, acc: new Map() };
  }

  function spawn(x, y, z, vx, vy, vz, rgb, s, life, drag, grav) {
    const P = FX.P;
    let p = null;
    for (let k = 0; k < FX.N; k++) {
      const q = P[(FX.next + k) % FX.N];
      if (q.life <= 0) { p = q; FX.next = (FX.next + k + 1) % FX.N; break; }
    }
    if (!p) { p = P[FX.next]; FX.next = (FX.next + 1) % FX.N; }
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.r = rgb[0]; p.g = rgb[1]; p.b = rgb[2]; p.s = s; p.life = p.max = life;
    p.drag = drag || 0; p.grav = grav == null ? 60 : grav; p.floor = y - 0.4;
  }

  const TIER = [null, [0.45, 0.85, 1.6], [1.6, 0.75, 0.2], [1.5, 0.35, 1.4]];
  const EMBER = [1.6, 0.62, 0.16];
  const rnd = (a, b) => a + Math.random() * (b - a);

  function rate(k, key, perSec, dt) {
    const a = (FX.acc.get(k) || {});
    a[key] = (a[key] || 0) + perSec * dt;
    const n = Math.floor(a[key]);
    a[key] -= n;
    FX.acc.set(k, a);
    return n;
  }

  G.tickRealFX = function (dt, time, field, phase) {
    const real = G.isReal && G.isReal();
    if (!real || !G.scene) { if (FX) FX.pts.visible = false; return; }
    if (!FX || FX.scene !== G.scene || FX.low !== (G.quality === "low")) {
      if (FX) {
        FX.scene.remove(FX.pts); FX.geo.dispose(); FX.mat.dispose();
        if (FX.boostLight) FX.scene.remove(FX.boostLight);
        if (FX.head) { FX.scene.remove(FX.head); FX.scene.remove(FX.head.target); }
      }
      build(G.scene);
    }
    FX.pts.visible = true;
    dt = Math.min(0.05, Math.max(0, dt || 0.016));
    if (G.renderer) FX.mat.uniforms.uScale.value = G.renderer.domElement.height * 0.55;
    const mul = FX.low ? 0.45 : 1;
    const racing = phase !== "title";
    if (field && field.karts && racing) {
      field.karts.forEach(function (k) {
        const ca = Math.cos(k.ang), sa = Math.sin(k.ang), alt = k.alt || 0;
        const back = k.isPlayer ? 8.6 : 6.8, w = k.isPlayer ? 4.6 : 3.6;
        /* drift sparks: from both rear tyres, hotter colour per tier */
        if (k.drifting && k.driftTier > 0 && k.speed > 60) {
          const n = rate(k, "d", (30 + k.driftTier * 34) * mul, dt);
          const col = TIER[Math.min(3, k.driftTier)];
          for (let i = 0; i < n; i++) {
            const side = Math.random() < 0.5 ? -1 : 1;
            const x = k.x - ca * back - sa * w * side, z = k.y - sa * back + ca * w * side;
            const out = rnd(8, 26) * side * -(k.driftDir || 1);
            spawn(x, alt + 0.5, z,
              -ca * rnd(18, 46) - sa * out + rnd(-6, 6), rnd(10, 30), -sa * rnd(18, 46) + ca * out + rnd(-6, 6),
              col, rnd(0.45, 0.9) * (k.driftTier >= 3 ? 1.25 : 1), rnd(0.22, 0.48), 1.6, 70);
          }
        }
        /* boost embers out of the tail */
        if (k.boostT > 0 && k.speed > 30) {
          const n = rate(k, "b", (k.isPlayer ? 70 : 30) * mul, dt);
          for (let i = 0; i < n; i++) {
            const side = rnd(-1, 1) * w * 0.5;
            const x = k.x - ca * (back + 1.2) - sa * side, z = k.y - sa * (back + 1.2) + ca * side;
            spawn(x, alt + rnd(1.6, 3.2), z,
              -ca * rnd(30, 70) + rnd(-8, 8), rnd(2, 12), -sa * rnd(30, 70) + rnd(-8, 8),
              k.boostKind === "lightbar" ? [1.3, 1.25, 1.0] : EMBER, rnd(0.6, 1.2), rnd(0.18, 0.4), 2.4, -8);
          }
        }
        /* off-road grit: a few dull pebbles kicked up behind (complements the dust puffs) */
        if (k._offRoad && k.speed > 50) {
          const n = rate(k, "g", 22 * mul, dt);
          for (let i = 0; i < n; i++) {
            const side = Math.random() < 0.5 ? -1 : 1;
            const x = k.x - ca * back - sa * w * side, z = k.y - sa * back + ca * w * side;
            spawn(x, alt + 0.4, z, -ca * rnd(10, 26) + rnd(-8, 8), rnd(8, 18), -sa * rnd(10, 26) + rnd(-8, 8),
              [0.16, 0.13, 0.09], rnd(0.4, 0.7), rnd(0.3, 0.55), 1.2, 60);
          }
        }
      });
    }
    /* integrate + upload */
    const P = FX.P, pos = FX.geo.attributes.position.array, col = FX.geo.attributes.aCol.array;
    const sz = FX.geo.attributes.aSize.array, al = FX.geo.attributes.aAlpha.array;
    for (let i = 0; i < FX.N; i++) {
      const p = P[i];
      if (p.life > 0) {
        p.life -= dt;
        const f = Math.max(0, 1 - p.drag * dt);
        p.vx *= f; p.vz *= f; p.vy -= p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < p.floor) { p.y = p.floor; p.vy = Math.abs(p.vy) * 0.35; p.vx *= 0.7; p.vz *= 0.7; }
      }
      const u = p.life > 0 ? p.life / p.max : 0;
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.life > 0 ? p.y : -999; pos[i * 3 + 2] = p.z;
      col[i * 3] = p.r; col[i * 3 + 1] = p.g; col[i * 3 + 2] = p.b;
      sz[i] = p.s * (0.5 + 0.5 * u);
      al[i] = u > 0 ? Math.min(1, u * 1.6) : 0;
    }
    FX.geo.attributes.position.needsUpdate = true;
    FX.geo.attributes.aCol.needsUpdate = true;
    FX.geo.attributes.aSize.needsUpdate = true;
    FX.geo.attributes.aAlpha.needsUpdate = true;
    /* lights follow the player */
    const pl = field && field.player;
    if (FX.boostLight) {
      const on = pl && pl.boostT > 0 && racing;
      const target = on ? (pl.boostKind === "lightbar" ? 70 : 55) : 0;
      FX.boostLight.intensity += (target - FX.boostLight.intensity) * Math.min(1, dt * 12);
      if (pl) FX.boostLight.position.set(pl.x - Math.cos(pl.ang) * 11, (pl.alt || 0) + 2.5, pl.y - Math.sin(pl.ang) * 11);
    }
    if (FX.head) {
      const night = G.timeOfDay === "night" || (G.track && G.track.theme === "arcade");
      FX.head.intensity = night && pl ? 2600 : 0;
      if (pl) {
        const ca = Math.cos(pl.ang), sa = Math.sin(pl.ang), alt = pl.alt || 0;
        FX.head.position.set(pl.x + ca * 8, alt + 4.2, pl.y + sa * 8);
        FX.head.target.position.set(pl.x + ca * 70, alt, pl.y + sa * 70);
        FX.head.target.updateMatrixWorld();
      }
    }
  };
})(window.TK = window.TK || {});
