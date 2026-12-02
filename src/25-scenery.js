/* Coastal Florida scenery: swaying palms, birds, stilt houses, distant horizon */
(function (G) {
  function THREE() { return window.THREE; }
  function box() { return G._mdl.box.apply(null, arguments); }
  function cyl() { return G._mdl.cyl.apply(null, arguments); }

  function seeded(n) {
    let s = (n || 1) * 9997 + 13;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  /* Curved trunk with ring segments + drooping multi-leaflet fronds */
  G.buildPalm = function (mats, seed) {
    if (G.isReal && G.isReal() && G.buildRealPalm) return G.buildRealPalm(mats, seed);
    const g = new (THREE().Group)();
    const rnd = seeded(seed || ((Math.random() * 1000) | 0));
    const lean = (rnd() - 0.5) * 0.35;
    const h = 16 + rnd() * 10;
    const trunkMat = new (THREE().MeshToonMaterial)({
      color: 0xc68a4c, gradientMap: G._toonGrad || null, flatShading: true,
    });
    const ringMat = new (THREE().MeshToonMaterial)({
      color: 0x9a6232, gradientMap: G._toonGrad || null, flatShading: true,
    });
    const segs = 8;
    let px = 0, py = 0, pz = 0;
    const curve = lean;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const y0 = t0 * h, y1 = t1 * h;
      const x0 = Math.sin(t0 * curve) * t0 * 3.5;
      const x1 = Math.sin(t1 * curve) * t1 * 3.5;
      const r0 = 0.72 * (1 - t0 * 0.55);
      const r1 = 0.72 * (1 - t1 * 0.55);
      const dy = y1 - y0, dx = x1 - x0;
      const len = Math.hypot(dx, dy) + 0.05;
      const midY = (y0 + y1) / 2, midX = (x0 + x1) / 2;
      const seg = cyl(r1, r0, len, 6, trunkMat, midX, midY, 0);
      seg.rotation.z = -Math.atan2(dx, dy);
      g.add(seg);
      /* ring / scar around the trunk */
      const ring = cyl(r0 + 0.08, r0 + 0.05, 0.18, 6, ringMat, midX, midY, 0);
      ring.rotation.z = -Math.atan2(dx, dy);
      g.add(ring);
      px = x1; py = y1;
    }
    const frondMat = new (THREE().MeshToonMaterial)({
      color: 0x52d84a, gradientMap: G._toonGrad || null, flatShading: true, side: THREE().DoubleSide,
    });
    const frondMatD = new (THREE().MeshToonMaterial)({
      color: 0x2fae3e, gradientMap: G._toonGrad || null, flatShading: true, side: THREE().DoubleSide,
    });
    const fronds = [];
    const nF = 11 + ((seed || 0) % 4);
    for (let i = 0; i < nF; i++) {
      const a = (i / nF) * Math.PI * 2 + rnd() * 0.2;
      const fr = new (THREE().Group)();
      const droop = 0.7 + rnd() * 0.55;
      const len = 5.5 + rnd() * 2.8;
      /* midrib */
      fr.add(box(0.3, 0.3, len, frondMatD, 0, 0, len * 0.42));
      /* leaflets along the rib */
      const leaflets = 7;
      for (let k = 0; k < leaflets; k++) {
        const u = (k + 1) / (leaflets + 1);
        const lw = 1.1 * (1 - u * 0.35);
        const ll = 1.8 * (1 - u * 0.2);
        const leaf = box(lw * 1.25, 0.22, ll, k % 2 ? frondMat : frondMatD, 0, 0, u * len * 0.85);
        leaf.rotation.z = (k % 2 ? 1 : -1) * (0.7 + u * 0.4);
        leaf.rotation.x = 0.15;
        fr.add(leaf);
      }
      fr.position.set(px, py + 0.2, 0);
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

  G.buildTree = function (mats, seed) {
    const g = new (THREE().Group)();
    const rnd = seeded(seed || 2);
    g.add(cyl(0.4, 0.65, 4.4, 6, mats.wood, 0, 2.2, 0));
    const leaf = new (THREE().MeshToonMaterial)({
      color: 0x4cc840, gradientMap: G._toonGrad || null,
    });
    /* puffy round cartoon canopy: three smooth balls */
    const s1 = new (THREE().Mesh)(new (THREE().SphereGeometry)(3.4 + rnd() * 0.4, 18, 12), leaf);
    s1.position.y = 6.0; s1.castShadow = true;
    const s2 = new (THREE().Mesh)(new (THREE().SphereGeometry)(2.5, 16, 10), leaf);
    s2.position.set(1.8, 7.6, 0.6); s2.castShadow = true;
    const s3 = new (THREE().Mesh)(new (THREE().SphereGeometry)(2.3, 16, 10), leaf);
    s3.position.set(-1.7, 7.2, -0.5); s3.castShadow = true;
    g.add(s1, s2, s3);
    return g;
  };

  /* Chunky cartoon beach house: short fat stilts, rounded-corner body,
     puffy dome roof with a fat eave, round windows, arched door. */
  G.buildHouse = function (mats, seed) {
    if (G.isReal && G.isReal() && G.buildRealHouse) return G.buildRealHouse(mats, seed);
    const T = THREE();
    const g = new T.Group();
    const rnd = seeded(seed || 1);
    const k = (seed || 0) % 5;
    const sidingC = [0xffd27a, 0x8fd4ff, 0xff9fb4, 0xb6ec96, 0xfff0c4][k];
    const roofC = [0xe8584a, 0x5a6ae0, 0x2fb07a, 0xff8a3a, 0xc85ad8][k];
    const doorC = [0xff6a3a, 0x3a8aff, 0xff4a8a, 0x8a5aff][(seed || 0) % 4];
    const mat = (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.8 });
    const siding = mat(sidingC), trim = mat(0xfffaf0), stilt = mat(0xb07a4a);
    const roofMat = mat(roofC), roofDk = mat(new T.Color(roofC).multiplyScalar(0.78).getHex());
    const frame = mat(0x2a2e5a), door = mat(doorC);
    const win = new T.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffc040, emissiveIntensity: 0.55, roughness: 0.4 });
    const w = 12 + rnd() * 4, d = 9.5 + rnd() * 2.5, h = 6 + rnd() * 1.2;
    const stiltH = 2.2 + rnd() * 0.8;
    const r = 1.3; /* corner radius */
    /* fat stilts */
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach((s) => {
      g.add(cyl(0.75, 0.9, stiltH, 10, stilt, s[0] * (w / 2 - 1.4), stiltH / 2, s[1] * (d / 2 - 1.4)));
    });
    const y0 = stiltH;
    /* floor slab with a fat rounded edge */
    g.add(box(w + 0.6, 0.7, d + 0.6, trim, 0, y0, 0));
    /* rounded-rect body = two boxes + four corner cylinders */
    g.add(box(w - 2 * r, h, d, siding, 0, y0 + h / 2, 0));
    g.add(box(w, h, d - 2 * r, siding, 0, y0 + h / 2, 0));
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach((s) => {
      g.add(cyl(r, r, h, 14, siding, s[0] * (w / 2 - r), y0 + h / 2, s[1] * (d / 2 - r)));
    });
    /* fat eave ring + puffy dome roof */
    const eave = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 28), roofDk);
    eave.scale.set(w * 0.74, 0.9, d * 0.78);
    eave.position.y = y0 + h + 0.4;
    eave.castShadow = true;
    g.add(eave);
    const dome = new T.Mesh(new T.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
    dome.scale.set(w * 0.72, 3.6 + rnd() * 0.8, d * 0.76);
    dome.position.y = y0 + h + 0.8;
    dome.castShadow = true;
    g.add(dome);
    /* chunky chimney with a puffy cap */
    const chx = (rnd() - 0.5) * w * 0.4, chz = -d * 0.18;
    g.add(cyl(0.8, 0.9, 3.2, 12, trim, chx, y0 + h + 3.4, chz));
    const cap = new T.Mesh(new T.SphereGeometry(1.05, 14, 8), roofDk);
    cap.scale.y = 0.55; cap.position.set(chx, y0 + h + 5.0, chz);
    g.add(cap);
    /* round windows with navy frames */
    function porthole(x, z, ry, rad) {
      const f = cyl(rad + 0.28, rad + 0.28, 0.3, 20, frame, x, y0 + h * 0.6, z, Math.PI / 2, 0, 0);
      f.rotation.set(Math.PI / 2, 0, 0); f.rotateOnWorldAxis(new T.Vector3(0, 1, 0), ry);
      const gl = cyl(rad, rad, 0.4, 20, win, x, y0 + h * 0.6, z, Math.PI / 2, 0, 0);
      gl.rotation.copy(f.rotation);
      g.add(f, gl);
    }
    porthole(-w * 0.27, d / 2 + 0.05, 0, 1.05);
    porthole(w * 0.27, d / 2 + 0.05, 0, 1.05);
    porthole(-w * 0.22, -d / 2 - 0.05, 0, 0.95);
    porthole(w * 0.22, -d / 2 - 0.05, 0, 0.95);
    porthole(w / 2 + 0.05, 0, Math.PI / 2, 0.95);
    porthole(-w / 2 - 0.05, 0, Math.PI / 2, 0.95);
    /* arched door */
    g.add(box(1.8, 2.3, 0.3, door, 0, y0 + 1.5, d / 2 + 0.05));
    g.add(cyl(0.9, 0.9, 0.3, 16, door, 0, y0 + 2.65, d / 2 + 0.05, Math.PI / 2, 0, 0));
    g.add(new T.Mesh(new T.SphereGeometry(0.16, 8, 6), frame).translateX(0.55).translateY(y0 + 1.5).translateZ(d / 2 + 0.25));
    /* chunky porch + fat steps */
    g.add(box(4.6, 0.6, 2.6, trim, 0, y0 - 0.05, d / 2 + 1.5));
    for (let i = 0; i < 3; i++) {
      g.add(box(3.2, 0.55, 1.1, trim, 0, 0.3 + i * (stiltH / 3), d / 2 + 4.6 - i * 0.95));
    }
    return g;
  };

  G.buildShrub = function (mats, seed) {
    const g = new (THREE().Group)();
    const rnd = seeded(seed || 3);
    const m = new (THREE().MeshStandardMaterial)({ color: 0x2a6a28, roughness: 0.9, flatShading: true });
    const n = 3 + ((seed || 0) % 3);
    for (let i = 0; i < n; i++) {
      const s = new (THREE().Mesh)(new (THREE().SphereGeometry)(0.7 + rnd() * 0.5, 5, 4), m);
      s.position.set((rnd() - 0.5) * 1.4, 0.6 + rnd() * 0.4, (rnd() - 0.5) * 1.4);
      s.castShadow = true;
      g.add(s);
    }
    return g;
  };

  G.buildFence = function (mats, len) {
    const g = new (THREE().Group)();
    const wood = mats.wood || new (THREE().MeshStandardMaterial)({ color: 0x6a5a40, roughness: 0.9 });
    const L = len || 16;
    const posts = Math.max(3, Math.round(L / 2.2));
    for (let i = 0; i < posts; i++) {
      const x = -L / 2 + (i / (posts - 1)) * L;
      g.add(box(0.16, 1.6, 0.16, wood, x, 0.8, 0));
    }
    g.add(box(L, 0.1, 0.1, wood, 0, 1.15, 0));
    g.add(box(L, 0.1, 0.1, wood, 0, 0.55, 0));
    return g;
  };

  G.buildMailbox = function (mats) {
    const g = new (THREE().Group)();
    g.add(box(0.16, 1.5, 0.16, mats.cladding || mats.curbBlk, 0, 0.75, 0));
    g.add(box(0.7, 0.45, 0.4, mats.ledR ? new (THREE().MeshStandardMaterial)({ color: 0x2a3a6a, roughness: 0.6 }) : mats.cladding, 0, 1.55, 0));
    g.add(box(0.12, 0.35, 0.08, mats.gold || mats.toast, 0.4, 1.55, 0));
    return g;
  };

  /* Simple gull: body + flappable wings */
  G.buildBird = function () {
    const g = new (THREE().Group)();
    const bodyMat = new (THREE().MeshStandardMaterial)({ color: 0xf2f0ea, roughness: 0.8, flatShading: true });
    const tipMat = new (THREE().MeshStandardMaterial)({ color: 0x1a1a1c, roughness: 0.8, flatShading: true });
    g.add(box(0.28, 0.22, 0.8, bodyMat, 0, 0, 0));
    g.add(box(0.12, 0.12, 0.35, bodyMat, 0, 0.02, 0.5));
    const wings = new (THREE().Group)();
    const L = box(1.35, 0.06, 0.38, bodyMat, -0.75, 0, 0);
    const R = box(1.35, 0.06, 0.38, bodyMat,  0.75, 0, 0);
    const lTip = box(0.45, 0.05, 0.22, tipMat, -1.4, 0, -0.05);
    const rTip = box(0.45, 0.05, 0.22, tipMat,  1.4, 0, -0.05);
    wings.add(L, R, lTip, rTip);
    g.add(wings);
    g.userData.wings = wings;
    g.userData.kind = "bird";
    return g;
  };

  G.buildWaterTower = function (mats) {
    const g = new (THREE().Group)();
    const steel = mats.steelDark || mats.cladding;
    for (const s of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      g.add(box(0.45, 22, 0.45, steel, s[0] * 3.2, 11, s[1] * 3.2));
    }
    const tank = cyl(5.2, 5.2, 6.5, 10, mats.steel || steel, 0, 22, 0);
    g.add(tank);
    g.add(cyl(1.2, 1.2, 2.2, 8, steel, 0, 26.4, 0));
    const cap = new (THREE().Mesh)(new (THREE().ConeGeometry)(5.4, 2.4, 10), steel);
    cap.position.y = 25.6;
    g.add(cap);
    return g;
  };

  G.buildLighthouse = function (mats) {
    const g = new (THREE().Group)();
    const white = new (THREE().MeshStandardMaterial)({ color: 0xf0ece4, roughness: 0.7, flatShading: true });
    const red = new (THREE().MeshStandardMaterial)({ color: 0xa02020, roughness: 0.7, flatShading: true });
    g.add(cyl(3.4, 4.6, 8, 8, white, 0, 4, 0));
    g.add(cyl(2.6, 3.4, 8, 8, red, 0, 12, 0));
    g.add(cyl(2.0, 2.6, 8, 8, white, 0, 20, 0));
    g.add(box(5.4, 0.4, 5.4, red, 0, 24.2, 0));
    const lamp = new (THREE().MeshStandardMaterial)({
      color: 0xfff4c0, emissive: 0xffe080, emissiveIntensity: 3, roughness: 0.3,
    });
    const light = cyl(1.3, 1.3, 2.2, 8, lamp, 0, 25.6, 0);
    light.castShadow = false;
    g.add(light);
    g.userData.beacon = light;
    const cap = new (THREE().Mesh)(new (THREE().ConeGeometry)(2.4, 2.2, 8), red);
    cap.position.y = 27.6;
    g.add(cap);
    return g;
  };

  G.buildRadioTower = function (mats) {
    const g = new (THREE().Group)();
    const steel = mats.steelDark || mats.cladding;
    const h = 48;
    g.add(box(1.1, h, 1.1, steel, 0, h / 2, 0));
    for (let i = 0; i < 6; i++) {
      g.add(box(8 - i * 0.8, 0.2, 0.2, steel, 0, 6 + i * 7, 0));
    }
    const beacon = new (THREE().MeshStandardMaterial)({
      color: 0xff2020, emissive: 0xff0000, emissiveIntensity: 4, roughness: 0.4,
    });
    const light = cyl(0.6, 0.6, 0.8, 6, beacon, 0, h + 0.4, 0);
    light.castShadow = false;
    g.add(light);
    g.userData.beacon = light;
    return g;
  };

  G.buildFerrisWheel = function (mats) {
    const g = new (THREE().Group)();
    const steel = mats.steelDark || mats.cladding;
    const gold = mats.gold || steel;
    const ring = new (THREE().Mesh)(new (THREE().TorusGeometry)(16, 0.45, 6, 24), gold);
    ring.castShadow = true;
    g.add(ring);
    g.add(box(0.5, 18, 0.5, steel, 0, -8, 0));
    g.add(box(0.5, 18, 0.5, steel, 0, -8, 0, 0, 0, 0.4));
    const cars = new (THREE().Group)();
    const carMat = new (THREE().MeshStandardMaterial)({ color: 0xc03040, roughness: 0.5, flatShading: true });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const car = box(2.2, 1.6, 1.4, carMat, Math.cos(a) * 16, Math.sin(a) * 16, 0);
      cars.add(car);
    }
    g.add(cars);
    g.userData.wheel = cars;
    g.userData.ring = ring;
    /* raise so the axle is in the air */
    g.children.forEach(() => {});
    g.position.y = 20;
    return g;
  };

  G.buildPier = function (mats) {
    const g = new (THREE().Group)();
    const wood = mats.wood || new (THREE().MeshStandardMaterial)({ color: 0x6a5a40, roughness: 0.9, flatShading: true });
    const len = 80, w = 8;
    for (let i = 0; i < 14; i++) {
      const z = -len / 2 + i * (len / 13);
      g.add(box(0.4, 4, 0.4, wood, -w / 2 + 0.4, 2, z));
      g.add(box(0.4, 4, 0.4, wood,  w / 2 - 0.4, 2, z));
    }
    g.add(box(w, 0.3, len, wood, 0, 4.1, 0));
    g.add(box(w + 0.2, 0.15, 0.15, wood, 0, 5.2, -len / 2));
    g.add(box(0.15, 1.2, len, wood, -w / 2, 4.8, 0));
    g.add(box(0.15, 1.2, len, wood,  w / 2, 4.8, 0));
    return g;
  };

  G.buildCityBlock = function (mats, seed) {
    const g = new (THREE().Group)();
    const rnd = seeded(seed || 8);
    const win = G._cityWinTex || (function () {
      const { c, ctx } = G.makeCanvas(64, 128);
      ctx.fillStyle = "#b9c6e6"; /* pale cartoon towers */
      ctx.fillRect(0, 0, 64, 128);
      for (let y = 4; y < 128; y += 7) {
        for (let x = 3; x < 64; x += 6) {
          if (Math.random() > 0.35) {
            ctx.fillStyle = Math.random() > 0.7 ? "#ffe39a" : "#7f96c8";
            ctx.fillRect(x, y, 3, 4);
          }
        }
      }
      const tx = G.texLinear(c);
      tx.wrapS = tx.wrapT = THREE().RepeatWrapping;
      G._cityWinTex = tx;
      return tx;
    })();
    const n = 6 + ((seed || 0) % 5);
    for (let i = 0; i < n; i++) {
      const bw = 8 + rnd() * 10, bd = 8 + rnd() * 8, bh = 18 + rnd() * 50;
      const mat = new (THREE().MeshStandardMaterial)({
        color: [0xffffff, 0xffe8f0, 0xe8fff0, 0xfff6dc][i % 4], map: win, roughness: 0.7, metalness: 0, flatShading: true,
      });
      const b = box(bw, bh, bd, mat, (i - n / 2) * 14 + (rnd() - 0.5) * 4, bh / 2, (rnd() - 0.5) * 16);
      if (mat.map) {
        mat.map = win.clone();
        mat.map.repeat.set(2, Math.max(2, bh / 12));
        mat.map.needsUpdate = true;
      }
      g.add(b);
    }
    return g;
  };

  /* Distant mountain silhouettes */
  G.buildMountainRange = function (mats, seed) {
    const g = new (THREE().Group)();
    const rnd = seeded(seed || 11);
    const mat = new (THREE().MeshStandardMaterial)({
      color: 0x3a2a48, roughness: 1, flatShading: true, fog: true,
    });
    for (let i = 0; i < 9; i++) {
      const w = 80 + rnd() * 120, h = 28 + rnd() * 55, d = 40 + rnd() * 40;
      const peak = new (THREE().Mesh)(new (THREE().ConeGeometry)(w * 0.5, h, 5), mat);
      peak.position.set((i - 4) * 90 + (rnd() - 0.5) * 40, h * 0.35, (rnd() - 0.5) * 30);
      g.add(peak);
    }
    return g;
  };

  G.buildPowerLine = function (mats, count) {
    const g = new (THREE().Group)();
    const wood = mats.wood || new (THREE().MeshStandardMaterial)({ color: 0x4a3a2a, roughness: 0.9, flatShading: true });
    const n = count || 8;
    const spacing = 36;
    const ptsA = [], ptsB = [];
    for (let i = 0; i < n; i++) {
      const z = i * spacing;
      g.add(box(0.5, 16, 0.5, wood, 0, 8, z));
      g.add(box(6, 0.25, 0.25, wood, 0, 15.2, z));
      ptsA.push(new (THREE().Vector3)(-2.4, 15, z));
      ptsB.push(new (THREE().Vector3)(2.4, 15, z));
    }
    const cableMat = new (THREE().MeshBasicMaterial)({ color: 0x1a1a1c });
    [ptsA, ptsB].forEach((pts) => {
      /* sag the cable between poles with extra midpoints */
      const curvePts = [];
      for (let i = 0; i < pts.length - 1; i++) {
        curvePts.push(pts[i]);
        const mid = pts[i].clone().lerp(pts[i + 1], 0.5);
        mid.y -= 1.6;
        curvePts.push(mid);
      }
      curvePts.push(pts[pts.length - 1]);
      const curve = new (THREE().CatmullRomCurve3)(curvePts);
      const tube = new (THREE().Mesh)(new (THREE().TubeGeometry)(curve, 32, 0.06, 3, false), cableMat);
      g.add(tube);
    });
    return g;
  };

  G._birds = [];
  G._beacons = [];
  G._ferris = [];
  G._palms = [];
  G._ocean = null;

  G.populateHorizon = function (scene, mats, Tck) {
    const cx = Tck.size / 2, cz = Tck.size / 2;
    /* Ocean / coast along -Z (south of the suburb) */
    const oceanMat = new (THREE().MeshStandardMaterial)({
      color: 0x1a4e6e, metalness: 0.55, roughness: 0.28, envMap: G.envMap || null, envMapIntensity: 0.9,
    });
    const ocean = new (THREE().Mesh)(new (THREE().PlaneGeometry)(4200, 1800, 8, 4), oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(cx, -0.4, cz + 2100);
    ocean.receiveShadow = true;
    scene.add(ocean);
    G._ocean = ocean;
    /* sparkle dots */
    const n = 80;
    const sp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      sp[i * 3] = cx + (Math.random() - 0.5) * 3000;
      sp[i * 3 + 1] = 0.4;
      sp[i * 3 + 2] = cz + 1400 + Math.random() * 1400;
    }
    const sg = new (THREE().BufferGeometry)();
    sg.setAttribute("position", new (THREE().BufferAttribute)(sp, 3));
    const spark = new (THREE().Points)(sg, new (THREE().PointsMaterial)({
      color: 0xe8f4ff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0.7, depthWrite: false,
    }));
    scene.add(spark);
    G._sparkles = spark;

    /* sandy beach strip */
    const sand = new (THREE().Mesh)(
      new (THREE().PlaneGeometry)(4200, 220),
      new (THREE().MeshStandardMaterial)({ color: 0xc8b080, roughness: 0.95, userData: { sand: true } })
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(cx, 0.05, cz + 1120);
    scene.add(sand);

    const pier = G.buildPier(mats);
    pier.position.set(cx + 80, 0, cz + 1180);
    scene.add(pier);
    if (G.applyInk) G.applyInk(pier, 0.12);

    const light = G.buildLighthouse(mats);
    light.position.set(cx - 260, 0, cz + 1080);
    light.scale.setScalar(1.6);
    scene.add(light);
    if (G.applyInk) G.applyInk(light, 0.12);
    if (light.userData.beacon) G._beacons.push(light.userData.beacon);

    const wheel = G.buildFerrisWheel(mats);
    wheel.position.set(cx + 340, 20, cz + 1040);
    wheel.scale.setScalar(1.3);
    scene.add(wheel);
    if (G.applyInk) G.applyInk(wheel, 0.12);
    G._ferris.push(wheel);

    /* mountains behind the ocean */
    const mtn = G.buildMountainRange(mats, 21);
    mtn.position.set(cx, 0, cz + 2600);
    mtn.scale.set(1.4, 1.2, 1);
    scene.add(mtn);

    /* city skyline to the west */
    const city = new (THREE().Group)();
    for (let i = 0; i < 4; i++) {
      const blk = G.buildCityBlock(mats, 30 + i);
      blk.position.set((i - 1.5) * 80, 0, (i % 2) * 40);
      city.add(blk);
    }
    city.position.set(cx - 1400, 0, cz + 200);
    city.scale.setScalar(1.8);
    scene.add(city);
    if (G.applyInk) G.applyInk(city, 0.14);

    /* inland radio tower + water tower */
    const radio = G.buildRadioTower(mats);
    radio.position.set(cx + 980, 0, cz - 700);
    scene.add(radio);
    if (G.applyInk) G.applyInk(radio, 0.1);
    if (radio.userData.beacon) G._beacons.push(radio.userData.beacon);

    const tower = G.buildWaterTower(mats);
    tower.position.set(cx + 620, 0, cz - 200);
    tower.scale.setScalar(1.4);
    scene.add(tower);
    if (G.applyInk) G.applyInk(tower, 0.12);

    /* power lines along the east edge */
    const lines = G.buildPowerLine(mats, 12);
    lines.position.set(cx + 900, 0, cz - 200);
    lines.rotation.y = 0.15;
    scene.add(lines);

    /* second mountain ridge north */
    const mtn2 = G.buildMountainRange(mats, 44);
    mtn2.position.set(cx + 400, -5, cz - 1600);
    mtn2.scale.set(1.2, 0.9, 1);
    scene.add(mtn2);

    /* palm grove along the beach so the coast shot isn't an empty lawn */
    if (!G._palms) G._palms = [];
    for (let i = 0; i < 32; i++) {
      const palm = G.buildPalm(mats, 200 + i);
      const px = cx - 420 + (i * 55) + ((i * 17) % 40);
      const pz = cz + 880 + ((i * 29) % 160);
      palm.position.set(px, 0, pz);
      palm.scale.setScalar(1.15 + (i % 5) * 0.12);
      palm.rotation.y = (i * 0.7);
      scene.add(palm);
      if (G.applyInk) G.applyInk(palm, 0.07);
      G._palms.push(palm);
    }

    /* Comic grass tufts + pebbles so the yards match the graveyard's inked ground. */
    if (G.populateSuburbGround) G.populateSuburbGround(scene, mats, Tck);

    if (G.applyInk) {
      if (G.applyInk) G.applyInk(mtn, 0.55);
      if (mtn2 && G.applyInk) G.applyInk(mtn2, 0.5);
    }
  };

  G.populateBirds = function (scene, Tck) {
    G._birds = [];
    const cx = Tck.size / 2, cz = Tck.size / 2;
    const n = G.quality === "low" ? 10 : 28;
    for (let i = 0; i < n; i++) {
      const b = G.buildBird();
      const a = (i / n) * Math.PI * 2;
      const r = 180 + (i % 7) * 70;
      b.position.set(cx + Math.cos(a) * r, 28 + (i % 5) * 8, cz + Math.sin(a) * r);
      b.userData.orbit = { cx: cx + (i % 3 - 1) * 200, cz: cz + ((i * 2) % 5 - 2) * 180, r: r, a: a, w: 0.12 + (i % 5) * 0.03, h: b.position.y };
      b.scale.setScalar(2.2);
      scene.add(b);
      G._birds.push(b);
    }
    /* extra flock over the beach so scenery shots read birds clearly */
    const cn = G.quality === "low" ? 4 : 10;
    for (let i = 0; i < cn; i++) {
      const b = G.buildBird();
      const a = (i / cn) * Math.PI * 2;
      const r = 90 + (i % 4) * 40;
      b.position.set(cx + Math.cos(a) * r, 36 + (i % 4) * 8, cz + 980 + Math.sin(a) * r);
      b.userData.orbit = { cx: cx + 40, cz: cz + 980, r: r, a: a, w: 0.16 + (i % 3) * 0.04, h: b.position.y };
      b.scale.setScalar(2.6);
      scene.add(b);
      G._birds.push(b);
    }
  };

  G.tickScenery = function (dt, time) {
    G._birds.forEach((b, i) => {
      const o = b.userData.orbit;
      if (!o) return;
      o.a += o.w * dt;
      b.position.x = o.cx + Math.cos(o.a) * o.r;
      b.position.z = o.cz + Math.sin(o.a) * o.r;
      b.position.y = o.h + Math.sin(time * 1.3 + i) * 1.5;
      b.rotation.y = -o.a + Math.PI / 2;
      if (b.userData.wings) b.userData.wings.rotation.z = Math.sin(time * 12 + i) * 0.45;
    });
    if (G._palms) {
      G._palms.forEach((p, i) => {
        if (!p.userData.fronds) return;
        p.userData.fronds.forEach((f, k) => {
          f.rotation.z = Math.sin(time * 1.1 + i + k) * 0.08;
          f.rotation.x = (f.userData.baseX || f.rotation.x) + Math.sin(time * 0.9 + k) * 0.04;
        });
      });
    }
    G._beacons.forEach((b, i) => {
      if (b.material) b.material.emissiveIntensity = 1.5 + Math.sin(time * (i ? 4 : 2.4)) * 2.2;
    });
    G._ferris.forEach((w) => {
      if (w.userData.wheel) w.userData.wheel.rotation.z += dt * 0.15;
      if (w.userData.ring) w.userData.ring.rotation.z += dt * 0.15;
    });
    if (G._sparkles && G._sparkles.material) {
      G._sparkles.material.opacity = 0.35 + Math.sin(time * 3) * 0.25;
    }
    if (G._lakeDuck) {
      const d = G._lakeDuck;
      const o = d.userData.bob || { y: 0.6, x: 0, z: 0 };
      d.position.y = o.y + Math.sin(time * 2.2) * 0.12;
      d.rotation.y = (d.userData.baseYaw || 0) + Math.sin(time * 0.6) * 0.35;
    }
    if (G._lakeRipples) {
      G._lakeRipples.forEach(function (m, i) {
        if (!m.material) return;
        const u = (time * (0.08 + i * 0.03)) % 1;
        if (m.material.map) m.material.map.offset.y = u;
        m.material.opacity = 0.7 + Math.sin(time * 1.6 + i) * 0.12;
      });
    }
    if (G._lakeSplash && G.lakeSplashT > 0) {
      G._lakeSplash.visible = true;
      const u = G.lakeSplashT;
      G._lakeSplash.scale.setScalar(0.8 + (1 - u) * 2.4);
      G._lakeSplash.position.y = 1.2 + (1 - u) * 8;
      G._lakeSplash.children.forEach(function (ch, i) {
        if (ch.material) ch.material.opacity = Math.max(0, u * 0.9);
      });
    } else if (G._lakeSplash) {
      G._lakeSplash.visible = false;
    }
  };

  function toon(hex, extras) {
    return new (THREE().MeshToonMaterial)(Object.assign({
      color: hex, gradientMap: G._toonGrad || null,
    }, extras || {}));
  }

  G.makeShortcutSignTexture = function () {
    const { c, ctx } = G.makeCanvas(1024, 1024);
    ctx.fillStyle = "#ffd400";
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#110800";
    ctx.lineWidth = 56;
    ctx.strokeRect(28, 28, 968, 968);
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 16;
    ctx.strokeRect(70, 70, 884, 884);
    ctx.fillStyle = "#110800";
    ctx.font = "bold 150px Impact, Haettenschweiler, Arial Black, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SHORTCUT", 512, 200);
    ctx.font = "bold 92px Impact, Haettenschweiler, Arial Black, sans-serif";
    ctx.fillText("THIS WAY", 512, 340);
    /* Big black-and-yellow arrow pointing down (along the branch). */
    ctx.fillStyle = "#110800";
    ctx.beginPath();
    ctx.moveTo(512, 920);
    ctx.lineTo(860, 620);
    ctx.lineTo(680, 620);
    ctx.lineTo(680, 430);
    ctx.lineTo(344, 430);
    ctx.lineTo(344, 620);
    ctx.lineTo(164, 620);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffd400";
    ctx.beginPath();
    ctx.moveTo(512, 860);
    ctx.lineTo(760, 650);
    ctx.lineTo(620, 650);
    ctx.lineTo(620, 470);
    ctx.lineTo(404, 470);
    ctx.lineTo(404, 650);
    ctx.lineTo(264, 650);
    ctx.closePath();
    ctx.fill();
    const tx = G.texLinear(c);
    tx.colorSpace = THREE().SRGBColorSpace;
    return tx;
  };

  G.buildShortcutSign = function (mats) {
    const g = new (THREE().Group)();
    const post = toon(0x1a120c);
    const yellow = toon(0xffd400);
    g.add(box(0.9, 14, 0.9, post, -5.6, 7, 0));
    g.add(box(0.9, 14, 0.9, post,  5.6, 7, 0));
    g.add(box(13.2, 0.7, 0.7, post, 0, 13.6, 0));
    const tex = G.makeShortcutSignTexture();
    const face = new (THREE().MeshBasicMaterial)({ map: tex, color: 0xffffff });
    const board = box(12.4, 12.4, 0.55, yellow, 0, 8.8, 0);
    g.add(board);
    const decal = new (THREE().Mesh)(new (THREE().PlaneGeometry)(11.6, 11.6), face);
    decal.position.set(0, 8.8, 0.32);
    decal.userData.noOutline = true;
    g.add(decal);
    /* 3D arrow under the board, pointing down the road */
    const shaft = box(2.2, 0.35, 4.2, yellow, 0, 1.55, 3.4);
    g.add(shaft);
    const head = box(4.6, 0.35, 2.4, toon(0x110800), 0, 1.55, 6.2);
    g.add(head);
    if (G.applyInk) G.applyInk(g, 0.14);
    return g;
  };

  G.buildToastyLakeSign = function (mats) {
    const g = new (THREE().Group)();
    g.add(box(0.45, 7.2, 0.45, toon(0x4a3018), 0, 3.6, 0));
    const { c, ctx } = G.makeCanvas(1024, 384);
    ctx.fillStyle = "#ffd400";
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = "#110800";
    ctx.lineWidth = 36;
    ctx.lineJoin = "round";
    ctx.strokeRect(16, 16, 992, 352);
    ctx.fillStyle = "#110800";
    ctx.font = "bold 128px Impact, Haettenschweiler, Arial Black, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TOASTY LAKE", 512, 200);
    const tx = G.texLinear(c);
    tx.colorSpace = THREE().SRGBColorSpace;
    const face = new (THREE().MeshBasicMaterial)({ map: tx });
    g.add(box(9.6, 3.4, 0.35, toon(0xffd400), 0, 6.6, 0));
    const decal = new (THREE().Mesh)(new (THREE().PlaneGeometry)(9.2, 3.1), face);
    decal.position.set(0, 6.6, 0.22);
    decal.userData.noOutline = true;
    g.add(decal);
    if (G.applyInk) G.applyInk(g, 0.12);
    return g;
  };

  G.buildLakeDock = function (mats) {
    const g = new (THREE().Group)();
    const wood = toon(0x7a5a32);
    const dark = toon(0x3a2814);
    for (let i = 0; i < 6; i++) {
      g.add(box(1.6, 0.28, 8.5, wood, (i - 2.5) * 1.7, 0.55, 4.2));
    }
    g.add(box(11, 0.2, 0.4, dark, 0, 0.42, 0.4));
    g.add(box(11, 0.2, 0.4, dark, 0, 0.42, 8.0));
    g.add(box(0.45, 1.3, 0.45, dark, -5.1, 0.3, 0.6));
    g.add(box(0.45, 1.3, 0.45, dark,  5.1, 0.3, 0.6));
    g.add(box(0.45, 1.3, 0.45, dark, -5.1, 0.3, 8.0));
    g.add(box(0.45, 1.3, 0.45, dark,  5.1, 0.3, 8.0));
    if (G.applyInk) G.applyInk(g, 0.1);
    return g;
  };

  G.buildDuck = function (mats) {
    const g = new (THREE().Group)();
    const body = toon(0xffd24a);
    const beak = toon(0xff7a18);
    const ink = toon(0x110800);
    g.add(box(0.9, 0.55, 1.25, body, 0, 0.4, 0));
    const head = new (THREE().Mesh)(new (THREE().SphereGeometry)(0.38, 10, 8), body);
    head.position.set(0, 0.85, 0.55);
    g.add(head);
    g.add(box(0.28, 0.18, 0.5, beak, 0, 0.78, 0.95));
    const eyeL = new (THREE().Mesh)(new (THREE().SphereGeometry)(0.07, 6, 6), ink);
    eyeL.position.set(-0.16, 0.95, 0.78);
    eyeL.userData.noOutline = true;
    g.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.16;
    g.add(eyeR);
    if (G.applyInk) G.applyInk(g, 0.07);
    return g;
  };

  G.buildReed = function (mats, seed) {
    const g = new (THREE().Group)();
    const rnd = G.seeded(seed || 3);
    const stem = toon(0x3a6a28);
    const head = toon(0x6a3a14);
    const n = 3 + (seed % 3);
    for (let i = 0; i < n; i++) {
      const h = 2.4 + rnd() * 2.2;
      const x = (rnd() - 0.5) * 1.4, z = (rnd() - 0.5) * 1.4;
      const lean = (rnd() - 0.5) * 0.25;
      g.add(box(0.12, h, 0.12, stem, x, h * 0.5, z, 0, 0, lean));
      g.add(box(0.22, 0.7, 0.22, head, x + lean * h * 0.5, h + 0.2, z));
    }
    if (G.applyInk) G.applyInk(g, 0.06);
    return g;
  };

  G.buildShoreRock = function (mats, seed) {
    const rnd = G.seeded(seed || 1);
    const mat = toon(seed % 2 ? 0xa8a0b4 : 0x9890a8);
    const m = new (THREE().Mesh)(new (THREE().DodecahedronGeometry)(0.9 + rnd() * 1.1, 0), mat);
    m.scale.set(1 + rnd() * 0.6, 0.55 + rnd() * 0.5, 0.9 + rnd() * 0.5);
    m.rotation.set(rnd(), rnd() * 6, rnd());
    m.castShadow = true;
    const g = new (THREE().Group)();
    g.add(m);
    if (G.applyInk) G.applyInk(g, 0.1);
    return g;
  };

  G.populateSuburbGround = function (scene, mats, Tck) {
    const THREE = window.THREE;
    const blade = new THREE.PlaneGeometry(0.9, 1.4);
    blade.rotateX(-Math.PI * 0.08);
    const matA = new THREE.MeshToonMaterial({
      color: 0x4cb83e, gradientMap: G._toonGrad || null, side: THREE.DoubleSide,
    });
    const matB = new THREE.MeshToonMaterial({
      color: 0x7ad85a, gradientMap: G._toonGrad || null, side: THREE.DoubleSide,
    });
    const rockMat = new THREE.MeshToonMaterial({ color: 0x4cc040, gradientMap: G._toonGrad || null }); /* bubbly bush */
    const dummy = new THREE.Object3D();
    const rnd = G.seeded(202);
    const tufts = [], tuftsB = [], rocks = [];
    const SIZE = Tck.size;
    const typ = Tck.typ;
    function typAt(x, y) {
      const ix = x | 0, iy = y | 0;
      if (ix < 0 || iy < 0 || ix >= SIZE || iy >= SIZE) return 0;
      return typ[iy * SIZE + ix];
    }
    for (let i = 0; i < 1500; i++) {
      const x = 80 + rnd() * (SIZE - 160);
      const z = 80 + rnd() * (SIZE - 160);
      const t = typAt(x, z);
      if (t === 1 || t === 2 || t === 4 || t === 5) continue; /* road / water */
      const item = {
        x: x, y: 0.4 + rnd() * 0.3, z: z,
        ry: rnd() * Math.PI * 2,
        sx: 0.8 + rnd() * 1.1, sy: 0.7 + rnd() * 1.3, sz: 0.8 + rnd() * 0.6,
      };
      (i % 3 === 0 ? tuftsB : tufts).push(item);
    }
    for (let i = 0; i < 160; i++) {
      const x = 80 + rnd() * (SIZE - 160);
      const z = 80 + rnd() * (SIZE - 160);
      const t = typAt(x, z);
      if (t === 1 || t === 2 || t === 5) continue;
      rocks.push({
        x: x, y: 0.2, z: z, ry: rnd() * 6,
        sx: 0.7 + rnd() * 1.1, sy: 0.45 + rnd() * 0.55, sz: 0.7 + rnd() * 1.0,
      });
    }
    function inst(geo, mat, list) {
      if (!list.length) return;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      mesh.castShadow = false;
      mesh.frustumCulled = false;
      mesh.userData.keepForPhoto = true;
      list.forEach(function (t, i) {
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.ry || 0, 0);
        dummy.scale.set(t.sx || 1, t.sy || 1, t.sz || 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      scene.add(mesh);
    }
    inst(blade, matA, tufts);
    inst(blade, matB, tuftsB);
    inst(new THREE.SphereGeometry(1.15, 14, 10), rockMat, rocks); /* round bubbly bushes */
  };
})(window.TK = window.TK || {});

