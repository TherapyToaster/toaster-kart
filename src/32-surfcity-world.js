/* Toaster Tide Run scenery: high-rise bridge, ICW, beach, pier, shops,
   wooden boardwalk shortcut, marina, Tide Tower. */
(function (G) {
  function THREE() { return window.THREE; }
  function box(w, h, d, mat, x, y, z) {
    const m = new (THREE().Mesh)(new (THREE().BoxGeometry)(w, h, d), mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  function cyl(r, h, mat, x, y, z, seg) {
    const m = new (THREE().Mesh)(new (THREE().CylinderGeometry)(r, r, h, seg || 8), mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  function toon(color, extra) {
    const real = G.isReal && G.isReal();
    const m = real
      ? new (THREE().MeshStandardMaterial)(Object.assign({
          color: color, roughness: 0.78, metalness: 0.04,
          envMap: G.envMap || null, envMapIntensity: 0.35,
        }, extra || {}))
      : new (THREE().MeshToonMaterial)(Object.assign({
      color: color, gradientMap: G.celRamp ? G.celRamp() : null,
    }, extra || {}));
    m.userData = m.userData || {};
    m.userData.celOK = true;
    return m;
  }
  function addInk(m, w) {
    if (G.applyInk) G.applyInk(m, w == null ? 0.1 : w);
    return m;
  }

  const PASTELS = [0xffb3c7, 0xffe08a, 0x9ad8f2, 0xd7b0ff, 0xffc48a, 0xa8e6a1, 0xffd6e0, 0xf6f1e4];
  const ROOFS = [0x3a5f8a, 0xc45c1a, 0x5a7a4a, 0x8a3a4a, 0x4a4a55, 0xe8d27a];

  G.populateSurfCity = function (root, mats, T) {
    if (!root || !T || T.theme !== "coast") return;
    const grp = new (THREE().Group)();
    grp.name = "surfcity-world";
    root.add(grp);

    const waterMat = (G.isReal && G.isReal() && G.makeOceanMaterial)
      ? G.makeOceanMaterial("sound")
      : toon(0x3aa7d6, { transparent: true, opacity: 0.92 });
    const oceanMat = (G.isReal && G.isReal() && G.makeOceanMaterial)
      ? G.makeOceanMaterial("ocean")
      : toon(0x1e78b4, { transparent: true, opacity: 0.94 });
    const foamMat = toon(0xf4fbff, { transparent: true, opacity: 0.88 });
    if (waterMat.userData) waterMat.userData.water = "sound";
    if (oceanMat.userData) oceanMat.userData.water = "ocean";
    const marshMat = toon(0x7ea34a);
    const mudMat = toon(0x8a7a48);
    const sandMat = toon(0xf0dca0); sandMat.userData.sand = true;
    const duneMat = toon(0xe8cc86);
    const oatMat = toon(0xc8b45a);
    const woodMat = toon(0x8a5a30);
    const plankMat = toon(0xc4a06a);
    const plankAlt = toon(0xb08950);
    const railWood = toon(0x5a3418);
    const deckMat = toon(0xd8d0c4);
    const railMat = toon(0x1a1a22);
    const pierMat = toon(0xc4a06a);
    const concrete = toon(0xc8c2b6);
    const pierCap = toon(0xb8b2a6);
    const rust = toon(0x6a5340);
    const grass = toon(0x6cbc4a);
    const lampMat = toon(0xfff1a8, { emissive: 0xffcc66, emissiveIntensity: 0.55 });

    const SC = G.SURFCITY || {};
    const isl = T.islandRab, main = T.mainlandRab;
    const median = T.median || [];
    const ax = (main.x - isl.x), ay = (main.y - isl.y);
    const alen = Math.hypot(ax, ay) || 1;
    const ux = ax / alen, uy = ay / alen;

    const clearR = (T.rabR || 230) + (T.roadW || 88) * 0.55 + 36;
    function placeOut(c, x, z, minD) {
      const dx = x - c.x, dz = z - c.y, d = Math.hypot(dx, dz) || 1;
      if (d >= minD) return { x: x, z: z };
      const s = minD / d;
      return { x: c.x + dx * s, z: c.y + dz * s };
    }
    const oceX = 0.92, oceZ = 0.39, oceN = Math.hypot(oceX, oceZ);
    const ox = oceX / oceN, oz = oceZ / oceN;

    /* --- Intracoastal Waterway: a wide ribbon under the real deck, not the RAB axis. --- */
    if (median.length) {
      /* Thin boxes, same yaw as the jersey median, so the sound is reliably
         wide on BOTH sides of the span (PlaneGeometry + euler z was skewing). */
      for (let i = 0; i < median.length; i += 4) {
        const a = median[i];
        const b = median[Math.min(median.length - 1, i + 4)];
        const h = a.h != null ? a.h : (T.heightAt ? T.heightAt(a.x, a.y) : 0);
        if (h < 4) continue;
        const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
        const dx = b.x - a.x, dy = b.y - a.y;
        const len = Math.max(Math.hypot(dx, dy), 80) + 60;
        /* X = perpendicular (same convention as jersey boxes), Z = along the span. */
        const sheet = box(720, 0.16, len, waterMat, mx, 0.14, my);
        sheet.rotation.y = Math.atan2(a.dx || dx, a.dy || dy);
        sheet.castShadow = false;
        grp.add(sheet);
      }
    }

    /* Ocean east of the island, kept clear of the circulating hairpin. */
    const oceanPos = placeOut(isl, isl.x + ox * (clearR + 420), isl.y + oz * (clearR + 420), clearR + 360);
    const ocean = new (THREE().Mesh)(new (THREE().PlaneGeometry)(720, 620), oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(oceanPos.x, 0.08, oceanPos.z);
    ocean.receiveShadow = true;
    grp.add(ocean);
    /* A second pad so the ocean reads behind the beach from the crest. */
    const ocean2Pos = placeOut(isl, isl.x + ox * (clearR + 220) + 80, isl.y + oz * (clearR + 220) - 40, clearR + 200);
    const ocean2 = new (THREE().Mesh)(new (THREE().PlaneGeometry)(380, 240), oceanMat);
    ocean2.rotation.x = -Math.PI / 2;
    ocean2.rotation.z = -0.55;
    ocean2.position.set(ocean2Pos.x, 0.09, ocean2Pos.z);
    ocean2.receiveShadow = true;
    grp.add(ocean2);

    /* Surf lines (white foam bands) off Butter Beach. */
    for (let i = 0; i < 7; i++) {
      const foam = new (THREE().Mesh)(
        new (THREE().PlaneGeometry)(220 - i * 12, 5 + (i % 3)), foamMat);
      foam.rotation.x = -Math.PI / 2;
      foam.rotation.z = -0.55 + (i % 2 ? 0.04 : -0.03);
      const fp = placeOut(isl, ocean2Pos.x - 40 + i * 18, ocean2Pos.z - 40 + i * 22, clearR + 30);
      foam.position.set(fp.x, 0.16, fp.z);
      foam.receiveShadow = true;
      grp.add(foam);
    }

    /* Marsh islands around the span — sides and approaches, not a grass carpet mid-channel. */
    function nearRoad(x, z, padR) {
      if (T.onRoad && T.onRoad(x, z)) return true;
      if (T.nearestS && T.pointAt) {
        const s = T.nearestS(x, z);
        const pt = T.pointAt(s);
        const half = (T.roadW || 88) * 0.5 + 44 + (padR || 16);
        if (Math.hypot(x - pt.x, z - pt.y) < half) return true;
      }
      return false;
    }
    function marshPad(x, z, r, tall) {
      if (nearRoad(x, z, r)) return;
      const pad = cyl(r, tall || 1.15, marshMat, x, (tall || 1.15) * 0.45, z, 16);
      pad.scale.z = 0.88 + ((x + z) % 5) * 0.03;
      pad.castShadow = false;
      pad.receiveShadow = false;
      grp.add(pad);
    }
    if (median.length) {
      for (let i = 0; i < median.length; i += 7) {
        const m = median[i];
        const h = m.h != null ? m.h : 0;
        /* Keep mid-crest water clear so the drop reads; place pads on the shoulders. */
        if (h > (T.crestH || 120) * 0.65) continue;
        const nx = -m.dy, ny = m.dx;
        const side = (i / 7) % 2 ? 1 : -1;
        const dist = 200 + (i % 3) * 28;
        marshPad(m.x + nx * side * dist, m.y + ny * side * dist, 18 + (i % 4) * 6, 1.3);
        if (h < 22) {
          marshPad(m.x + nx * side * (dist + 40), m.y + ny * side * (dist + 40), 12 + (i % 3) * 4, 1.1);
        }
      }
    }
    /* Mainland marsh around the hairpin, well clear of the circulating roadway. */
    const marshClear = (T.rabR || 230) + (T.roadW || 88) * 0.55 + 70;
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const r = marshClear + 40 + (i % 4) * 22;
      const x = main.x + Math.cos(ang) * r, z = main.y + Math.sin(ang) * r;
      if (Math.hypot(x - main.x, z - main.y) < marshClear) continue;
      marshPad(x, z, 16 + (i % 4) * 5, 1.2);
    }

    /* Keep island / mainland scenery outside the circulating roadway. */
    const beachOrigin = placeOut(isl, isl.x + ox * (clearR + 80), isl.y + oz * (clearR + 80), clearR + 60);

    /* --- Butter Beach strip, dunes, sea oats --- */
    const beach = new (THREE().Mesh)(new (THREE().PlaneGeometry)(280, 110), sandMat);
    beach.rotation.x = -Math.PI / 2;
    beach.rotation.z = 0.55;
    beach.position.set(beachOrigin.x, 0.16, beachOrigin.z);
    beach.receiveShadow = true;
    grp.add(beach);
    for (let i = 0; i < 8; i++) {
      const dx = (i - 3.5) * 22, dz = (i - 3.5) * 10;
      const dune = cyl(16 + (i % 3) * 4, 3.2, duneMat,
        beachOrigin.x + dx - 40, 1.4, beachOrigin.z + dz - 24, 8);
      dune.scale.set(1.3, 1, 0.7);
      dune.rotation.y = 0.55;
      grp.add(dune);
      /* sea oats on the dune crest */
      for (let k = 0; k < 7; k++) {
        const oat = box(0.28, 3.4 + (k % 3) * 0.5, 0.28, oatMat,
          beachOrigin.x + dx - 40 + (k - 3) * 2.1, 3.6, beachOrigin.z + dz - 24 + (k % 2) * 2);
        oat.rotation.z = (k % 2 ? 0.15 : -0.12);
        grp.add(oat);
      }
    }

    /* Dense pastel stilt cottages along the beach strip, facing the ocean. */
    const houseYaw = 0.55;
    for (let i = 0; i < 22; i++) {
      const row = i < 12 ? 0 : 1;
      const col = row === 0 ? i : i - 12;
      const hx0 = beachOrigin.x - 80 + col * 20 + row * 10;
      const hz0 = beachOrigin.z - 70 + col * 9 - row * 22;
      const hp = placeOut(isl, hx0, hz0, clearR + 10);
      grp.add(addInk(stiltHouse(hp.x, hp.z, houseYaw, PASTELS[(i * 3) % PASTELS.length], i), 0.08));
    }

    /* candy umbrellas on the sand only */
    const umbCols = [0xff5a7a, 0xffe14a, 0x5ad0ff, 0xff8a2a, 0xffffff];
    for (let i = 0; i < 12; i++) {
      const g = new (THREE().Group)();
      const col = umbCols[i % umbCols.length];
      g.add(cyl(0.25, 6, toon(0xeeeeee), 0, 3, 0, 5));
      const cap = new (THREE().Mesh)(new (THREE().ConeGeometry)(4.2, 2.2, 8), toon(col));
      cap.position.y = 6.4;
      cap.rotation.x = Math.PI;
      g.add(cap);
      const up = placeOut(isl, beachOrigin.x - 20 + (i % 6) * 20, beachOrigin.z - 18 + ((i / 6) | 0) * 20, clearR + 8);
      g.position.set(up.x, 0, up.z);
      grp.add(addInk(g, 0.07));
    }

    /* --- Crumble Pier extending out into the ocean --- */
    const pier = new (THREE().Group)();
    pier.add(box(16, 1.3, 280, pierMat, 0, 1.5, 0));
    /* plank stripes */
    for (let i = -13; i <= 13; i++) {
      pier.add(box(16.2, 0.12, 1.1, i % 2 ? woodMat : plankMat, 0, 2.18, i * 10));
    }
    for (let i = -7; i <= 7; i++) {
      pier.add(box(1.3, 10, 1.3, rust, -6.2, -3.2, i * 18));
      pier.add(box(1.3, 10, 1.3, rust, 6.2, -3.2, i * 18));
    }
    pier.add(box(11, 8, 13, toon(0xf2c24a), 0, 6.0, -118));
    pier.add(box(12, 0.7, 14, toon(0xc45c1a), 0, 10.2, -118));
    const flags = [0xff3a3a, 0xffe14a, 0x3aa0ff];
    for (let i = 0; i < 8; i++) {
      pier.add(box(0.25, 5.2, 2.4, toon(flags[i % 3]), 0, 5.0, -80 + i * 22));
    }
    /* rail along the pier */
    pier.add(box(0.35, 1.8, 270, railMat, -7.4, 3.2, 0));
    pier.add(box(0.35, 1.8, 270, railMat, 7.4, 3.2, 0));
    const pierPos = placeOut(isl, isl.x + ox * (clearR + 200), isl.y + oz * (clearR + 200), clearR + 140);
    pier.position.set(pierPos.x, 0, pierPos.z);
    pier.rotation.y = 0.62;
    grp.add(addInk(pier, 0.1));
    T.pier = { x: pierPos.x, y: pierPos.z };

    /* --- Boardwalk Bites shop row by the island roundabout --- */
    const shopCols = [
      { wall: 0xff8ab8, name: "SALT  SHACK" },
      { wall: 0x7ed0e8, name: "BOARDWALK  BITES" },
      { wall: 0xffe07a, name: "TOAST  TIDES" },
      { wall: 0xc9a0ff, name: "SHELL  SHOP" },
      { wall: 0xffb070, name: "SUN  POP" },
    ];
    shopCols.forEach(function (s, i) {
      const g = new (THREE().Group)();
      g.add(box(18, 11, 14, toon(s.wall), 0, 5.5, 0));
      g.add(box(19, 0.7, 15, toon(0x222428), 0, 11.2, 0));
      g.add(box(18, 0.5, 4.5, toon(0xfff3c8), 0, 8.2, 7.4));
      const win = toon(0x88ddff, { transparent: true, opacity: 0.7 });
      g.add(box(5, 3.6, 0.2, win, -4, 4.8, 7.15));
      g.add(box(5, 3.6, 0.2, win, 4, 4.8, 7.15));
      if (G.makeSignTexture) {
        const tx = G.makeSignTexture([s.name], { w: 1024, h: 256, scale: 8, rgb: true, bg: "#111114", color: "#ffe14a" });
        const sm = new (THREE().MeshStandardMaterial)({ map: tx, roughness: 0.5 });
        sm.userData = { celOK: true };
        g.add(box(16, 4, 0.4, sm, 0, 13.4, 0.2));
      }
      /* Landward / west-south of the island RAB, clear of the circulating road. */
      const base = placeOut(isl, isl.x - 40 + i * 24, isl.y - 240 - i * 11, clearR + 24);
      g.position.set(base.x, 0, base.z);
      g.rotation.y = 0.35;
      grp.add(addInk(g, 0.1));
    });

    /* --- Soundside Toast Park + wooden plank boardwalk (not a dirt ramp) --- */
    const park = T.park || { x: 1100, y: 1590 };
    const parkPad = cyl(40, 0.9, grass, park.x, 0.5, park.y, 10);
    parkPad.scale.set(1.1, 1, 0.8);
    grp.add(parkPad);
    const pond = T.shortcut && T.shortcut.lake ? T.shortcut.lake : { x: park.x + 6, y: park.y - 8 };
    const pondMesh = cyl(22, 0.5, waterMat, pond.x, 0.62, pond.y, 12);
    pondMesh.scale.set(1.25, 1, 0.9);
    grp.add(pondMesh);
    function nearBoardwalk(x, z, pad) {
      const sc = T.shortcut;
      if (!sc || !sc.waypoints) return false;
      const pts = sc.waypoints;
      const r = (pad || 22);
      for (let i = 0; i < pts.length; i++) {
        if (Math.hypot(x - pts[i].x, z - pts[i].y) < r) return true;
      }
      if (sc.entry && Math.hypot(x - sc.entry.x, z - sc.entry.y) < r) return true;
      if (sc.ramp && Math.hypot(x - sc.ramp.x, z - sc.ramp.y) < r) return true;
      return false;
    }
    for (let i = 0; i < 3; i++) {
      const sh = new (THREE().Group)();
      sh.add(box(10, 0.5, 8, woodMat, 0, 3.4, 0));
      sh.add(box(0.5, 3.4, 0.5, woodMat, -4, 1.7, -3));
      sh.add(box(0.5, 3.4, 0.5, woodMat, 4, 1.7, -3));
      sh.add(box(0.5, 3.4, 0.5, woodMat, -4, 1.7, 3));
      sh.add(box(0.5, 3.4, 0.5, woodMat, 4, 1.7, 3));
      /* Offset off the plank run so tables never sit on the boardwalk. */
      const tx = park.x - 36 + i * 10, tz = park.y + 28 + (i % 2) * 10;
      if (nearBoardwalk(tx, tz, 24)) continue;
      sh.position.set(tx, 0, tz);
      grp.add(addInk(sh, 0.08));
    }
    const sc = T.shortcut;
    if (sc && sc.waypoints && sc.waypoints.length >= 3) {
      const pts = sc.waypoints;
      /* entry -> mid: flat plank walk. mid -> ramp: rising wooden launch.
         Leave the jump gap to the landing open. */
      addBoardwalk(grp, pts[0], pts[1], 0.55, plankMat, plankAlt, railWood, false);
      addBoardwalk(grp, pts[1], pts[2], 0.55, plankMat, plankAlt, railWood, true);
    }

    /* --- Tide Tower: a tall water tower just off the mainland hairpin, on the
       side the chase cam sees when arriving from the span and leaving toward it. */
    const tower = new (THREE().Group)();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI * 0.5 + 0.4;
      tower.add(box(1.8, 58, 1.8, rust, Math.cos(a) * 9, 29, Math.sin(a) * 9));
    }
    tower.add(cyl(16, 20, toon(0xd8dde4), 0, 62, 0, 12));
    tower.add(cyl(4.2, 7, toon(0xb0b6c0), 0, 74, 0, 8));
    tower.add(box(9, 5, 0.5, toon(0xf2c24a), 0, 62, 16.2));
    /* Park the tower just off the start / right of the outbound climb, where
       the title hero, the chase cam, and the mainland loop can all see it. */
    const start0 = T.pointAt(0);
    const sdx = start0.dx || -ux, sdy = start0.dy || -uy;
    /* The title / chase cameras frame the palm side of the start; put the tower
       there so it is not cropped off the opposite edge. */
    const rpx = -sdy, rpy = sdx;
    const towerPos = { x: start0.x + rpx * 70 + sdx * 40, z: start0.y + rpy * 70 + sdy * 40 };
    tower.position.set(towerPos.x, 0, towerPos.z);
    grp.add(addInk(tower, 0.1));
    T.tideTower = { x: towerPos.x, y: towerPos.z };

    /* Mainland cottages (a few, not a dense strip). */
    const mainHouseOff = [
      [-140, 40, 0.4], [-180, 90, -0.3], [200, -40, 0.8], [230, 40, 1.1],
    ];
    mainHouseOff.forEach(function (h, i) {
      const hp = placeOut(main, main.x + h[0], main.y + h[1], clearR + 8);
      grp.add(addInk(stiltHouse(hp.x, hp.z, h[2], PASTELS[(i + 2) % PASTELS.length], 40 + i), 0.08));
    });

    /* Monday Marina — docks on the sound, mainland side of the span. */
    const marina = new (THREE().Group)();
    marina.add(box(16, 1.1, 70, pierMat, 0, 1.1, 0));
    marina.add(box(40, 1.1, 10, pierMat, 12, 1.1, -20));
    marina.add(box(40, 1.1, 10, pierMat, 12, 1.1, 8));
    marina.add(box(40, 1.1, 10, pierMat, 12, 1.1, 28));
    for (let i = -2; i <= 2; i++) {
      marina.add(box(1.1, 6, 1.1, rust, -6, -1.6, i * 14));
      marina.add(box(1.1, 6, 1.1, rust, 6, -1.6, i * 14));
    }
    /* bait shack */
    marina.add(box(10, 7, 10, toon(0xf2c24a), -2, 4.8, -28));
    marina.add(box(11, 0.5, 11, toon(0x3a5f8a), -2, 8.5, -28));
    if (G.makeSignTexture) {
      const tx = G.makeSignTexture(["MONDAY  MARINA"], { w: 1024, h: 256, scale: 8, rgb: true, bg: "#111114", color: "#7ed0e8" });
      const sm = new (THREE().MeshStandardMaterial)({ map: tx, roughness: 0.5 });
      sm.userData = { celOK: true };
      marina.add(box(14, 3.2, 0.4, sm, -2, 10.4, -28));
    }
    /* a couple of tied-up skiffs */
    marina.add(addInk(makeSkiff(toon(0xefefef), toon(0x3a6a8a)), 0.07));
    marina.children[marina.children.length - 1].position.set(18, 0.8, -20);
    marina.add(addInk(makeSkiff(toon(0xffe08a), toon(0x3a6a8a)), 0.07));
    marina.children[marina.children.length - 1].position.set(18, 0.8, 8);
    /* Docks in the water on the opposite side of the start, in the visible sound. */
    let marinaPos = { x: start0.x - rpx * 170 + sdx * 90, z: start0.y - rpy * 170 + sdy * 90 };
    let marinaYaw = Math.atan2(sdx, sdy);
    marina.position.set(marinaPos.x, 0, marinaPos.z);
    marina.rotation.y = marinaYaw;
    grp.add(addInk(marina, 0.09));
    T.marina = { x: marinaPos.x, y: marinaPos.z };

    /* Palms along the beach, park, marina, and hairpins. */
    if (G.buildPalm) {
      const palmSpec = [
        [isl, 80, 40], [isl, 120, 70], [isl, 40, 20], [isl, 160, 90],
        [isl, 200, 110], [isl, 230, 130], [isl, 20, 0], [isl, 270, 150],
        [isl, -200, -80], [isl, -160, -40], [isl, -240, -70],
        [main, -40, 260], [main, 20, 300], [main, 40, -90], [main, 180, -80], [main, -140, 80],
      ];
      palmSpec.forEach(function (p, i) {
        const c = p[0];
        const pp = placeOut(c, c.x + p[1], c.y + p[2], clearR + 6);
        if (nearBoardwalk(pp.x, pp.z, 28)) return;
        const m = G.buildPalm(mats, 20 + i);
        m.position.set(pp.x, 0, pp.z);
        m.scale.setScalar(1.2 + (i % 3) * 0.14);
        grp.add(addInk(m, 0.07));
        if (!G._palms) G._palms = [];
        G._palms.push(m);
      });
    }

    /* Fill the field around the island hairpin: cottages, dunes, and palms
       on every side that is not already the beach strip. */
    (function fillIslandField() {
      const beachAng = Math.atan2(oz, ox);
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        let dang = Math.abs(Math.atan2(Math.sin(ang - beachAng), Math.cos(ang - beachAng)));
        if (dang < 0.55) continue; /* leave the beach arc alone */
        const dist = clearR + 55 + (i % 4) * 28;
        const x = isl.x + Math.cos(ang) * dist, z = isl.y + Math.sin(ang) * dist;
        if (nearBoardwalk(x, z, 36)) continue;
        if (i % 3 === 0) {
          const dune = cyl(14 + (i % 3) * 4, 2.8, duneMat, x, 1.3, z, 8);
          dune.scale.set(1.25, 1, 0.75);
          dune.rotation.y = ang;
          grp.add(dune);
        } else if (i % 3 === 1) {
          grp.add(addInk(stiltHouse(x, z, ang + 1.2, PASTELS[(i * 5) % PASTELS.length], 90 + i), 0.08));
        }
        if (G.buildPalm) {
          const pm = G.buildPalm(mats, 110 + i);
          const px = isl.x + Math.cos(ang + 0.12) * (dist + 18);
          const pz = isl.y + Math.sin(ang + 0.12) * (dist + 18);
          if (!nearBoardwalk(px, pz, 28)) {
            pm.position.set(px, 0, pz);
            pm.scale.setScalar(1.05 + (i % 3) * 0.12);
            grp.add(addInk(pm, 0.07));
          }
        }
      }
      /* a second, looser ring of cottages a bit farther out */
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.3;
        let dang = Math.abs(Math.atan2(Math.sin(ang - beachAng), Math.cos(ang - beachAng)));
        if (dang < 0.7) continue;
        const dist = clearR + 150 + (i % 3) * 20;
        const x = isl.x + Math.cos(ang) * dist, z = isl.y + Math.sin(ang) * dist;
        if (nearBoardwalk(x, z, 36)) continue;
        grp.add(addInk(stiltHouse(x, z, ang + 0.4, PASTELS[(i * 2 + 3) % PASTELS.length], 120 + i), 0.08));
      }
    })();

    /* Hairpin islands: a large grassy disc, curb, inner ring, and a few palms
       so the bigger roundabouts still read from the chase camera. */
    [isl, main].forEach(function (c, i) {
      const ri = R_inner(T);
      const disc = cyl(ri, 1.3, grass, c.x, 0.7, c.y, 24);
      grp.add(disc);
      const curb = new (THREE().Mesh)(new (THREE().TorusGeometry)(Math.max(20, ri - 2.4), 2.5, 6, 32), concrete);
      curb.rotation.x = Math.PI / 2;
      curb.position.set(c.x, 1.65, c.y);
      grp.add(curb);
      const ring = new (THREE().Mesh)(new (THREE().TorusGeometry)(Math.max(22, ri * 0.36), 2.2, 6, 24), concrete);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(c.x, 1.5, c.y);
      grp.add(ring);
      if (G.buildPalm) {
        const m = G.buildPalm(mats, 70 + i);
        m.position.set(c.x, 0, c.y);
        m.scale.setScalar(1.15);
        grp.add(addInk(m, 0.07));
        for (let k = 0; k < 5; k++) {
          const a = i * 1.2 + k * 1.26;
          const r = ri * (0.28 + (k % 3) * 0.16);
          const p2 = G.buildPalm(mats, 80 + i * 5 + k);
          p2.position.set(c.x + Math.cos(a) * r, 0, c.y + Math.sin(a) * r);
          p2.scale.setScalar(0.62 + (k % 3) * 0.12);
          grp.add(addInk(p2, 0.07));
        }
      }
      /* Chunkier infield: grassy mounds, flower tufts, a little plaza fountain. */
      for (let k = 0; k < 7; k++) {
        const a = i * 0.7 + k * 0.9;
        const r = ri * (0.22 + (k % 4) * 0.12);
        const mound = cyl(10 + (k % 3) * 3, 2.2 + (k % 2), toon(k % 2 ? 0x7ed15a : 0x5eaa3a),
          c.x + Math.cos(a) * r, 1.2, c.y + Math.sin(a) * r, 8);
        mound.scale.set(1.3, 1, 0.9);
        grp.add(mound);
      }
      const bushCols = (G.isReal && G.isReal())
        ? [0x3d7a32, 0x6a9a40, 0x2e5a28, 0x5a8030]
        : [0xff7aa8, 0xffef7a, 0x7ad0ff, 0xff9a4a];
      for (let k = 0; k < 14; k++) {
        const a = i + k * 0.45;
        const r = ri * (0.18 + (k % 5) * 0.11);
        grp.add(cyl(1.6, 1.8, toon(bushCols[k % 4]), c.x + Math.cos(a) * r, 2.2, c.y + Math.sin(a) * r, 6));
      }
      const fountain = cyl(8.5, 2.4, concrete, c.x + ri * 0.08, 2.0, c.y - ri * 0.08, 12);
      grp.add(fountain);
      grp.add(cyl(4.5, 3.6, toon(0x4ec4e8), c.x + ri * 0.08, 4.4, c.y - ri * 0.08, 10));
      grp.add(cyl(1.2, 5.2, toon(0xe8f8ff), c.x + ri * 0.08, 6.4, c.y - ri * 0.08, 8));
    });

    dressBridge(grp, T, { concrete: concrete, pierCap: pierCap, railMat: railMat, rust: rust, deckMat: deckMat, lampMat: lampMat });
    installMedianWalls(T);

    G._surfCityRoot = grp;
    if (G.dressRealCoast) G.dressRealCoast(grp, T);
    G._tideBoats = G._tideBoats || [];
    /* Sparkly cartoon water highlights over the ICW and ocean pads. */
    (function () {
      const n = 220;
      const pos = new Float32Array(n * 3);
      const mid = (median && median[(median.length * 0.5) | 0]) || { x: isl.x, y: isl.y };
      for (let i = 0; i < n; i++) {
        const along = (i / n - 0.5) * 900;
        const side = ((i * 17) % 80) - 40;
        const nx = -(mid.dy || 0), ny = mid.dx || 1;
        pos[i * 3] = mid.x + (mid.dx || 0) * along + nx * side * 6;
        pos[i * 3 + 1] = 0.4 + (i % 5) * 0.05;
        pos[i * 3 + 2] = mid.y + (mid.dy || 0) * along + ny * side * 6;
      }
      const geo = new (THREE().BufferGeometry)();
      geo.setAttribute("position", new (THREE().BufferAttribute)(pos, 3));
      const pts = new (THREE().Points)(geo, new (THREE().PointsMaterial)({
        color: 0xe8fbff, size: 3.2, transparent: true, opacity: 0.75,
        depthWrite: false, sizeAttenuation: false,
      }));
      pts.userData.noOutline = true;
      pts.frustumCulled = false;
      grp.add(pts);
      G._tideSparkle = pts;
      if (G.isReal && G.isReal()) { pts.visible = false; pts.userData.celOnly = true; }
    })();

    G.tickTideWorld = function (dt, time) {
      const t = time != null ? time : 0;
      if (G._tideSparkle && G._tideSparkle.material && G._tideSparkle.visible) {
        G._tideSparkle.material.opacity = 0.45 + Math.sin(t * 3.2) * 0.28;
        G._tideSparkle.material.size = 2.6 + Math.sin(t * 5.1) * 0.7;
      }
      const boats = G._tideBoats;
      if (!boats || !boats.length) return;
      boats.forEach(function (b) {
        const u = Math.sin(t * b.spd + b.phase) * b.amp;
        b.mesh.position.x = b.cx + b.nx * u;
        b.mesh.position.z = b.cz + b.ny * u;
        b.mesh.position.y = 1.35 + Math.sin(t * 2.2 + b.phase) * 0.28;
        const dir = Math.cos(t * b.spd + b.phase) >= 0 ? 1 : -1;
        b.mesh.rotation.y = Math.atan2(b.nx * dir, b.ny * dir);
      });
    };
  };

  function R_inner(T) {
    return Math.max(36, (T.rabR || 150) - (T.roadW || 88) * 0.5 - 8);
  }

  function stiltHouse(x, z, yaw, wallCol, seed) {
    if (G.isReal && G.isReal() && G.buildRealHouse) {
      const hh = G.buildRealHouse(G.mats, seed);
      hh.position.set(x, 0, z);
      hh.rotation.y = yaw;
      return hh;
    }
    const g = new (THREE().Group)();
    const w = 11 + (seed % 3) * 1.5;
    const d = 9 + (seed % 2) * 1.4;
    const h = 7.5 + (seed % 4) * 0.7;
    const stilts = 4.2;
    const post = toon(0x6a5340);
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    corners.forEach(function (c) {
      g.add(box(0.55, stilts, 0.55, post, c[0] * (w * 0.4), stilts * 0.5, c[1] * (d * 0.4)));
    });
    g.add(box(w, 0.45, d, toon(0xd8c8a8), 0, stilts, 0));
    g.add(box(w - 0.4, h, d - 0.4, toon(wallCol), 0, stilts + h * 0.5, 0));
    const roofH = 2.6;
    const roof = new (THREE().Mesh)(new (THREE().ConeGeometry)(w * 0.72, roofH, 4), toon(ROOFS[seed % ROOFS.length]));
    roof.position.y = stilts + h + roofH * 0.45;
    roof.rotation.y = Math.PI * 0.25;
    g.add(roof);
    const win = toon(0x88ddff, { transparent: true, opacity: 0.7 });
    g.add(box(2.2, 2.0, 0.2, win, -2.2, stilts + 3.2, d * 0.5 - 0.15));
    g.add(box(2.2, 2.0, 0.2, win, 2.2, stilts + 3.2, d * 0.5 - 0.15));
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    return g;
  }

  function makeSkiff(hullMat, stripeMat) {
    const g = new (THREE().Group)();
    g.add(box(4.2, 1.1, 11, hullMat, 0, 0.6, 0));
    g.add(box(4.3, 0.25, 11, stripeMat, 0, 1.2, 0));
    return g;
  }

  function makeSailboat() {
    const g = new (THREE().Group)();
    const hull = toon(0xf4f0e6);
    const stripe = toon(0xe0342c);
    const sail = toon(0xfffaf0);
    g.add(box(8, 2.2, 24, hull, 0, 1.2, 0));
    g.add(box(8.2, 0.4, 24, stripe, 0, 2.4, 0));
    g.add(cyl(0.38, 26, toon(0xeeeeee), 0, 15, 2, 6));
    const s = new (THREE().Mesh)(new (THREE().PlaneGeometry)(12, 20), sail);
    s.position.set(4.6, 14, 2);
    g.add(s);
    const s2 = s.clone();
    s2.rotation.y = Math.PI;
    s2.position.x = -0.05;
    g.add(s2);
    return addInk(g, 0.08);
  }

  function addBoardwalk(grp, a, b, y0, plankMat, plankAlt, railMat, rising) {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const yaw = Math.atan2(ux, uy);
    const plankW = 2.3, gap = 0.22, width = 13;
    const steps = Math.max(1, Math.floor(len / (plankW + gap)));
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const x = a.x + dx * t, z = a.y + dy * t;
      const y = rising ? y0 + t * 4.8 : y0;
      const p = box(width, 0.7, plankW, i % 2 ? plankAlt : plankMat, x, y + 0.55, z);
      p.rotation.y = yaw;
      if (rising) p.rotation.x = -0.22;
      grp.add(p);
    }
    /* side rails + posts */
    const railH = rising ? 2.6 : 2.2;
    const midY = rising ? y0 + 2.4 : y0 + 1.4;
    const left = box(0.28, railH * 0.35, len, railMat,
      (a.x + b.x) / 2 + nx * 5.2, midY + 0.7, (a.y + b.y) / 2 + ny * 5.2);
    left.rotation.y = yaw;
    grp.add(left);
    const right = box(0.28, railH * 0.35, len, railMat,
      (a.x + b.x) / 2 - nx * 5.2, midY + 0.7, (a.y + b.y) / 2 - ny * 5.2);
    right.rotation.y = yaw;
    grp.add(right);
    const posts = Math.max(2, Math.floor(len / 8));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const x = a.x + dx * t, z = a.y + dy * t;
      const y = rising ? y0 + t * 4.2 : y0;
      grp.add(box(0.38, 2.4, 0.38, railMat, x + nx * 5.2, y + 1.3, z + ny * 5.2));
      grp.add(box(0.38, 2.4, 0.38, railMat, x - nx * 5.2, y + 1.3, z - ny * 5.2));
    }
  }

  function dressBridge(grp, T, mats) {
    const isl = T.islandRab, main = T.mainlandRab;
    const median = T.median || [];
    const path = T.path || [];
    const half = (T.roadW || 88) / 2 + 2.6;

    /* Paired concrete pylons standing in the water, climbing with the deck. */
    let lastPierS = -999;
    for (let i = 0; i < median.length; i++) {
      const m = median[i];
      const h = m.h != null ? m.h : (T.heightAt ? T.heightAt(m.x, m.y) : 0);
      /* Skip the low approach so a thick pylon does not sit in the lawn. */
      if (h < 22) continue;
      const s = m.s != null ? m.s : i;
      /* Wider spacing so the span does not read as a forest of pillars. */
      if (s - lastPierS < 96 && lastPierS >= 0) continue;
      lastPierS = s;
      const nx = -m.dy, ny = m.dx;
      const span = 24;
      const thick = h > 90 ? 10.5 : 8.6;
      for (const side of [-1, 1]) {
        const px = m.x + nx * side * span * 0.5;
        const pz = m.y + ny * side * span * 0.5;
        const shaftH = h + 1.2;
        const shaft = box(thick, shaftH, thick, mats.concrete, px, shaftH * 0.5, pz);
        shaft.rotation.y = Math.atan2(m.dx, m.dy);
        grp.add(shaft);
        /* Waterline footing only when the shaft is actually standing in the channel,
           so low approach piers do not dump a concrete block in the grass. */
        if (h > 28) grp.add(box(12, 1.6, 12, mats.pierCap, px, 0.7, pz));
      }
      /* Cap beam tucked fully under the deck so it does not speck the span from a wide cam. */
      if (h > 22) {
        const cap = box(span + 10, 1.2, 8, mats.pierCap, m.x, h - 1.6, m.y);
        cap.rotation.y = Math.atan2(m.dx, m.dy);
        grp.add(cap);
      }
    }

    /* Substantial outer railings on the elevated span. */
    function nearestMed(x, y) {
      let best = null, bd = 1e15;
      for (let i = 0; i < median.length; i++) {
        const m = median[i];
        const d = (m.x - x) * (m.x - x) + (m.y - y) * (m.y - y);
        if (d < bd) { bd = d; best = m; }
      }
      return best;
    }
    let last = null;
    let poleEvery = 0;
    for (let i = 0; i < path.length; i += 2) {
      const p = path[i];
      const h = T.heightAt ? T.heightAt(p.x, p.y) : 0;
      if (h < 3) { last = null; continue; }
      const nx = -p.dy, ny = p.dx;
      let mx = isl.x, mz = isl.y;
      const med = nearestMed(p.x, p.y);
      if (med && Math.hypot(p.x - med.x, p.y - med.y) < 80) { mx = med.x; mz = med.y; }
      else {
        const c = Math.hypot(p.x - isl.x, p.y - isl.y) < Math.hypot(p.x - main.x, p.y - main.y) ? isl : main;
        mx = c.x; mz = c.y;
      }
      const toMid = (mx - p.x) * nx + (mz - p.y) * ny;
      const side = toMid >= 0 ? -1 : 1;
      const rx = p.x + nx * half * side, rz = p.y + ny * half * side;
      if (last) {
        const dx = rx - last.x, dz = rz - last.z, len = Math.hypot(dx, dz);
        if (len > 1 && len < 48) {
          const midH = (h + last.h) * 0.5;
          const rail = box(0.42, 1.15, len, mats.railMat, 0, 0, 0);
          rail.position.set((rx + last.x) / 2, midH + 2.15, (rz + last.z) / 2);
          rail.rotation.y = Math.atan2(dx, dz);
          grp.add(rail);
          const rail2 = box(0.42, 0.7, len, mats.railMat, 0, 0, 0);
          rail2.position.set((rx + last.x) / 2, midH + 1.15, (rz + last.z) / 2);
          rail2.rotation.y = Math.atan2(dx, dz);
          grp.add(rail2);
          /* posts */
          const post = box(0.5, 2.6, 0.5, mats.railMat, rx, h + 1.5, rz);
          grp.add(post);
        }
      }
      /* light poles along the outer rail, every ~8 path samples */
      poleEvery++;
      if (poleEvery >= 8 && h > 6) {
        poleEvery = 0;
        const pole = new (THREE().Group)();
        pole.add(cyl(0.28, 9.5, mats.railMat, 0, 4.75, 0, 6));
        const arm = box(0.28, 0.28, 3.2, mats.railMat, 0, 9.3, 1.2);
        pole.add(arm);
        const lamp = cyl(0.7, 0.7, mats.lampMat, 0, 8.9, 2.4, 8);
        pole.add(lamp);
        pole.position.set(rx, h, rz);
        /* arm aims over the lane */
        pole.rotation.y = Math.atan2(-nx * side, -ny * side);
        grp.add(pole);
      }
      last = { x: rx, z: rz, h: h };
    }

    /* Jersey barrier: a trapezoid stack (wide foot, slim mid, candy cap) so it
       does not read as a row of boxes along the median. */
    for (let i = 0; i < median.length; i += 2) {
      const m = median[i];
      const h = m.h != null ? m.h : (T.heightAt ? T.heightAt(m.x, m.y) : 0);
      const yaw = Math.atan2(m.dx, m.dy);
      const foot = box(2.8, 1.1, 13.6, mats.concrete, m.x, h + 0.55, m.y);
      foot.rotation.y = yaw;
      grp.add(foot);
      const body = box(1.9, 2.1, 13.6, mats.concrete, m.x, h + 2.05, m.y);
      body.rotation.y = yaw;
      grp.add(body);
      const lip = box(2.15, 0.34, 13.6, toon((i / 2 | 0) % 2 ? 0xe0342c : 0xf4f4f0), m.x, h + 3.22, m.y);
      lip.rotation.y = yaw;
      grp.add(lip);
    }

    /* Sailboats and a skiff passing under the mid-span, along the waterway. */
    G._tideBoats = [];
    if (median.length) {
      const mid = median[(median.length * 0.5) | 0];
      const nx = -mid.dy, ny = mid.dx;
      const boats = [
        { off: 40, along: 0, amp: 110, spd: 0.18, phase: 0.2, sail: true },
        { off: 130, along: 24, amp: 90, spd: 0.14, phase: 1.7, sail: true },
        { off: -120, along: -20, amp: 70, spd: 0.22, phase: 3.1, sail: false },
      ];
      boats.forEach(function (spec) {
        const mesh = spec.sail ? makeSailboat() : addInk(makeSkiff(toon(0xefefef), toon(0x3a6a8a)), 0.07);
        const cx = mid.x + mid.dx * spec.along;
        const cz = mid.y + mid.dy * spec.along;
        mesh.position.set(cx + nx * spec.off, 1.35, cz + ny * spec.off);
        grp.add(mesh);
        G._tideBoats.push({
          mesh: mesh, cx: cx, cz: cz, nx: nx, ny: ny,
          amp: spec.amp, spd: spec.spd, phase: spec.phase,
        });
      });
    }
  }

  function installMedianWalls(T) {
    if (!T.walls) T.walls = [];
    const segs = T.median || [];
    for (let i = 0; i < segs.length; i += 2) {
      const m = segs[i];
      T.walls.push({
        x: m.x, y: m.y, ang: m.ang,
        hl: 8,
        hd: 1.6,
        h: 4.0,
        y0: m.h != null ? m.h : (T.heightAt ? T.heightAt(m.x, m.y) : 0),
        kind: "median",
      });
    }
    if (!T.resolveWalls) T.resolveWalls = G.resolveWallsY0 || resolveWallsY0;
  }

  function resolveWallsY0(k) {
    const walls = this.walls || (G.track && G.track.walls) || [];
    if (!walls.length) return;
    const r = 5.4;
    const alt = k.alt || 0;
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const base = w.y0 || 0;
      if (alt < base - 1.2) continue;
      if (alt > base + (w.h || 12) * 0.82) continue;
      const ca = Math.cos(w.ang), sa = Math.sin(w.ang);
      const dx = k.x - w.x, dy = k.y - w.y;
      const lx = dx * ca + dy * sa;
      const ly = -dx * sa + dy * ca;
      const qx = Math.max(-w.hl, Math.min(w.hl, lx));
      const qy = Math.max(-w.hd, Math.min(w.hd, ly));
      const ex = lx - qx, ey = ly - qy;
      const d2 = ex * ex + ey * ey;
      const inside = Math.abs(lx) <= w.hl && Math.abs(ly) <= w.hd;
      if (!inside && d2 >= r * r) continue;
      let nx, ny, push;
      if (inside) {
        const pl = w.hl - Math.abs(lx);
        const pd = w.hd - Math.abs(ly);
        if (pl < pd) {
          const s = lx >= 0 ? 1 : -1;
          nx = ca * s; ny = sa * s;
          push = pl + r;
        } else {
          const s = ly >= 0 ? 1 : -1;
          nx = -sa * s; ny = ca * s;
          push = pd + r;
        }
      } else {
        const d = Math.sqrt(d2) || 1;
        const wx = w.x + qx * ca - qy * sa;
        const wy = w.y + qx * sa + qy * ca;
        nx = (k.x - wx) / d;
        ny = (k.y - wy) / d;
        push = r - d;
      }

      if (push > 0) {
        k.x += nx * push;
        k.y += ny * push;
        const vn = (k.vx || 0) * nx + (k.vy || 0) * ny;
        if (vn < -0.5) {
          /* Kill only the inward normal, yaw toward the tangent, keep most speed. */
          k.vx -= vn * nx;
          k.vy -= vn * ny;
          const hx = Math.cos(k.ang), hy = Math.sin(k.ang);
          const headOn = Math.max(0, -(hx * nx + hy * ny));
          const tx = -ny, ty = nx;
          const tSign = (hx * tx + hy * ty) >= 0 ? 1 : -1;
          const blend = 0.18 + 0.50 * headOn;
          k.ang = Math.atan2(hy + ty * tSign * blend, hx + tx * tSign * blend);
          const keep = headOn > 0.82 ? 0.80 : 0.97;
          const spd = Math.hypot(k.vx, k.vy);
          k.speed = Math.max(spd, Math.abs(k.speed)) * keep;
          const s = Math.hypot(k.vx, k.vy) || 1;
          k.vx = k.vx / s * k.speed;
          k.vy = k.vy / s * k.speed;
        }
      }
    }
  }
  G.resolveWallsY0 = resolveWallsY0;

  /* Review-camera helper kept for Pass 1 plates; Pass 2 shots use the live chase cam. */
  G.frameTide = function (which) {
    const G_ = G;
    if (G_.selectTrack && G_.trackId !== "surfcity") G_.selectTrack("surfcity");
    const T = G_.track;
    if (!T || T.id !== "surfcity") return null;
    if (G_.thawCam) G_.thawCam();
    if (G_.debug && G_.debug.startRaceNow) G_.debug.startRaceNow();
    if (G_.setCamMode) G_.setCamMode("chase");
    const path = T.path, total = T.total || (path && path[path.length - 1].s) || 1;
    const sc = T.shortcut || {};
    function atS(sWant) {
      let best = path[0], bd = 1e15;
      for (let i = 0; i < path.length; i++) {
        const d = Math.abs(path[i].s - sWant);
        if (d < bd) { bd = d; best = path[i]; }
      }
      return best;
    }
    let s = 0, p = path[0];
    if (which === "climb") { s = 0.04 * total; p = atS(s); }
    else if (which === "crest") { s = (T.boosts && T.boosts[0] && T.boosts[0].s) || 0.12 * total; p = atS(s); }
    else if (which === "island") { s = (T.islEnterS != null ? T.islEnterS + 80 : 0.30 * total); p = atS(s); }
    else if (which === "shortcut") { p = sc.ramp || sc.waypoints && sc.waypoints[1] || p; s = p.s || 0; }
    else if (which === "mainland") { s = (T.mainEnterS != null ? T.mainEnterS + 80 : 0.92 * total); p = atS(s); }
    else if (which === "pier") { p = path[0]; }
    const player = G_.field && G_.field.player;
    if (!player) return null;
    player.x = p.x; player.y = p.y;
    player.ang = Math.atan2(p.dy || 0, p.dx || 1);
    player.speed = 0;
    player.vx = 0; player.vy = 0;
    player.alt = T.heightAt ? T.heightAt(player.x, player.y) : 0;
    player.vz = 0; player.boostT = 0; player.spinT = 0;
    G_.field.karts.forEach(function (k) {
      if (k === player) return;
      k.x = 40; k.y = 40; k.speed = 0; k.vx = 0; k.vy = 0; k.alt = 0;
      const m = G_.kartMeshes && G_.kartMeshes.get(k.id);
      if (m) m.visible = false;
    });
    if (which === "wide" && G_.freezeCam) {
      const mid = (T.median && T.median[(T.median.length * 0.5) | 0]) || atS(0.12 * total);
      const nx = -(mid.dy || 0), ny = mid.dx || 1;
      const h = mid.h != null ? mid.h : (T.heightAt ? T.heightAt(mid.x, mid.y) : 40);
      const crest = T.crestH || h || 180;
      const dist = 280 + crest * 1.6;
      /* Sit above the deck and look slightly down so the roadway reads, not just the piers. */
      G_.freezeCam([mid.x + nx * dist, crest + 48, mid.y + ny * dist],
        [mid.x, crest * 0.62, mid.y]);
    } else if (G_.snapChaseCam) {
      G_.snapChaseCam();
    }
    return { which: which, s: s, alt: player.alt, x: player.x, y: player.y };
  };
})(window.TK = window.TK || {});
