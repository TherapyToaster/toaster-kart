/* TKS: Toaster Town — a kart loop through Coty's Toaster Town (the living
   crumb town on therapytoaster.com): Main Street with Toaster HQ, the
   ARTCADE, Toasty Diner, Merch Shop and Vet Hall; Toaster Radio's tower on
   East Avenue; The Crypt and NO SIGNAL up north; the Skull Bowl shortcut
   with a jump; toast and skull townsfolk; a launch pad with a rocket.
   Hazards: toast crossing Main Street, diner butter spills, skate cones. */
(function (G) {
  function THREE() { return window.THREE; }
  const K = G.kit;

  const RAW = [
    [420, 1560], [700, 1572], [980, 1574], [1260, 1566], [1500, 1540],
    [1640, 1460], [1694, 1300], [1700, 1120], [1684, 960],
    [1620, 830], [1500, 770], [1360, 774], [1240, 820],
    [1150, 650], [1178, 470], [1090, 330], [910, 300], [730, 350],
    [580, 470], [482, 610], [444, 760],
    [520, 900], [640, 984], [646, 1104], [526, 1188],
    [404, 1284], [366, 1424],
  ];
  const SHORTCUT = [[1244, 822], [1110, 772], [980, 714], [840, 664], [700, 646], [570, 668], [474, 712]];

  function ground(rnd, x, y) {
    const n = rnd();
    /* town lawns with a faint street grid */
    let r = 44, g = 74, b = 34;
    if (n > 0.7) { r = 52; g = 84; b = 38; } else if (n < 0.3) { r = 38; g = 64; b = 30; }
    if (x % 128 < 2 || y % 128 < 2) { r += 30; g += 26; b += 22; }
    return [r, g, b];
  }

  function build() {
    return G.buildKitTrack({
      id: "town", theme: "town", name: "Toaster Town", short: "Toaster Town", laps: 3, seed: 5151,
      raw: RAW, roadW: 92, ground: ground, tod: "day",
      shoulder: [120, 116, 108], road: [46, 46, 52], edge: [236, 236, 240], dash: [255, 212, 0],
      boostAt: [0.13, 0.38, 0.79],
      jumpAt: [0.56],
      itemAt: [0.08, 0.3, 0.47, 0.66, 0.9],
      checks: 14,
      shortcuts: [{ pts: SHORTCUT, w: 54, name: "SKULL BOWL CUT", jump: 0.42, boostAt: [0.12] }],
      extra: function (T) {
        const tm = function () { return (G.race && G.race.timer) || 0; };
        /* Crosswalk toast: three slices walking back and forth across Main Street */
        const cw = T.pointAt(0.2 * T.total);
        T.crosswalk = { x: cw.x, y: cw.y, dx: cw.dx, dy: cw.dy };
        for (let i = 0; i < 3; i++) {
          const h = { kind: "spin", r: 8, spin: 0.6, burst: "crumb", x: cw.x, y: cw.y, toast: true, phase: i * 2.1 };
          h.update = function (t) {
            const off = Math.sin(t * 0.55 + h.phase) * (T.roadW * 0.62);
            const along = (i - 1) * 11;
            h.x = cw.x + cw.dx * along - cw.dy * off;
            h.y = cw.y + cw.dy * along + cw.dx * off;
            h.face = Math.cos(t * 0.55 + h.phase) >= 0 ? 1 : -1;
          };
          h.update(i);
          T.hazards.push(h);
        }
        /* Diner butter spills in the west chicane */
        [0.865, 0.885].forEach(function (f, i) {
          const p = T.pointAt(f * T.total);
          const lane = i ? 20 : -18;
          T.hazards.push({ kind: "spin", r: 9, spin: 0.75, burst: "butter", butter: true,
            x: p.x - p.dy * lane, y: p.y + p.dx * lane });
        });
        /* Skate cones in the Skull Bowl cut: bump hazards */
        const sc = T.shortcuts[0];
        [0.62, 0.74].forEach(function (f, i) {
          const p = G.kitAt(sc.path, f * sc.total);
          const lane = i ? 13 : -13;
          T.hazards.push({ kind: "bump", r: 4.5, push: 120, cone: true, x: p.x - p.dy * lane, y: p.y + p.dx * lane });
        });
        T.keepClear = [{ x: 1500, y: 470, r: 70 }];
        void tm;
      },
    });
  }

  /* ---------- buildings ---------- */
  const _facadeCache = {};
  function facadeTex(o) {
    const key = [o.wall, o.awning, o.rows, o.cols, (o.seed || 0) % 3].join("|");
    if (_facadeCache[key] && _facadeCache[key].image) return _facadeCache[key];
    return (_facadeCache[key] = facadeTexRaw(o));
  }
  function facadeTexRaw(o) {
    const w = 512, h = 512;
    const { c, ctx } = G.makeCanvas(w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = o.wall; ctx.fillRect(0, 0, w, h);
    /* brick / siding texture */
    ctx.globalAlpha = 0.12;
    for (let y = 0; y < h; y += 16) {
      ctx.fillStyle = (y / 16) % 2 ? "#000" : "#fff";
      ctx.fillRect(0, y, w, 2);
    }
    ctx.globalAlpha = 1;
    const rows = o.rows || 2, cols = o.cols || 4;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const ww = w / cols * 0.6, wh = (h * 0.62) / rows * 0.55;
        const x = (k + 0.2) * (w / cols), y = 40 + r * (h * 0.62 / rows);
        ctx.fillStyle = "#1a1410"; ctx.fillRect(x - 4, y - 4, ww + 8, wh + 8);
        const lit = (r + k + (o.seed || 0)) % 3 !== 0;
        ctx.fillStyle = lit ? "#ffe2a0" : "#5a7890";
        ctx.fillRect(x, y, ww, wh);
        ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(x, y, ww * 0.35, wh);
      }
    }
    /* storefront */
    ctx.fillStyle = "#14161a"; ctx.fillRect(0, h * 0.7, w, h * 0.3);
    ctx.fillStyle = "#ffe8b0"; ctx.fillRect(w * 0.06, h * 0.74, w * 0.36, h * 0.22);
    ctx.fillRect(w * 0.58, h * 0.74, w * 0.36, h * 0.22);
    ctx.fillStyle = "#2a2018"; ctx.fillRect(w * 0.44, h * 0.74, w * 0.12, h * 0.26);
    /* awning stripes */
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 ? (o.awning || "#ffd400") : "#111";
      ctx.fillRect(i * w / 16, h * 0.66, w / 16, h * 0.05);
    }
    return K.canvasTex(c);
  }
  function building(o) {
    const g = new (THREE().Group)();
    const tex = facadeTex(o);
    const front = K.std(0xffffff, { map: tex, roughness: 0.8 });
    const side = K.std(o.wall, { roughness: 0.85 });
    const roof = K.std(o.roof || 0x3a3430, { roughness: 0.9 });
    const W = o.w, D = o.d, H = o.h;
    const body = new (THREE().Mesh)(new (THREE().BoxGeometry)(W, H, D), [side, side, roof, roof, front, side]);
    body.position.y = H / 2;
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    g.add(K.box(W + 1.2, 1.2, D + 1.2, K.std(o.trim || 0x222222), 0, H + 0.6, 0));
    if (o.sign) {
      const sb = K.signBoard(o.sign, Math.min(W * 0.9, 34), o.signH || 7, { neon: true, color: o.neon || "#ffd400", core: "#fff6d0", bg: "#08060a", border: o.neon || "#ffd400", glow: 1.25 });
      sb.position.set(0, H + 1.2 + (o.signH || 7) / 2 + 0.6, D / 2 - 1);
      g.add(sb);
      g.userData.sign = sb;
    }
    if (o.art) {
      const ap = K.artPanel(o.art, o.artW || 10, o.artH || 10, { glow: 0.5 });
      ap.position.set(o.artX || 0, o.artY || H * 0.42, D / 2 + 0.3);
      g.add(ap);
    }
    return g;
  }

  /* ---------- townsfolk ---------- */
  function toastFolk(burnt) {
    const g = new (THREE().Group)();
    const shape = new (THREE().Shape)();
    shape.moveTo(-2.2, 0); shape.lineTo(2.2, 0); shape.lineTo(2.2, 3.2);
    shape.absarc(1.25, 3.4, 1.1, 0, Math.PI, false);
    shape.absarc(-1.25, 3.4, 1.1, 0, Math.PI, false);
    shape.lineTo(-2.2, 0);
    const geo = new (THREE().ExtrudeGeometry)(shape, { depth: 0.9, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.2, bevelSegments: 2 });
    geo.translate(0, 0, -0.45);
    const crust = new (THREE().Mesh)(geo, K.std(burnt ? 0x5a3418 : 0xb8742c, { roughness: 0.9 }));
    crust.position.y = 1.4;
    g.add(crust);
    const inner = new (THREE().Mesh)(new (THREE().ShapeGeometry)(shape), K.std(burnt ? 0x8a5a30 : 0xf0c070, { roughness: 0.95 }));
    inner.scale.set(0.84, 0.84, 1);
    inner.position.set(0, 1.75, 0.72);
    g.add(inner);
    const eyeM = K.std(0x111111);
    g.add(K.box(0.42, 0.7, 0.2, eyeM, -0.7, 4.0, 0.8));
    g.add(K.box(0.42, 0.7, 0.2, eyeM, 0.7, 4.0, 0.8));
    g.add(K.box(1.2, 0.22, 0.2, eyeM, 0, 3.1, 0.8));
    const legM = K.std(0x2a2018);
    const l1 = K.box(0.4, 1.4, 0.4, legM, -0.8, 0.7, 0), l2 = K.box(0.4, 1.4, 0.4, legM, 0.8, 0.7, 0);
    g.add(l1, l2);
    g.userData.legs = [l1, l2];
    return g;
  }
  function skullFolk() {
    const g = new (THREE().Group)();
    const bone = K.std(0xf2e6c8, { roughness: 0.6 });
    const head = new (THREE().Mesh)(new (THREE().SphereGeometry)(1.6, 14, 10), bone);
    head.position.y = 4.2; head.castShadow = true;
    g.add(head);
    g.add(K.box(1.8, 1.0, 1.6, bone, 0, 3.0, 0.1));
    const eyeM = K.std(0x0a0a0a);
    [-0.6, 0.6].forEach(function (x) {
      const e = new (THREE().Mesh)(new (THREE().SphereGeometry)(0.45, 8, 6), eyeM);
      e.position.set(x, 4.3, 1.32); g.add(e);
    });
    g.add(K.box(1.8, 2.2, 1.0, K.std(0xffd400), 0, 1.6, 0)); /* yellow jacket */
    const legM = K.std(0x1a1a1a);
    const l1 = K.box(0.45, 0.9, 0.45, legM, -0.5, 0.45, 0), l2 = K.box(0.45, 0.9, 0.45, legM, 0.5, 0.45, 0);
    g.add(l1, l2);
    g.userData.legs = [l1, l2];
    return g;
  }
  function rocket() {
    const g = new (THREE().Group)();
    const steel = K.std(0xd8dadf, { metalness: 0.8, roughness: 0.25, envMap: G.envMap || null });
    g.add(K.cyl(3.2, 3.2, 34, 20, steel, 0, 21, 0));
    const nose = new (THREE().Mesh)(new (THREE().ConeGeometry)(3.2, 9, 20), steel);
    nose.position.y = 42.5; nose.castShadow = true; g.add(nose);
    [0, 1, 2, 3].forEach(function (i) {
      const fin = K.box(0.4, 7, 4, steel, 0, 8, 0);
      fin.position.set(Math.cos(i * Math.PI / 2) * 3.4, 7, Math.sin(i * Math.PI / 2) * 3.4);
      fin.rotation.y = -i * Math.PI / 2;
      g.add(fin);
    });
    const band = K.cyl(3.26, 3.26, 2, 20, K.std(0xffd400), 0, 30, 0);
    g.add(band);
    const pad = K.cyl(12, 13, 2.4, 24, K.std(0x5a5a60, { roughness: 0.9 }), 0, 1.2, 0);
    g.add(pad);
    const tower = K.box(2.2, 46, 2.2, K.std(0x30343a, { metalness: 0.5 }), 8, 23, 0);
    g.add(tower);
    return g;
  }
  function radioTower() {
    const g = new (THREE().Group)();
    const red = K.std(0xd8302a), white = K.std(0xf0f0f0);
    for (let i = 0; i < 8; i++) {
      const s = 1 - i * 0.09;
      g.add(K.box(3.2 * s, 9, 3.2 * s, i % 2 ? white : red, 0, 4.5 + i * 9, 0));
    }
    const beacon = new (THREE().Mesh)(new (THREE().SphereGeometry)(1.4, 10, 8), K.glow(0xff2a2a, 3));
    beacon.position.y = 76;
    g.add(beacon);
    g.userData.beacon = beacon;
    const hut = building({ w: 22, d: 16, h: 9, wall: "#2c2a34", awning: "#ff4d4d", sign: ["TOASTER RADIO"], neon: "#ffd400", signH: 5, seed: 2 });
    hut.position.set(0, 0, 14);
    g.add(hut);
    const onair = K.signBoard(["ON AIR"], 9, 3, { neon: true, color: "#ff4d4d", core: "#ffd6d6", bg: "#0a0405", border: "#ff4d4d", glow: 1.6 });
    onair.position.set(0, 4.5, 22.4);
    g.add(onair);
    g.userData.onair = onair;
    return g;
  }
  function skullBowl() {
    /* a shallow concrete skate bowl beside the cut, with a neon skull sign */
    const g = new (THREE().Group)();
    const conc = K.std(0xbab4a8, { roughness: 0.9 });
    const rim = new (THREE().Mesh)(new (THREE().TorusGeometry)(26, 2.2, 8, 40), K.std(0xd8d2c4));
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.8; g.add(rim);
    const dish = new (THREE().Mesh)(new (THREE().SphereGeometry)(26, 32, 10, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38), conc);
    dish.scale.y = 0.25; dish.position.y = 6.6; dish.material.side = THREE().DoubleSide; g.add(dish);
    const sign = K.signBoard(["SKULL BOWL"], 22, 6, { neon: true, color: "#ff3bd4", core: "#fff", bg: "#0a0410", border: "#00f0ff", glow: 1.4 });
    sign.position.set(0, 12, -30);
    g.add(sign);
    g.add(K.box(0.8, 9, 0.8, K.std(0x222222), -9, 4.5, -30), K.box(0.8, 9, 0.8, K.std(0x222222), 9, 4.5, -30));
    return g;
  }

  /* ---------- populate ---------- */
  function populate(root, mats, T) {
    const grp = new (THREE().Group)();
    grp.name = "toaster-town";
    root.add(grp);
    const real = G.isReal && G.isReal();
    function place(obj, x, y, faceX, faceY) {
      obj.position.x = x; obj.position.z = y;
      if (faceX != null) obj.rotation.y = Math.atan2(faceX - x, faceY - y);
      grp.add(obj);
      return obj;
    }
    function faceRoad(obj, x, y) {
      const p = T.pointAt(T.nearestS(x, y));
      return place(obj, x, y, p.x, p.y);
    }
    function along(f, side, d) { return T.sidePoint(f, side, d); }

    /* sidewalks along the whole loop */
    const walkMat = K.std(0xb8b2a6, { roughness: 0.92 });
    [1, -1].forEach(function (side) {
      const pts = [];
      for (let i = 0; i <= T.path.length; i += 2) {
        const p = T.path[i % T.path.length];
        const d = T.roadW / 2 + 16;
        pts.push({ x: p.x - p.dy * side * d, y: p.y + p.dx * side * d });
      }
      grp.add(K.ribbon(pts, 12, walkMat, 0.08));
    });
    /* shortcut paving: weathered skate-park concrete */
    const sc = T.shortcuts[0];
    grp.add(K.ribbon(sc.path, sc.w, K.std(0x8a857c, { roughness: 0.95 }), 0.1));

    /* Main Street storefronts (outside, south side, facing north) */
    const shops = [
      { f: 0.035, sign: ["TOASTY DINER"], wall: "#c84a3a", neon: "#ff5a3a", art: "posterDiner", artW: 14, artH: 8, w: 30 },
      { f: 0.085, sign: ["MERCH", "SHOP"], wall: "#2e3a5a", neon: "#00e0ff", awning: "#00e0ff", w: 26 },
      { f: 0.135, sign: ["ARTCADE"], wall: "#1c1a2a", neon: "#00f0ff", art: "posterKart", artW: 14, artH: 8, w: 36, h: 22 },
      { f: 0.25, sign: ["THERAPY TOASTER"], wall: "#202024", neon: "#ffd400", art: "logo", artW: 16, artH: 5.7, artY: 26, w: 40, h: 30, hq: true },
      { f: 0.31, sign: ["VET HALL"], wall: "#5a4a3a", neon: "#ffd400", w: 26, h: 14 },
    ];
    shops.forEach(function (s, i) {
      const pt = along(s.f, -1, T.roadW / 2 + 48);
      const b = building({ w: s.w || 28, d: 24, h: s.h || 16, wall: s.wall, awning: s.awning, sign: s.sign, neon: s.neon, art: s.art, artW: s.artW, artH: s.artH, artY: s.artY, seed: i });
      faceRoad(b, pt.x, pt.y);
      T.landmarks.push({ name: s.sign.join(" "), x: pt.x, y: pt.y });
    });
    /* north side of Main Street: Toasty Home + houses */
    [0.06, 0.16, 0.21].forEach(function (f, i) {
      const pt = along(f, 1, T.roadW / 2 + 46);
      const b = building({ w: 22, d: 20, h: 11, wall: ["#e8d8b8", "#b8d0e0", "#e0c0c8"][i], roof: 0x5a3a30, awning: "#ffd400",
        sign: i === 0 ? ["TOASTY HOME"] : null, neon: "#ffd400", signH: 5, seed: 5 + i, rows: 1, cols: 3 });
      faceRoad(b, pt.x, pt.y);
    });
    /* The Crypt + NO SIGNAL up north (outside the north bulge) */
    if (G.buildCrypt) {
      const pt = along(0.45, -1, T.roadW / 2 + 60);
      const crypt = G.buildCrypt(mats);
      crypt.scale.setScalar(1.6);
      faceRoad(crypt, pt.x, pt.y);
      crypt.position.y = 1.2;
      T.landmarks.push({ name: "THE CRYPT", x: pt.x, y: pt.y });
      const cp = K.artPanel("posterCrypt", 15, 8, { glow: 0.6 });
      const pt2 = along(0.43, -1, T.roadW / 2 + 22);
      cp.position.y = 9;
      faceRoad(cp, pt2.x, pt2.y);
      grp.add(K.box(0.6, 9, 0.6, K.std(0x222222), pt2.x, 4.5, pt2.y));
    }
    {
      const pt = along(0.5, -1, T.roadW / 2 + 50);
      const b = building({ w: 26, d: 22, h: 15, wall: "#1a1c22", neon: "#00f0ff", sign: ["NO SIGNAL"], art: "posterSignal", artW: 14, artH: 8.7, seed: 9 });
      faceRoad(b, pt.x, pt.y);
      T.landmarks.push({ name: "NO SIGNAL", x: pt.x, y: pt.y });
    }
    /* Toaster Radio tower on East Avenue (outside, east) */
    {
      const pt = along(0.235 + 0.0, 1, 0);
      void pt;
      const rp = along(0.27, 1, T.roadW / 2 + 70);
      const tower = radioTower();
      faceRoad(tower, rp.x, rp.y);
      G._townRadio = tower;
      T.landmarks.push({ name: "TOASTER RADIO", x: rp.x, y: rp.y });
    }
    /* Launch pad, north-east */
    {
      const r = rocket();
      place(r, 1500, 470);
      G._townRocket = r;
      T.landmarks.push({ name: "LAUNCH PAD", x: 1500, y: 470 });
    }
    /* Skull Bowl beside the cut, plus graffiti panels of Coty's skullz */
    {
      const p = G.kitAt(sc.path, 0.3 * sc.total);
      const bowl = skullBowl();
      place(bowl, p.x - p.dy * 52, p.y + p.dx * 52, p.x, p.y);
      ["skzPop", "skzNeon", "skzRed"].forEach(function (key, i) {
        const q = G.kitAt(sc.path, (0.5 + i * 0.13) * sc.total);
        const side = i % 2 ? 1 : -1;
        const panel = K.artPanel(key, 9, 9, { glow: 0.45 });
        panel.position.y = 6;
        place(panel, q.x - q.dy * side * (sc.w / 2 + 7), q.y + q.dx * side * (sc.w / 2 + 7), q.x, q.y);
        grp.add(K.box(0.5, 6, 0.5, K.std(0x222222), panel.position.x, 3, panel.position.z));
      });
      /* shortcut entrance sign */
      const e = sc.entry;
      const sign = K.signBoard(["SKULL BOWL CUT", "SHORTCUT"], 16, 6, { color: "#ffd400", bg: "#111", glow: 0.9 });
      sign.position.y = 9;
      place(sign, e.x + 10, e.y - 40, e.x + 60, e.y);
      grp.add(K.box(0.6, 9, 0.6, K.std(0x222222), sign.position.x, 4.5, sign.position.z));
    }
    /* Crosswalk stripes + toast crossing sign */
    {
      const c = T.crosswalk;
      const stripeM = K.std(0xf2f2f2, { roughness: 0.6 });
      for (let i = -4; i <= 4; i++) {
        const st = K.box(T.roadW * 0.95, 0.06, 3.2, stripeM, c.x + c.dx * i * 0.1, 0.12, c.y + c.dy * i * 0.1);
        st.position.x = c.x + c.dx * (i * 5.5);
        st.position.z = c.y + c.dy * (i * 5.5);
        st.rotation.y = Math.atan2(c.dx, c.dy);
        st.castShadow = false;
        grp.add(st);
      }
      const sg = K.signBoard(["TOAST", "CROSSING"], 8, 6, { color: "#111", bg: "#ffd400", border: "#111", glow: 0.35 });
      sg.position.y = 7;
      place(sg, c.x - c.dy * (T.roadW / 2 + 8) - c.dx * 30, c.y + c.dx * (T.roadW / 2 + 8) - c.dy * 30, c.x - c.dx * 80, c.y - c.dy * 80);
      grp.add(K.box(0.5, 7, 0.5, K.std(0x333333), sg.position.x, 3.5, sg.position.z));
    }
    /* street lamps both sides every ~90 units */
    {
      const poleGeo = new (THREE().CylinderGeometry)(0.3, 0.4, 13, 6); poleGeo.translate(0, 6.5, 0);
      const headGeo = new (THREE().BoxGeometry)(1.6, 0.6, 3.2); headGeo.translate(0, 13, 1.2);
      const list = [];
      for (let s = 0; s < T.total; s += 95) {
        const p = T.pointAt(s);
        [1, -1].forEach(function (side) {
          const d = T.roadW / 2 + 9;
          const x = p.x - p.dy * side * d, y = p.y + p.dx * side * d;
          list.push({ x: x, y: y, ry: Math.atan2(p.x - x, p.y - y) });
        });
      }
      grp.add(K.instanced(poleGeo, K.std(0x2a2c30, { metalness: 0.6, roughness: 0.4 }), list));
      grp.add(K.instanced(headGeo, K.glow(0xfff0c8, 1.3), list, { shadow: false }));
    }
    /* parked stainless trucks along East Avenue (no badges) */
    {
      const truckM = K.std(0xd6d6d8, { metalness: 0.6, roughness: 0.32, envMap: G.envMap || null });
      const tireM = K.std(0x18181a);
      for (let i = 0; i < 4; i++) {
        const p = along(0.29 + i * 0.03, -1, T.roadW / 2 + 22);
        const g = new (THREE().Group)();
        const shape = new (THREE().Shape)();
        shape.moveTo(-14, 1.8); shape.lineTo(14, 1.8); shape.lineTo(14, 5.2); shape.lineTo(-1, 9.6); shape.lineTo(-14, 6.6); shape.lineTo(-14, 1.8);
        const geo = new (THREE().ExtrudeGeometry)(shape, { depth: 11, bevelEnabled: false });
        geo.translate(0, 0, -5.5);
        const body = new (THREE().Mesh)(geo, truckM); body.castShadow = true;
        g.add(body);
        g.add(K.box(0.3, 0.5, 10.4, K.glow(0xf4f8ff, 2.4), 14.05, 5.0, 0));
        [[-9, 1], [9, 1]].forEach(function (w) {
          [5.3, -5.3].forEach(function (z) {
            const t = K.cyl(2.6, 2.6, 1.8, 16, tireM, w[0], 2.6, z);
            t.rotation.x = Math.PI / 2; g.add(t);
          });
        });
        g.scale.setScalar(0.62);
        place(g, p.x, p.y);
        g.rotation.y = Math.atan2(p.dx, p.dy) - Math.PI / 2;
      }
    }

    /* ---------- Town infill: fill the grass between landmarks ----------
       Storefront rows, back-row towers with rooftop neon from the Toaster Town
       page's city signs, street props (toast carts, glitched TV stacks,
       poster billboards) and a neon skyline ring around the map edge. */
    {
      const T3 = THREE();
      const taken = T.landmarks.map(function (l) { return { x: l.x, y: l.y, r: 56 }; })
        .concat((T.keepClear || []).map(function (k) { return { x: k.x, y: k.y, r: k.r + 20 }; }))
        .concat(T.hazards.map(function (h) { return { x: h.x, y: h.y, r: 30 }; }));
      const free = function (x, y, r, clearRoad) {
        if (x < 50 || y < 50 || x > 1998 || y > 1998) return false;
        if (T.isWater && T.isWater(x, y)) return false;
        if (T.distToRoad(x, y) < clearRoad) return false;
        for (let i = 0; i < taken.length; i++) {
          const t = taken[i];
          if (Math.hypot(t.x - x, t.y - y) < t.r + r) return false;
        }
        return true;
      };
      const claim = function (x, y, r) { taken.push({ x: x, y: y, r: r }); (T.keepClear = T.keepClear || []).push({ x: x, y: y, r: r }); };
      const SIGNS = [
        { sign: ["TOASTY BROS"], neon: "#ffd400", wall: "#3a2a4a" },
        { sign: ["BURNT", "OFFERINGS"], neon: "#ff3b3b", wall: "#2a1a1a" },
        { sign: ["TOASTED"], neon: "#29e7ff", wall: "#1e2a3a" },
        { sign: ["SKULLZ"], neon: "#ff3b3b", wall: "#1a1a22" },
        { sign: ["CRUMB", "DUNGEON"], neon: "#ffb020", wall: "#4a3420" },
        { sign: ["TOASTER PIT"], neon: "#ffb020", wall: "#2a2030" },
        { sign: ["TOASTER", "KART"], neon: "#29e7ff", wall: "#20283a" },
        { sign: ["PROUDLY", "VETERAN-OWNED"], neon: "#ffd400", wall: "#3a3a2a" },
        { sign: ["MR. TOASTY"], neon: "#ffd400", wall: "#2a2420" },
        { sign: ["TOASTER RADIO"], neon: "#ff3bd4", wall: "#2a1a30" },
      ];
      const WALLS = ["#c89a6a", "#8aa0b8", "#b86a5a", "#6a8a6a", "#d8c8a8", "#7a6a8a", "#a8a8a0"];
      let si = 0, bi = 0, made = 0;
      const signCache = {};
      /* front row: shops facing the road; back row: taller blocks */
      [[T.roadW / 2 + 46, 26, 1], [T.roadW / 2 + 112, 34, 2]].forEach(function (rowDef) {
        const d = rowDef[0], rad = rowDef[1], row = rowDef[2];
        for (let f = 0; f < 1; f += row === 1 ? 0.024 : 0.032) {
          [1, -1].forEach(function (side) {
            const pt = along(f, side, d);
            if (!free(pt.x, pt.y, rad, d - T.roadW / 2 - 18)) return;
            const withSign = (bi % 3 === 0);
            const sg = withSign ? SIGNS[(si++) % SIGNS.length] : null;
            const tall = row === 2;
            const b = building({
              w: 22 + (bi * 7) % 14, d: tall ? 26 : 20, h: tall ? 24 + (bi * 11) % 26 : 11 + (bi * 5) % 8,
              wall: sg ? sg.wall : WALLS[bi % WALLS.length], roof: 0x3a3430,
              awning: ["#ffd400", "#ff3bd4", "#29e7ff", "#ff5a3a"][bi % 4],
              sign: null, seed: bi, rows: tall ? 4 : 2, cols: 3,
            });
            if (sg) {
              /* one sign texture per name, cloned onto every building that uses it */
              const key = sg.sign.join("|");
              const W = b.children[0].geometry.parameters.width, Hh = b.children[0].geometry.parameters.height, D = b.children[0].geometry.parameters.depth;
              signCache[key] = signCache[key] || K.signBoard(sg.sign, 20, 6, { neon: true, color: sg.neon, core: "#fff6d0", bg: "#08060a", border: sg.neon, glow: 1.25 });
              const sb = signCache[key].clone();
              sb.scale.setScalar(Math.min(1, W * 0.9 / 20));
              sb.position.set(0, Hh + 4.4, D / 2 - 1);
              b.add(sb);
            }
            faceRoad(b, pt.x, pt.y);
            claim(pt.x, pt.y, rad);
            bi++; made++;
            /* rooftop extras on tall blocks: antennas and water tanks */
            if (tall && bi % 2 === 0) {
              const H = b.children[0].geometry.parameters.height;
              b.add(K.cyl(0.25, 0.25, 12, 5, K.std(0x333338, { metalness: 0.6 }), 5, H + 6, -4));
              b.add(K.box(0.8, 0.8, 0.8, K.glow(0xff2020, 2.2), 5, H + 12.2, -4));
            } else if (tall) {
              const H = b.children[0].geometry.parameters.height;
              b.add(K.cyl(3, 3, 5, 10, K.std(0x6a5040), -4, H + 4.5, -3));
            }
          });
        }
      });
      T.infillBuildings = made;

      /* street props on the outer sidewalk edge */
      const posters = ["posterCrypt", "posterPit", "posterSignal", "posterCrumb", "posterDiner", "posterKart"];
      let pi = 0, propN = 0;
      for (let f = 0.01; f < 1; f += 0.045) {
        const side = (Math.floor(f * 100) % 2) ? 1 : -1;
        const pt = along(f, side, T.roadW / 2 + 26);
        if (!free(pt.x, pt.y, 8, 14)) continue;
        const kind = propN % 3;
        let obj;
        if (kind === 0) {
          /* toast cart: striped umbrella over a little cart */
          obj = new T3.Group();
          obj.add(K.box(7, 4, 4, K.std(0xd8c8a0), 0, 3, 0));
          [-2.6, 2.6].forEach(function (x) { const w = K.cyl(1, 1, 0.6, 10, K.std(0x222222), x, 1, 2.1); w.rotation.x = Math.PI / 2; obj.add(w); });
          obj.add(K.cyl(0.15, 0.15, 6, 5, K.std(0x555555), 0, 8, 0));
          const um = new T3.Mesh(new T3.ConeGeometry(5, 2.2, 8), K.std(0xffd400));
          um.position.y = 11; obj.add(um);
          const toast = K.box(2, 2.2, 0.8, K.std(0xd89a48), 0, 6.1, 0); obj.add(toast);
        } else if (kind === 1) {
          /* glitched TV stack */
          obj = new T3.Group();
          const scr = [0x29e7ff, 0xff3bd4, 0xffd400, 0x80ff80];
          [[0, 0, 0], [5.2, 0, 1], [2.6, 4.4, 2]].forEach(function (q) {
            obj.add(K.box(4.8, 4, 4, K.std(0x2a2a30), q[0] - 2.6, q[1] + 2, 0));
            const s2 = K.box(3.6, 2.8, 0.2, K.glow(scr[(q[2] + propN) % 4], 1.6), q[0] - 2.6, q[1] + 2.1, 2.05);
            s2.castShadow = false; obj.add(s2);
          });
        } else {
          /* poster billboard with Coty's game art */
          obj = new T3.Group();
          [-5, 5].forEach(function (x) { obj.add(K.cyl(0.35, 0.35, 12, 6, K.std(0x3a3a40, { metalness: 0.5 }), x, 6, 0)); });
          const ap = K.artPanel(posters[(pi++) % posters.length], 16, 9, { glow: 0.7, frame: 0x222222 });
          ap.position.set(0, 14, 0.3); obj.add(ap);
        }
        faceRoad(obj, pt.x, pt.y);
        claim(pt.x, pt.y, 10);
        propN++;
      }
      T.infillProps = propN;

      /* neon skyline ring past the map edge (instanced towers + lit window tops) */
      const towers = [], tops = [];
      for (let i = 0; i < 120 && towers.length < 46; i++) {
        /* walk the map border band (60..170 in from the edge) */
        const t = i / 120, edge = Math.floor(t * 4), u = (t * 4) % 1;
        const inset = 70 + ((i * 37) % 90);
        const along2 = 80 + u * 1888;
        const x = edge === 0 ? along2 : edge === 1 ? 2048 - inset : edge === 2 ? 2048 - along2 : inset;
        const y = edge === 0 ? inset : edge === 1 ? along2 : edge === 2 ? 2048 - inset : 2048 - along2;
        const w = 34 + ((i * 31) % 30);
        if (T.distToRoad(x, y) < w * 0.75 + 30) continue;
        let clash = false;
        for (let j = 0; j < taken.length; j++) if (Math.hypot(taken[j].x - x, taken[j].y - y) < taken[j].r + w * 0.7) { clash = true; break; }
        if (clash) continue;
        const h = 50 + ((i * 53) % 90);
        const ry = (edge % 2) ? 0 : Math.PI / 2;
        towers.push({ x: x, y: y, z: h / 2, sx: w, sy: h, sz: w, ry: ry, col: [0x6a6478, 0x707078, 0x7a6a70, 0x64707a][i % 4] });
        tops.push({ x: x, y: y, z: h + 1, sx: w * 0.85, sy: 1.6, sz: w * 0.85, ry: ry, col: [0xff3bd4, 0x29e7ff, 0xffd400][i % 3] });
        claim(x, y, w * 0.7);
      }
      T.skylineTowers = towers.length;
      const wc = G.makeCanvas(128, 256), wx = wc.ctx;
      wx.fillStyle = "#8a8a90"; wx.fillRect(0, 0, 128, 256);
      for (let yy = 8; yy < 250; yy += 18) for (let xx = 8; xx < 124; xx += 20) {
        wx.fillStyle = ((xx * 7 + yy * 3) % 5 === 0) ? "#ffe6a8" : "#3a4250"; wx.fillRect(xx, yy, 12, 10);
      }
      const wtex = K.canvasTex(wc.c);
      const towerI = K.instanced(new T3.BoxGeometry(1, 1, 1), K.std(0xffffff, { map: wtex, roughness: 0.8 }), towers);
      if (towerI) { towerI.castShadow = false; towerI.receiveShadow = false; grp.add(towerI); }
      [0xff3bd4, 0x29e7ff, 0xffd400].forEach(function (c) {
        const topI = K.instanced(new T3.BoxGeometry(1, 1, 1), K.glow(c, 1.6), tops.filter(function (t) { return t.col === c; }).map(function (t) { return Object.assign({}, t, { col: null }); }));
        if (topI) { topI.castShadow = false; grp.add(topI); }
      });
    }

    /* butter puddles + cones as visuals for the hazards */
    const butterM = K.std(0xffe070, { roughness: 0.15, metalness: 0.1, emissive: 0x3a2a00 });
    const coneM = K.std(0xff6a1a, { roughness: 0.6 });
    const folk = [];
    T.hazards.forEach(function (h) {
      if (h.butter) {
        const m = new (THREE().Mesh)(new (THREE().CircleGeometry)(h.r, 20), butterM);
        m.rotation.x = -Math.PI / 2; m.position.set(h.x, 0.2, h.y); m.scale.set(1, 0.75, 1);
        grp.add(m);
      } else if (h.cone) {
        const m = new (THREE().Mesh)(new (THREE().ConeGeometry)(2.2, 5, 12), coneM);
        m.position.set(h.x, 2.5, h.y); m.castShadow = true;
        grp.add(m);
        grp.add(K.cyl(2.0, 2.0, 0.6, 12, K.std(0xf2f2f2), h.x, 3.0, h.y));
      } else if (h.toast) {
        const t = toastFolk(false);
        t.scale.setScalar(1.6);
        grp.add(t);
        folk.push({ obj: t, haz: h });
      }
    });
    /* sidewalk townsfolk: toast and skullz strolling */
    const walkers = [];
    for (let i = 0; i < 16; i++) {
      const obj = i % 3 === 2 ? skullFolk() : toastFolk(i % 5 === 4);
      obj.scale.setScalar(1.35);
      grp.add(obj);
      walkers.push({ obj: obj, s: (i / 16) * T.total, side: i % 2 ? 1 : -1, v: 7 + (i % 4) * 2, dir: i % 4 < 2 ? 1 : -1 });
    }
    /* birds circling HQ */
    const birds = [];
    if (G.buildBird) {
      for (let i = 0; i < 6; i++) {
        const b = G.buildBird();
        b.scale.setScalar(3);
        grp.add(b);
        birds.push(b);
      }
    }
    const hq = T.landmarks.find(function (l) { return l.name.indexOf("THERAPY") >= 0; }) || { x: 1000, y: 1700 };
    G._kitTick = function (dt, time) {
      const t = (G.race && G.race.timer) || time || 0;
      folk.forEach(function (f) {
        f.obj.position.set(f.haz.x, 0, f.haz.y);
        const c = T.crosswalk;
        f.obj.rotation.y = Math.atan2(-c.dy * f.haz.face, c.dx * f.haz.face) + Math.PI / 2;
        const legs = f.obj.userData.legs;
        if (legs) { legs[0].rotation.x = Math.sin(time * 9) * 0.5; legs[1].rotation.x = -Math.sin(time * 9) * 0.5; }
        f.obj.position.y = Math.abs(Math.sin(time * 9)) * 0.4;
      });
      walkers.forEach(function (w, i) {
        w.s += w.v * w.dir * (dt || 0.016);
        const p = T.pointAt(w.s);
        const d = T.roadW / 2 + 16 + (i % 2 ? 2 : -2);
        w.obj.position.set(p.x - p.dy * w.side * d, Math.abs(Math.sin(time * 7 + i)) * 0.35, p.y + p.dx * w.side * d);
        w.obj.rotation.y = Math.atan2(p.dx * w.dir, p.dy * w.dir);
        const legs = w.obj.userData.legs;
        if (legs) { legs[0].rotation.x = Math.sin(time * 7 + i) * 0.5; legs[1].rotation.x = -Math.sin(time * 7 + i) * 0.5; }
      });
      birds.forEach(function (b, i) {
        const a = time * 0.35 + i * 1.05;
        b.position.set(hq.x + Math.cos(a) * (60 + i * 6), 55 + Math.sin(time + i) * 4, hq.y + Math.sin(a) * (60 + i * 6));
        b.rotation.y = -a;
        if (b.userData && b.userData.wings) b.userData.wings.rotation.z = Math.sin(time * 6 + i) * 0.35;
      });
      if (G._townRadio && G._townRadio.userData.beacon) {
        G._townRadio.userData.beacon.material.emissiveIntensity = (Math.sin(time * 4) > 0) ? 4 : 0.3;
      }
      if (G._townRadio && G._townRadio.userData.onair) {
        const m = G._townRadio.userData.onair.userData.signMat;
        if (m) m.emissiveIntensity = (Math.sin(time * 2.2) > -0.3) ? 1.6 : 0.2;
      }
      void t;
    };
  }

  function groundTex(real) {
    if (real && G.makeRealGrassTexture) return G.makeRealGrassTexture("suburb");
    return G.makeComicGrassTexture ? G.makeComicGrassTexture("town") : null;
  }

  G.registerKitTrack({ id: "town", theme: "town", name: "Toaster Town", short: "Toaster Town", laps: 3 }, build, populate);
  G.KIT_THEMES.town.groundTex = groundTex;
  G.buildToasterTownTrack = build;
})(window.TK = window.TK || {});
