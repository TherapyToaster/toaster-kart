/* TKS: Toasty's Prize Floor — a night race through Coty's arcade (the
   Prize Floor game): neon lanes between cabinet rows, the giant Toaster Pit
   slot, a claw machine, the prize wheel and prize counter, and gallery
   walls of Coty's own Skullz / SkulRz / Messed and Mixed art.
   Shortcut: PIT ALLEY between the slot banks (pinball bumpers inside).
   Hazards: rolling tokens on the north straight, pinball bumpers. */
(function (G) {
  function THREE() { return window.THREE; }
  const K = G.kit;

  const RAW = [
    [400, 1500], [800, 1522], [1200, 1522], [1560, 1480], [1662, 1300],
    [1560, 1140], [1300, 1100], [1160, 980], [1240, 820], [1500, 760],
    [1640, 600], [1560, 420], [1300, 360], [1000, 380], [760, 420],
    [600, 560], [700, 720], [860, 800], [820, 960], [600, 1000],
    [440, 1100], [380, 1300],
  ];
  const SHORTCUT = [[1588, 1176], [1604, 1080], [1600, 980], [1584, 880], [1556, 790], [1534, 736]];

  function ground(rnd, x, y) {
    const n = rnd();
    let r = 18, g = 14, b = 34;
    if (n > 0.996) { r = 255; g = 43; b = 214; }
    else if (n > 0.992) { r = 0; g = 240; b = 255; }
    else if (n > 0.6) { r = 24; g = 18; b = 42; }
    if ((x + y) % 64 < 2) { r += 14; g += 8; b += 26; }
    return [r, g, b];
  }

  function build() {
    return G.buildKitTrack({
      id: "prizefloor", theme: "arcade", name: "Toasty's Prize Floor", short: "Prize Floor", laps: 3, seed: 8282,
      raw: RAW, roadW: 90, ground: ground, tod: "night",
      shoulder: [60, 30, 90], road: [26, 24, 34], edge: [0, 240, 255], dash: null,
      boostAt: [0.1, 0.33, 0.62, 0.9],
      jumpAt: [0.74],
      itemAt: [0.06, 0.24, 0.45, 0.58, 0.8, 0.95],
      checks: 16,
      shortcuts: [{ pts: SHORTCUT, w: 44, name: "PIT ALLEY", boostAt: [0.1] }],
      extra: function (T) {
        /* rolling tokens across the north straight */
        for (let i = 0; i < 3; i++) {
          const base = T.pointAt((0.6 + i * 0.03) * T.total);
          const h = { kind: "spin", r: 8, spin: 0.6, burst: "glow", token: true, x: base.x, y: base.y, ph: i * 1.7 };
          h.update = function (t) {
            const off = Math.sin(t * 0.7 + h.ph) * T.roadW * 0.6;
            h.x = base.x - base.dy * off; h.y = base.y + base.dx * off;
            h.roll = t * 0.7 + h.ph;
          };
          h.update(i);
          T.hazards.push(h);
        }
        /* pinball bumpers: two on the east hairpin apex, two inside Pit Alley */
        [[0.205, 26], [0.215, -26]].forEach(function (b) {
          const p = T.pointAt(b[0] * T.total);
          T.hazards.push({ kind: "bump", r: 6, push: 170, bumper: true, x: p.x - p.dy * b[1], y: p.y + p.dx * b[1] });
        });
        const sc = T.shortcuts[0];
        [[0.4, 11], [0.68, -11]].forEach(function (b) {
          const p = G.kitAt(sc.path, b[0] * sc.total);
          T.hazards.push({ kind: "bump", r: 5, push: 150, bumper: true, x: p.x - p.dy * b[1], y: p.y + p.dx * b[1] });
        });
      },
    });
  }

  function floorTex() {
    const S = 512;
    const { c, ctx } = G.makeCanvas(S, S);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = "#120c22"; ctx.fillRect(0, 0, S, S);
    const rnd = G.seeded(4040);
    const cols = ["#ff2bd6", "#00f0ff", "#ffd400", "#7a3cff"];
    ctx.lineWidth = 6; ctx.lineCap = "round";
    for (let i = 0; i < 46; i++) {
      ctx.strokeStyle = cols[i % cols.length];
      ctx.globalAlpha = 0.55;
      const x = rnd() * S, y = rnd() * S, r = 10 + rnd() * 22, k = (rnd() * 4) | 0;
      ctx.beginPath();
      if (k === 0) { ctx.arc(x, y, r, 0, Math.PI * 2); }
      else if (k === 1) { ctx.moveTo(x - r, y); ctx.lineTo(x, y - r); ctx.lineTo(x + r, y); }
      else if (k === 2) { ctx.moveTo(x - r, y); for (let t = 0; t <= 4; t++) ctx.lineTo(x - r + t * r / 2, y + (t % 2 ? -r / 2 : r / 2)); }
      else { ctx.rect(x - r / 2, y - r / 2, r, r); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const tx = K.canvasTex(c);
    tx.wrapS = tx.wrapT = THREE().RepeatWrapping;
    return tx;
  }

  function cabinet(posterKey, screenCol) {
    const g = new (THREE().Group)();
    const body = K.std(0x15121e, { roughness: 0.5, metalness: 0.3 });
    g.add(K.box(7, 15, 6, body, 0, 7.5, 0));
    const scr = K.artPanel(posterKey, 5.6, 3.4, { glow: 1.1, depth: 0.2, frame: 0x050505 });
    scr.position.set(0, 10.4, 3.0);
    scr.rotation.x = -0.25;
    g.add(scr);
    const marquee = K.box(7.2, 2, 6.4, K.glow(screenCol, 1.6), 0, 15.6, 0.2);
    g.add(marquee);
    g.add(K.box(6.6, 0.6, 2.4, K.std(0x2a2433), 0, 6.6, 3.8));
    [-1.4, 1.4].forEach(function (x) { g.add(K.cyl(0.35, 0.35, 0.3, 10, K.glow(x < 0 ? 0xff2bd6 : 0x00f0ff, 2), x, 7.0, 4.2)); });
    g.userData.marquee = marquee;
    return g;
  }
  function slotMachine() {
    /* the giant Toaster Pit slot: 3x5 reel window of Coty's toast symbols */
    const g = new (THREE().Group)();
    const gold = K.std(0xd8a420, { metalness: 0.8, roughness: 0.3, envMap: G.envMap || null });
    g.add(K.box(34, 30, 12, K.std(0x1a1020, { roughness: 0.4, metalness: 0.4 }), 0, 15, 0));
    g.add(K.box(36, 2, 13, gold, 0, 30.5, 0), K.box(36, 2, 13, gold, 0, 1, 0));
    const syms = ["symSkull", "symGolden", "symButter", "symBurnt", "symSkull"];
    const reels = [];
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r < 3; r++) {
        const tex = K.artTex(syms[(c + r) % syms.length]);
        const m = new (THREE().Mesh)(new (THREE().PlaneGeometry)(5.2, 5.2),
          new (THREE().MeshStandardMaterial)({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.8, transparent: true }));
        m.position.set(-12 + c * 6, 12 + r * 6, 6.05);
        g.add(m);
        reels.push(m);
      }
    }
    const top = K.signBoard(["TOASTER PIT"], 30, 6, { neon: true, color: "#ffb020", core: "#fff4d0", bg: "#0c0608", border: "#ffb020", glow: 1.5 });
    top.position.set(0, 35, 2);
    g.add(top);
    const lever = K.cyl(0.6, 0.6, 12, 8, gold, 19, 20, 0);
    g.add(lever);
    const knob = new (THREE().Mesh)(new (THREE().SphereGeometry)(1.6, 12, 10), K.glow(0xff2a2a, 1.4));
    knob.position.set(19, 26.5, 0);
    g.add(knob);
    g.userData.reels = reels;
    return g;
  }
  function clawMachine() {
    const g = new (THREE().Group)();
    const frame = K.std(0xff2bd6, { roughness: 0.4, metalness: 0.3, emissive: 0x30051f });
    g.add(K.box(14, 8, 14, frame, 0, 4, 0));
    const glass = new (THREE().MeshStandardMaterial)({ color: 0x88ccff, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1 });
    g.add(K.box(14, 14, 14, glass, 0, 15, 0));
    g.add(K.box(14.4, 1.4, 14.4, frame, 0, 22.6, 0));
    /* prize pile: toast plushies and skull balls */
    for (let i = 0; i < 14; i++) {
      const sk = i % 2;
      const m = sk ? new (THREE().Mesh)(new (THREE().SphereGeometry)(1.4, 10, 8), K.std(0xf2e6c8))
        : K.box(2.4, 2.6, 0.9, K.std(0xe0a050));
      m.position.set(((i * 37) % 10) - 5, 9 + (i % 3) * 1.2, ((i * 53) % 10) - 5);
      m.rotation.set(i, i * 2, 0);
      g.add(m);
    }
    const claw = new (THREE().Group)();
    claw.add(K.cyl(0.15, 0.15, 6, 6, K.std(0xcccccc, { metalness: 0.9 }), 0, 3, 0));
    [0, 1, 2].forEach(function (k) {
      const f = K.box(0.3, 2, 0.3, K.std(0xcccccc, { metalness: 0.9 }), Math.cos(k * 2.1) * 0.8, -0.4, Math.sin(k * 2.1) * 0.8);
      f.rotation.z = 0.4;
      claw.add(f);
    });
    claw.position.y = 16;
    g.add(claw);
    g.userData.claw = claw;
    const sign = K.signBoard(["CLAW"], 10, 3, { neon: true, color: "#00f0ff", core: "#e8ffff", bg: "#05080a", border: "#00f0ff", glow: 1.6 });
    sign.position.set(0, 25.5, 7.4);
    g.add(sign);
    return g;
  }
  function prizeWheel() {
    const g = new (THREE().Group)();
    const wheel = new (THREE().Group)();
    const cols = [0xff2bd6, 0xffd400, 0x00f0ff, 0x7a3cff, 0xff6a1a, 0x3cff8a];
    for (let i = 0; i < 12; i++) {
      const seg = new (THREE().Mesh)(new (THREE().CircleGeometry)(14, 8, (i / 12) * Math.PI * 2, Math.PI * 2 / 12),
        K.glow(cols[i % cols.length], 0.9, { side: THREE().DoubleSide }));
      wheel.add(seg);
    }
    const hub = K.cyl(2, 2, 1.4, 16, K.std(0xffd400, { metalness: 0.8, roughness: 0.3 }), 0, 0, 0.6);
    hub.rotation.x = Math.PI / 2;
    wheel.add(hub);
    wheel.position.y = 22;
    g.add(wheel);
    g.add(K.box(2, 22, 2, K.std(0x222228, { metalness: 0.6 }), 0, 11, -1));
    const ring = new (THREE().Mesh)(new (THREE().TorusGeometry)(14.4, 0.6, 8, 48), K.glow(0xffffff, 1.4));
    ring.position.y = 22; g.add(ring);
    g.userData.wheel = wheel;
    return g;
  }
  function prizeCounter() {
    const g = new (THREE().Group)();
    g.add(K.box(40, 7, 8, K.std(0x2a1a40, { roughness: 0.5 }), 0, 3.5, 0));
    g.add(K.box(41, 0.8, 9, K.glow(0xffd400, 1.0), 0, 7.2, 0));
    g.add(K.box(40, 22, 2, K.std(0x1a1028), 0, 11, -8));
    for (let r = 0; r < 3; r++) {
      g.add(K.box(38, 0.6, 4, K.std(0x6a4a8a), 0, 9 + r * 6, -6));
      for (let i = 0; i < 9; i++) {
        const plush = i % 3 === 0 ? new (THREE().Mesh)(new (THREE().SphereGeometry)(1.5, 10, 8), K.std(0xf2e6c8))
          : K.box(2.6, 3, 1.2, K.std(i % 3 === 1 ? 0xe0a050 : 0xff5aa0));
        plush.position.set(-16 + i * 4, 10.8 + r * 6, -6);
        g.add(plush);
      }
    }
    const sign = K.signBoard(["PRIZE COUNTER"], 30, 5, { neon: true, color: "#ffd400", core: "#fff8d8", bg: "#0a0806", border: "#ff2bd6", glow: 1.5 });
    sign.position.set(0, 25, -7);
    g.add(sign);
    return g;
  }
  function patron() {
    const g = new (THREE().Group)();
    const bone = K.std(0xf2e6c8, { roughness: 0.6 });
    const head = new (THREE().Mesh)(new (THREE().SphereGeometry)(1.5, 12, 10), bone);
    head.position.y = 5; g.add(head);
    [-0.55, 0.55].forEach(function (x) {
      const e = new (THREE().Mesh)(new (THREE().SphereGeometry)(0.42, 8, 6), K.std(0x050505));
      e.position.set(x, 5.1, 1.25); g.add(e);
    });
    g.add(K.box(2, 2.8, 1.2, K.std([0xffd400, 0xff2bd6, 0x00c8e0][(Math.random() * 3) | 0]), 0, 2.6, 0));
    g.add(K.box(0.5, 1.2, 0.5, K.std(0x111111), -0.5, 0.6, 0), K.box(0.5, 1.2, 0.5, K.std(0x111111), 0.5, 0.6, 0));
    return g;
  }

  function populate(root, mats, T) {
    const grp = new (THREE().Group)();
    grp.name = "prize-floor";
    root.add(grp);
    function place(obj, x, y, fx, fy) {
      obj.position.x = x; obj.position.z = y;
      if (fx != null) obj.rotation.y = Math.atan2(fx - x, fy - y);
      grp.add(obj);
      return obj;
    }
    function faceRoad(obj, x, y) { const p = T.pointAt(T.nearestS(x, y)); return place(obj, x, y, p.x, p.y); }
    const sp = function (f, side, d) { return T.sidePoint(f, side, d); };

    /* neon carpet over the whole hall */
    const ft = floorTex();
    ft.repeat.set(26, 26);
    const carpet = new (THREE().Mesh)(new (THREE().PlaneGeometry)(T.size, T.size),
      K.std(0xffffff, { map: ft, roughness: 0.92, emissive: 0xffffff, emissiveMap: ft, emissiveIntensity: 0.22 }));
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(T.size / 2, 0.035, T.size / 2);
    carpet.receiveShadow = true;
    grp.add(carpet);
    /* glossy dark lanes with glowing edge strips (main + Pit Alley) */
    const laneM = K.std(0x15131c, { roughness: 0.22, metalness: 0.35, envMap: G.envMap || null, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mainPts = T.path.filter(function (p, i) { return i % 2 === 0; }).map(function (p) { return { x: p.x, y: p.y }; });
    mainPts.push(mainPts[0]);
    grp.add(K.ribbon(mainPts, T.roadW, laneM, 0.12));
    const sc = T.shortcuts[0];
    grp.add(K.ribbon(sc.path, sc.w, K.std(0x221a14, { roughness: 0.3, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 0.13));
    const edgeC = K.glow(0x00f0ff, 2.0, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const edgeM = K.glow(0xff2bd6, 2.0, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    [1, -1].forEach(function (side) {
      const pts = mainPts.map(function (q, i) {
        const p = T.path[(i * 2) % T.path.length];
        const d = T.roadW / 2 - 1.5;
        return { x: p.x - p.dy * side * d, y: p.y + p.dx * side * d };
      });
      grp.add(K.ribbon(pts, 1.6, side > 0 ? edgeC : edgeM, 0.16));
      const spts = sc.path.map(function (p) { const d = sc.w / 2 - 1.2; return { x: p.x - p.dy * side * d, y: p.y + p.dx * side * d }; });
      grp.add(K.ribbon(spts, 1.2, K.glow(0xffb020, 2.0, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 0.17));
    });

    /* cabinet rows lining the lanes */
    const posters = ["posterCrypt", "posterPit", "posterSignal", "posterCrumb", "posterKart", "posterDiner"];
    const marquees = [0xff2bd6, 0x00f0ff, 0xffd400, 0x7a3cff];
    const cabs = [];
    let ci = 0;
    for (let s = 40; s < T.total; s += 62) {
      const f = s / T.total;
      if (f > 0.97 || f < 0.02) continue;
      [1, -1].forEach(function (side) {
        if ((ci++) % 3 === 2) return;
        const pt = sp(f, side, T.roadW / 2 + 16);
        if (T.distToRoad(pt.x, pt.y) < 10) return;
        const cab = cabinet(posters[ci % posters.length], marquees[ci % marquees.length]);
        faceRoad(cab, pt.x, pt.y);
        cabs.push(cab);
      });
    }
    /* landmarks */
    const slot = slotMachine();
    {
      const p = G.kitAt(sc.path, 0.5 * sc.total);
      place(slot, p.x + p.dy * 46, p.y - p.dx * 46, p.x, p.y);
      T.landmarks.push({ name: "TOASTER PIT", x: slot.position.x, y: slot.position.z });
      /* slot banks along Pit Alley */
      for (let i = 0; i < 5; i++) {
        const q = G.kitAt(sc.path, (0.15 + i * 0.17) * sc.total);
        [1, -1].forEach(function (side) {
          const m = slotMini();
          place(m, q.x - q.dy * side * (sc.w / 2 + 6), q.y + q.dx * side * (sc.w / 2 + 6), q.x, q.y);
        });
      }
      const e = sc.entry;
      const sign = K.signBoard(["PIT ALLEY", "SHORTCUT"], 16, 6, { neon: true, color: "#ffb020", core: "#fff4d0", bg: "#0c0608", border: "#ffb020", glow: 1.5 });
      sign.position.y = 12;
      place(sign, e.x + 30, e.y + 44, e.x - 30, e.y - 30);
      grp.add(K.box(0.6, 12, 0.6, K.std(0x222222), sign.position.x, 6, sign.position.z));
    }
    function slotMini() {
      const g = new (THREE().Group)();
      g.add(K.box(6, 11, 5, K.std(0x24142c, { metalness: 0.4, roughness: 0.4 }), 0, 5.5, 0));
      const tex = K.artTex(["symSkull", "symGolden", "symButter", "symBurnt"][(Math.random() * 4) | 0]);
      const sc = new (THREE().Mesh)(new (THREE().PlaneGeometry)(4.4, 4.4), new (THREE().MeshStandardMaterial)({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9, transparent: true }));
      sc.position.set(0, 7, 2.55); g.add(sc);
      g.add(K.box(6.2, 1.2, 5.2, K.glow(0xffb020, 1.5), 0, 11.6, 0));
      return g;
    }
    const claw = clawMachine();
    { const p = sp(0.3, 1, T.roadW / 2 + 34); faceRoad(claw, p.x, p.y); T.landmarks.push({ name: "CLAW", x: p.x, y: p.y }); }
    const wheel = prizeWheel();
    { const p = sp(0.5, -1, T.roadW / 2 + 40); faceRoad(wheel, p.x, p.y); T.landmarks.push({ name: "PRIZE WHEEL", x: p.x, y: p.y }); }
    const counter = prizeCounter();
    { const p = sp(0.83, 1, T.roadW / 2 + 40); faceRoad(counter, p.x, p.y); T.landmarks.push({ name: "PRIZE COUNTER", x: p.x, y: p.y }); }

    /* start arch with the Mr. Toasty neon logo */
    {
      const p = T.pointAt(0.012 * T.total);
      const arch = new (THREE().Group)();
      const postM = K.std(0x1a1424, { metalness: 0.5, roughness: 0.4 });
      arch.add(K.box(3, 30, 3, postM, -T.roadW / 2 - 6, 15, 0), K.box(3, 30, 3, postM, T.roadW / 2 + 6, 15, 0));
      const top = K.signBoard(["TOASTY'S PRIZE FLOOR"], T.roadW + 16, 8, { neon: true, color: "#ff2bd6", core: "#ffe8fb", bg: "#08040c", border: "#00f0ff", glow: 1.7 });
      top.position.y = 30;
      arch.add(top);
      const logo = K.artPanel("logo", 26, 9.3, { glow: 1.0, frame: 0x08040c });
      logo.position.set(0, 40, 0);
      arch.add(logo);
      arch.position.set(p.x, 0, p.y);
      arch.rotation.y = Math.atan2(p.dx, p.dy) + Math.PI;
      grp.add(arch);
    }
    /* perimeter gallery walls with Coty's art */
    const art = ["skzNeon", "skzPop", "skzRed", "skzThermal", "skzGlitch", "skulrz4289", "skulrz4493", "messed58", "messed74", "symSkull"];
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    T.path.forEach(function (p) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); });
    const pad = 150;
    minX -= pad; maxX += pad; minY -= pad; maxY += pad;
    const wallM = K.std(0x1a1226, { roughness: 0.8 });
    const trimM = K.glow(0x7a3cff, 1.6);
    const walls = [
      { x: (minX + maxX) / 2, y: minY, len: maxX - minX, ry: 0 },
      { x: (minX + maxX) / 2, y: maxY, len: maxX - minX, ry: Math.PI },
      { x: minX, y: (minY + maxY) / 2, len: maxY - minY, ry: Math.PI / 2 },
      { x: maxX, y: (minY + maxY) / 2, len: maxY - minY, ry: -Math.PI / 2 },
    ];
    let ai = 0;
    walls.forEach(function (w) {
      const g = new (THREE().Group)();
      g.add(K.box(w.len, 46, 4, wallM, 0, 23, 0));
      g.add(K.box(w.len, 1.2, 4.6, trimM, 0, 46, 0));
      g.add(K.box(w.len, 1.2, 4.6, K.glow(0x00f0ff, 1.4), 0, 4, 0));
      for (let x = -w.len / 2 + 40; x < w.len / 2 - 30; x += 52) {
        const ap = K.artPanel(art[(ai++) % art.length], 22, 22, { glow: 0.85, frame: 0xc8a030 });
        ap.position.set(x, 24, 2.3);
        g.add(ap);
      }
      g.position.set(w.x, 0, w.y);
      g.rotation.y = w.ry;
      grp.add(g);
    });
    /* Indoor hall: upper walls up to a coffered ceiling with neon light fixtures,
       so the Prize Floor reads as one giant arcade room instead of open sky. */
    {
      const T3 = THREE();
      const CEIL = 96;
      const upperM = K.std(0x120c1c, { roughness: 0.9 });
      walls.forEach(function (w) {
        const up = K.box(w.len + 8, CEIL - 46, 4, upperM, 0, 46 + (CEIL - 46) / 2, 0);
        up.castShadow = false;
        const strip = K.box(w.len + 8, 1.4, 5, K.glow(0xff2bd6, 1.3), 0, CEIL - 3, 0);
        strip.castShadow = false;
        const g = new T3.Group(); g.add(up, strip);
        g.position.set(w.x, 0, w.y); g.rotation.y = w.ry;
        grp.add(g);
      });
      /* coffered ceiling panels (canvas texture, repeated) */
      const { c, ctx } = G.makeCanvas(256, 256);
      ctx.fillStyle = "#07040c"; ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = "#1c1430"; ctx.fillRect(10, 10, 236, 236);
      ctx.fillStyle = "#130d22"; ctx.fillRect(30, 30, 196, 196);
      ctx.fillStyle = "#2a1f46";
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(60 + i * 27, 128, 3, 0, Math.PI * 2); ctx.fill(); }
      const ctex = K.canvasTex(c);
      ctex.wrapS = ctex.wrapT = T3.RepeatWrapping;
      const cw = maxX - minX + 12, cd = maxY - minY + 12;
      ctex.repeat.set(cw / 120, cd / 120);
      const ceil = new T3.Mesh(new T3.PlaneGeometry(cw, cd), K.std(0xffffff, { map: ctex, roughness: 0.85, side: T3.DoubleSide }));
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set((minX + maxX) / 2, CEIL, (minY + maxY) / 2);
      ceil.castShadow = false; ceil.receiveShadow = false;
      grp.add(ceil);
      /* neon tube fixtures: long rows alternating magenta / cyan, hung on rods */
      const tubes = [], rods = [];
      let row = 0;
      for (let z = minY + 120; z < maxY - 60; z += 150, row++) {
        for (let x = minX + 110; x < maxX - 100; x += 230) {
          tubes.push({ x: x, y: z, z: CEIL - 9, col: row % 2 ? 0x00f0ff : 0xff2bd6 });
          rods.push({ x: x - 50, y: z, z: CEIL - 4.5 }, { x: x + 50, y: z, z: CEIL - 4.5 });
        }
      }
      [0xff2bd6, 0x00f0ff].forEach(function (col) {
        const list = tubes.filter(function (t) { return t.col === col; }).map(function (t) { return { x: t.x, y: t.y, z: t.z }; });
        const ti = K.instanced(new T3.BoxGeometry(140, 2.2, 3.2), K.glow(col, 2.0), list);
        if (ti) { ti.castShadow = false; grp.add(ti); }
      });
      const rodI = K.instanced(new T3.CylinderGeometry(0.4, 0.4, 9, 6), K.std(0x2a2a30, { metalness: 0.6 }), rods);
      if (rodI) { rodI.castShadow = false; grp.add(rodI); }
      /* big neon ring chandeliers over the landmarks */
      (T.landmarks || []).forEach(function (L, i) {
        const ring = new T3.Mesh(new T3.TorusGeometry(26, 1.3, 8, 40), K.glow(i % 2 ? 0xffd400 : 0x7a3cff, 1.8));
        ring.rotation.x = Math.PI / 2;
        ring.position.set(L.x, CEIL - 18, L.y);
        ring.castShadow = false;
        const cable = K.cyl(0.35, 0.35, 18, 6, K.std(0x2a2a30), L.x, CEIL - 9, L.y);
        cable.castShadow = false;
        grp.add(ring, cable);
      });
      T.indoorCeiling = CEIL;
    }
    /* hazard visuals: tokens + bumpers */
    const tokM = K.std(0xffc830, { metalness: 0.85, roughness: 0.25, envMap: G.envMap || null, emissive: 0x3a2800 });
    const tokens = [], bumpers = [];
    T.hazards.forEach(function (h) {
      if (h.token) {
        const t = new (THREE().Group)();
        const coin = K.cyl(6, 6, 1.6, 28, tokM, 0, 0, 0);
        coin.rotation.z = Math.PI / 2;
        t.add(coin);
        const face = K.artPanel("symGolden", 7, 7, { glow: 0.5, depth: 0.05, frame: 0xffc830 });
        face.rotation.y = Math.PI / 2; face.position.x = 0.85; t.add(face);
        t.position.y = 6;
        grp.add(t);
        tokens.push({ obj: t, h: h });
      } else if (h.bumper) {
        const b = new (THREE().Group)();
        b.add(K.cyl(h.r, h.r + 0.5, 3, 20, K.std(0xeeeeee, { metalness: 0.6, roughness: 0.3 }), 0, 1.5, 0));
        const cap = K.cyl(h.r * 0.95, h.r * 0.95, 1.2, 20, K.glow(0xff2bd6, 1.6), 0, 3.6, 0);
        b.add(cap);
        b.add(K.cyl(h.r * 0.5, h.r * 0.5, 1.4, 16, K.glow(0xffd400, 2.2), 0, 4.4, 0));
        b.position.set(h.x, 0, h.y);
        grp.add(b);
        bumpers.push({ obj: b, cap: cap, h: h });
      }
    });
    /* patrons at cabinets */
    const pats = [];
    cabs.forEach(function (c, i) {
      if (i % 3) return;
      const pt = patron();
      const dir = new (THREE().Vector3)(0, 0, 6).applyEuler(c.rotation);
      pt.position.set(c.position.x + dir.x, 0, c.position.z + dir.z);
      pt.rotation.y = c.rotation.y + Math.PI;
      grp.add(pt);
      pats.push(pt);
    });
    /* coloured neon point lights (few, for perf) */
    const lights = [];
    [[0.0, 0xff2bd6], [0.25, 0x00f0ff], [0.5, 0xffd400], [0.75, 0x7a3cff]].forEach(function (l) {
      const p = T.pointAt(l[0] * T.total + 60);
      /* TKS3: r160 lights are physical; 2.2 cd at 40 m was invisible. */
      const pl = new (THREE().PointLight)(l[1], 150, 420, 1.2);
      pl.position.set(p.x, 40, p.y);
      grp.add(pl);
      lights.push(pl);
    });
    const reels = slot.userData.reels || [];
    G._kitTick = function (dt, time) {
      tokens.forEach(function (t) {
        t.obj.position.x = t.h.x; t.obj.position.z = t.h.y;
        const base = T.pointAt(T.nearestS(t.h.x, t.h.y));
        t.obj.rotation.y = Math.atan2(base.dx, base.dy);
        t.obj.rotation.x = (t.h.roll || 0) * 3;
      });
      bumpers.forEach(function (b) {
        const hit = (b.h.hitT || 0) > 0;
        if (hit) b.h.hitT -= dt || 0.016;
        b.cap.material.emissiveIntensity = hit ? 4 : 1.2 + Math.sin(time * 5) * 0.4;
        b.obj.scale.setScalar(hit ? 1.15 : 1);
      });
      if (wheel.userData.wheel) wheel.userData.wheel.rotation.z = time * 0.8;
      if (claw.userData.claw) {
        claw.userData.claw.position.x = Math.sin(time * 0.6) * 4;
        claw.userData.claw.position.z = Math.cos(time * 0.43) * 4;
        claw.userData.claw.position.y = 16 + Math.max(0, Math.sin(time * 0.9)) * -3;
      }
      cabs.forEach(function (c, i) {
        if (c.userData.marquee) c.userData.marquee.material.emissiveIntensity = 1.2 + Math.sin(time * 3 + i) * 0.6;
      });
      reels.forEach(function (r, i) { r.position.y = 12 + ((i % 3) * 6 + time * (6 + (i / 3 | 0)) ) % 18; });
      pats.forEach(function (p, i) { p.position.y = Math.abs(Math.sin(time * 4 + i)) * 0.5; });
      lights.forEach(function (l, i) { l.intensity = 140 + Math.sin(time * 1.3 + i * 1.7) * 30; });
    };
  }

  function groundTex() { return floorTex(); }

  G.registerKitTrack({ id: "prizefloor", theme: "arcade", name: "Toasty's Prize Floor", short: "Prize Floor", laps: 3 }, build, populate);
  G.KIT_THEMES.arcade.groundTex = groundTex;
  G.KIT_THEMES.arcade.noGrass = true;
  /* night race: a purple neon wash so karts still read */
  G.KIT_THEMES.arcade.lights = { amb: 0x6a58a0, ambI: 0.45, hemiSky: 0x8a6ad0, hemiGnd: 0x2a1840, hemiI: 1.5,
    sun: 0xc8d0ff, sunI: 1.6, fill: 0xff4ad0, fillI: 0.7, exp: 1.05, fog: 0x1c1030 };
  G.buildPrizeFloorTrack = build;
})(window.TK = window.TK || {});
