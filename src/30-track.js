/* Monday Errands Suburb — procedural track map + racing line */
(function (G) {
  const SIZE = 2048;
  G.TRACK_SIZE = SIZE;

  /* Hand-designed loop, clockwise, start/finish on the south straight heading east. */
  const RAW = [
    [620, 1520], [780, 1524], [960, 1520], [1140, 1510], [1300, 1488],
    [1440, 1430], [1520, 1320], [1560, 1180], [1568, 1040], [1540, 900],
    [1460, 800], [1508, 720], [1540, 620], [1500, 520], [1400, 450],
    [1260, 410], [1100, 392], [940, 388], [780, 400], [640, 450],
    [540, 540], [490, 660], [470, 800], [480, 940], [540, 1060],
    [620, 1140], [540, 1240], [500, 1340], [530, 1440], [580, 1500],
  ];

  function catmull(pts, steps) {
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      for (let s = 0; s < steps; s++) {
        const t = s / steps, t2 = t * t, t3 = t2 * t;
        const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        out.push([x, y]);
      }
    }
    return out;
  }

  const TYPE = { OFF: 0, ROAD: 1, BOOST: 2, SHOULDER: 3, CHECK: 4, WATER: 5 };

  G.TRACK_CATALOG = [
    { id: "suburb", name: "Monday Errands Suburb", short: "Monday Errands" },
    { id: "graveyard", name: "Skullz Graveyard", short: "Skullz Graveyard" },
  ];
  G.trackId = G.trackId || "suburb";

  G.buildTrack = function (id) {
    id = id || G.trackId || "suburb";
    G.trackId = id;
    if (id === "graveyard") return buildGraveyardTrack();
    return buildSuburbTrack();
  };

  function buildSuburbTrack() {
    const line = catmull(RAW, 12);
    /* compute tangents + cumulative length */
    const path = [];
    let total = 0;
    for (let i = 0; i < line.length; i++) {
      const a = line[i], b = line[(i + 1) % line.length];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      path.push({ x: a[0], y: a[1], dx: dx / len, dy: dy / len, s: total, len });
      total += len;
    }
    path.forEach((p) => { p.total = total; });

    const map = document.createElement("canvas");
    map.width = SIZE; map.height = SIZE;
    const mctx = map.getContext("2d");
    const img = mctx.createImageData(SIZE, SIZE);
    const data = img.data;
    const typ = new Uint8Array(SIZE * SIZE);
    const rnd = G.seeded(1337);

    function setP(x, y, r, g, b, t) {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
      const i = y * SIZE + x;
      typ[i] = t;
      const p = i * 4;
      data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = 255;
    }
    function getT(x, y) {
      x = x | 0; y = y | 0;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return TYPE.OFF;
      return typ[y * SIZE + x];
    }

    /* grass + glitch noise */
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const n = rnd();
        let r, g, b;
        if (n > 0.9993) { r = 255; g = 43; b = 214; }
        else if (n > 0.9986) { r = 0; g = 240; b = 255; }
        else if (n > 0.7) { r = 28; g = 44; b = 18; }
        else if (n > 0.35) { r = 20; g = 30; b = 14; }
        else { r = 16; g = 24; b = 12; }
        /* faint grid of suburban lots */
        if (x % 96 < 1 || y % 96 < 1) { r += 8; g += 10; b += 6; }
        const p = (y * SIZE + x) * 4;
        data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = 255;
        typ[y * SIZE + x] = TYPE.OFF;
      }
    }

    const ROAD_W = 92;
    const SHOULDER_W = 118;

    function stamp(x, y, r, g, b, t, radius) {
      const rad = radius | 0;
      for (let oy = -rad; oy <= rad; oy++) {
        for (let ox = -rad; ox <= rad; ox++) {
          if (ox * ox + oy * oy > rad * rad) continue;
          setP(x + ox, y + oy, r, g, b, t);
        }
      }
    }

    /* shoulder then asphalt */
    for (const p of path) {
      stamp(p.x, p.y, 48, 44, 32, TYPE.SHOULDER, SHOULDER_W / 2);
    }
    for (const p of path) {
      const shade = ((p.s / 8) & 1) ? 0 : 8;
      stamp(p.x, p.y, 28 + shade, 28 + shade, 34 + shade, TYPE.ROAD, ROAD_W / 2);
    }

    /* edge lines + center dashes + cracks */
    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      const nx = -p.dy, ny = p.dx;
      const e = ROAD_W / 2 - 5;
      /* white edges */
      setP(p.x + nx * e, p.y + ny * e, 230, 230, 236, TYPE.ROAD);
      setP(p.x + nx * (e + 1), p.y + ny * (e + 1), 230, 230, 236, TYPE.ROAD);
      setP(p.x - nx * e, p.y - ny * e, 230, 230, 236, TYPE.ROAD);
      setP(p.x - nx * (e + 1), p.y - ny * (e + 1), 230, 230, 236, TYPE.ROAD);
      /* yellow dashes */
      if (((p.s / 18) | 0) % 2 === 0) {
        stamp(p.x, p.y, 255, 212, 0, TYPE.ROAD, 2);
      }
      /* occasional glitch crack */
      if (i % 47 === 0) {
        for (let k = -8; k <= 8; k++) {
          const col = k % 2 ? [0, 240, 255] : [40, 40, 48];
          setP(p.x + nx * k * 0.6 + p.dx * 2, p.y + ny * k * 0.6 + p.dy * 2, col[0], col[1], col[2], TYPE.ROAD);
        }
      }
    }

    /* start / finish — gold & black toast-checkered */
    const start = path[0];
    for (let s = -ROAD_W / 2; s < ROAD_W / 2; s++) {
      for (let t = -8; t < 8; t++) {
        const u = (s / 8) | 0, v = (t / 8) | 0;
        const on = ((u + v) & 1) === 0;
        const x = start.x + start.dx * t - start.dy * s;
        const y = start.y + start.dy * t + start.dx * s;
        if (on) setP(x, y, 255, 212, 0, TYPE.CHECK);
        else setP(x, y, 16, 16, 18, TYPE.CHECK);
      }
    }

    /* boost pads — cyan/gold chevrons on a few straights */
    const boostAt = [0.08, 0.22, 0.48, 0.72, 0.88];
    const boosts = [];
    boostAt.forEach((pct) => {
      const s = pct * total;
      const p = _at(path, s);
      const nx = -p.dy, ny = p.dx;
      for (let row = 0; row < 3; row++) {
        for (let s2 = -28; s2 <= 28; s2++) {
          const along = row * 10 + Math.abs(s2) * 0.15;
          const x = p.x + p.dx * along - p.dy * s2 * 0; /* center-ish */
          /* chevron: two diagonal bands */
        }
        for (let k = -20; k <= 20; k++) {
          const along = row * 12 + (20 - Math.abs(k)) * 0.35;
          const x = p.x + p.dx * along + nx * k;
          const y = p.y + p.dy * along + ny * k;
          const col = row % 2 ? [0, 240, 255] : [255, 212, 0];
          stamp(x, y, col[0], col[1], col[2], TYPE.BOOST, 2);
        }
      }
      boosts.push({ x: p.x, y: p.y, s });
    });

    mctx.putImageData(img, 0, 0);

    /* decorations placed off the shoulder */
    function sidePoint(pct, side, dist) {
      const p = _at(path, pct * total);
      return { x: p.x - p.dy * side * dist, y: p.y + p.dx * side * dist, ang: Math.atan2(p.dy, p.dx) };
    }
    function inShortcutYard(pct, side) {
      /* Inside of the last chicane is the dealership / lake shortcut. */
      return side === -1 && pct > 0.84 && pct < 0.995;
    }

    const props = [];
    /* landmark stores — close enough to read from the start straight */
    const vhs = sidePoint(0.07, 1, 78);
    props.push({ kind: "vhs", x: vhs.x, y: vhs.y, scale: 2.4 });
    const util = sidePoint(0.16, -1, 80);
    props.push({ kind: "utility", x: util.x, y: util.y, scale: 2.4 });
    const nook = sidePoint(0.55, 1, 80);
    props.push({ kind: "nook", x: nook.x, y: nook.y, scale: 2.4 });

    /* billboards */
    const glitch = sidePoint(0.03, -1, 76);
    props.push({ kind: "sign", variant: "glitch", x: glitch.x, y: glitch.y, scale: 2.2 });
    const sk = sidePoint(0.26, 1, 78);
    props.push({ kind: "sign", variant: "skull", x: sk.x, y: sk.y, scale: 2.0 });
    const itia = sidePoint(0.50, -1, 78);
    props.push({ kind: "sign", variant: "itia", x: itia.x, y: itia.y, scale: 2.0 });
    const hang = sidePoint(0.78, -1, 78);
    props.push({ kind: "sign", variant: "hang", x: hang.x, y: hang.y, scale: 2.0 });

    /* Florida-style palms everywhere along the loop and in yards */
    for (let i = 0; i < 52; i++) {
      const pct = (i * 0.0193 + 0.008) % 1;
      const side = i % 2 === 0 ? 1 : -1;
      const dist = 82 + (i % 7) * 16 + (i % 3) * 8;
      if (inShortcutYard(pct, side)) continue;
      const pl = sidePoint(pct, side, dist);
      props.push({ kind: "palm", x: pl.x, y: pl.y, scale: 0.95 + (i % 5) * 0.12, seed: 40 + i });
    }

    /* mailboxes, lamps, trees along the loop */
    for (let i = 0; i < 28; i++) {
      const pct = (i + 0.5) / 28;
      const side = i % 2 === 0 ? 1 : -1;
      const mb = sidePoint(pct, side, 70);
      if (inShortcutYard(pct, side)) continue;
      props.push({ kind: "mailbox", x: mb.x, y: mb.y, scale: 1.1 });
    }
    for (let i = 0; i < 18; i++) {
      const pct = (i + 0.25) / 18;
      const side = i % 2 ? 1 : -1;
      const lp = sidePoint(pct, side, 76);
      if (inShortcutYard(pct, side)) continue;
      props.push({ kind: "lamp", x: lp.x, y: lp.y, scale: 1.6 });
    }
    for (let i = 0; i < 16; i++) {
      const pct = (i + 0.1) / 16;
      const side = (i % 3 === 0) ? 1 : -1;
      const tr = sidePoint(pct, side, 140 + (i % 5) * 12);
      if (inShortcutYard(pct, side)) continue;
      props.push({ kind: "tree", x: tr.x, y: tr.y, scale: 1.8 + (i % 3) * 0.2 });
    }
    for (let i = 0; i < 24; i++) {
      const pct = (i + 0.3) / 24;
      const side = i % 2 ? 1 : -1;
      const sh = sidePoint(pct, side, 64 + (i % 3) * 6);
      if (inShortcutYard(pct, side)) continue;
      props.push({ kind: "shrub", x: sh.x, y: sh.y, scale: 1.2, seed: 80 + i });
    }
    for (let i = 0; i < 10; i++) {
      const pct = (i + 0.15) / 10;
      const side = i % 2 ? 1 : -1;
      const fn = sidePoint(pct, side, 92);
      if (inShortcutYard(pct, side)) continue;
      const pt = _at(path, pct * total);
      props.push({ kind: "fence", x: fn.x, y: fn.y, scale: 1, ang: Math.atan2(pt.dx, pt.dy) + Math.PI / 2 });
    }

    /* item boxes just off center on a few approaches */
    const items = [0.12, 0.34, 0.61, 0.79, 0.93].map((pct) => {
      const p = _at(path, pct * total);
      const lane = (pct * 10) % 1 > 0.5 ? 18 : -18;
      return { x: p.x - p.dy * lane, y: p.y + p.dx * lane, ready: true, t: 0 };
    });

    /* checkpoints evenly around the loop (index 0 is start/finish) */
    const CHECKS = 12;
    const checks = [];
    for (let i = 0; i < CHECKS; i++) {
      const p = _at(path, (i / CHECKS) * total);
      checks.push({ x: p.x, y: p.y, s: (i / CHECKS) * total, i });
    }

    /* Dealership shortcut: a marked side road peels off the last chicane,
       smashes through the showroom, launches a ramp over a pond, and lands
       just before the start/finish. Fair time save vs the tight west hook. */
    const entryP = _at(path, 0.882 * total);
    const entry = sidePoint(0.882, -1, 6);
    const branchA = { x: 624, y: 1168 };
    const dealerPt = { x: 630, y: 1220 };
    const dealerAng = Math.PI; /* +Z (front glass) faces world -Y / north */
    const rampPt = { x: 618, y: 1296 };
    const lake = { x: 598, y: 1382, rx: 50, ry: 58 };
    const landPt = { x: 575, y: 1474 };
    const landS = 0.978 * total;
    const mergeP = _at(path, landS);

    function stampRoad(x, y, radius) {
      const rad = radius | 0;
      for (let oy = -rad; oy <= rad; oy++) {
        for (let ox = -rad; ox <= rad; ox++) {
          if (ox * ox + oy * oy > rad * rad) continue;
          setP(x + ox, y + oy, 40, 40, 46, TYPE.ROAD);
        }
      }
    }
    function stampDisk(x, y, radius, r, g, b, typId, skipRoad) {
      const rad = radius | 0;
      for (let oy = -rad; oy <= rad; oy++) {
        for (let ox = -rad; ox <= rad; ox++) {
          if (ox * ox + oy * oy > rad * rad) continue;
          if (skipRoad) {
            const cur = getT(x + ox, y + oy);
            if (cur === TYPE.ROAD || cur === TYPE.BOOST || cur === TYPE.CHECK) continue;
          }
          setP(x + ox, y + oy, r, g, b, typId);
        }
      }
    }
    function stampSeg(ax, ay, bx, by, half, r, g, b, typId, skipRoad) {
      const dx = bx - ax, dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const steps = Math.max(8, Math.ceil(len / 8));
      for (let i = 0; i <= steps; i++) {
        const tt = i / steps;
        stampDisk(ax + dx * tt, ay + dy * tt, half, r, g, b, typId, skipRoad);
      }
    }

    /* Warmer, slightly narrower asphalt so the minimap reads as a side road. */
    const SR = 92, SG = 74, SB = 46, SH = 30;
    stampSeg(entryP.x, entryP.y, branchA.x, branchA.y, SH + 8, SR, SG, SB, TYPE.ROAD);
    stampSeg(branchA.x, branchA.y, dealerPt.x, dealerPt.y, SH, SR, SG, SB, TYPE.ROAD);
    stampSeg(dealerPt.x, dealerPt.y, rampPt.x, rampPt.y, SH, SR, SG, SB, TYPE.ROAD);
    /* Pond between the ramp and the landing — do not eat the main loop. */
    for (let yy = -lake.ry; yy <= lake.ry; yy++) {
      for (let xx = -lake.rx; xx <= lake.rx; xx++) {
        if ((xx * xx) / (lake.rx * lake.rx) + (yy * yy) / (lake.ry * lake.ry) > 1) continue;
        const cur = getT(lake.x + xx, lake.y + yy);
        if (cur === TYPE.ROAD || cur === TYPE.BOOST || cur === TYPE.CHECK) continue;
        setP(lake.x + xx, lake.y + yy, 36, 92, 168, TYPE.WATER);
      }
    }
    /* Landing pad starts SOUTH of the pond — do not pave a road through the water. */
    const landStart = { x: landPt.x, y: lake.y + lake.ry + 10 };
    stampSeg(landStart.x, landStart.y, landPt.x, landPt.y, SH + 8, SR, SG, SB, TYPE.ROAD);
    stampSeg(landPt.x, landPt.y, mergeP.x, mergeP.y, ROAD_W * 0.55, 40, 40, 46, TYPE.ROAD);

    mctx.putImageData(img, 0, 0);
    /* Gold dashes + arrow chevrons down the branch (minimap + texture). */
    mctx.strokeStyle = "rgba(245,200,60,0.95)";
    mctx.lineWidth = 5;
    mctx.setLineDash([18, 12]);
    mctx.beginPath();
    mctx.moveTo(entryP.x, entryP.y);
    mctx.lineTo(branchA.x, branchA.y);
    mctx.lineTo(dealerPt.x, dealerPt.y);
    mctx.lineTo(rampPt.x, rampPt.y);
    mctx.stroke();
    mctx.setLineDash([]);
    mctx.fillStyle = "rgba(245,200,60,0.95)";
    function chevron(x, y) {
      mctx.beginPath();
      mctx.moveTo(x, y + 16);
      mctx.lineTo(x - 12, y - 6);
      mctx.lineTo(x + 12, y - 6);
      mctx.closePath();
      mctx.fill();
    }
    chevron(622, 1174);
    chevron(624, 1240);
    chevron(620, 1276);
    const painted = mctx.getImageData(0, 0, SIZE, SIZE);
    data.set(painted.data);

    const typ0 = new Uint8Array(typ);
    const pix0 = new Uint8ClampedArray(data);

    const dealership = {
      x: dealerPt.x, y: dealerPt.y, ang: dealerAng,
      hallW: 36, hallD: 42, smashed: false, shortcutOn: false,
    };

    function openShortcut() {
      if (dealership.shortcutOn) return;
      dealership.shortcutOn = true;
      G._mini = null;
      G._mapU32 = null;
    }
    function restoreShortcut() {
      typ.set(typ0);
      data.set(pix0);
      mctx.putImageData(img, 0, 0);
      dealership.shortcutOn = false;
      dealership.smashed = false;
      G._mini = null;
      G._mapU32 = null;
    }
    function isWater(x, y) {
      if (getT(x, y) === TYPE.WATER) return true;
      const dx = (x - lake.x) / lake.rx, dy = (y - lake.y) / lake.ry;
      return dx * dx + dy * dy < 0.92 && getT(x, y) !== TYPE.ROAD;
    }
    function skipShortcutChecks(k) {
      const n = checks.length;
      if (!n) return;
      if (k.nextCheck % n === 0 && k.nextCheck >= n) return;
      if ((k.nextCheck % n) < 10 && k.nextCheck < n) return;
      k.nextCheck = k.nextCheck + (n - (k.nextCheck % n));
    }

    props.push({ kind: "sign", variant: "shortcut", x: 600, y: 1158, scale: 2.4, ang: Math.PI });
    props.push({ kind: "sign", variant: "shortcut", x: 662, y: 1164, scale: 2.4, ang: Math.PI });
    props.push({ kind: "ramp", variant: "launch", x: rampPt.x, y: rampPt.y, ang: Math.atan2(landPt.x - rampPt.x, landPt.y - rampPt.y), scale: 1.25 });

    for (let i = props.length - 1; i >= 0; i--) {
      const pr = props[i];
      if (pr.kind === "ramp" || (pr.kind === "sign" && pr.variant === "shortcut")) continue;
      const dx = (pr.x - lake.x) / (lake.rx + 22), dy = (pr.y - lake.y) / (lake.ry + 22);
      if (dx * dx + dy * dy < 1) props.splice(i, 1);
    }

    const scWaypoints = [

      { x: entry.x, y: entry.y },
      { x: branchA.x, y: branchA.y },
      { x: dealerPt.x, y: dealerPt.y - 30 },
      { x: dealerPt.x, y: dealerPt.y + 30 },
      { x: rampPt.x, y: rampPt.y },
      { x: landPt.x, y: landPt.y },
    ];

    G.track = {
      id: "suburb", theme: "suburb",
      displayName: "Monday Errands Suburb", shortName: "Monday Errands",
      size: SIZE, map, typ, path, total, boosts, props, items, checks,
      jumps: [{
        byPos: true, x: rampPt.x, y: rampPt.y,
        ang: Math.atan2(landPt.x - rampPt.x, landPt.y - rampPt.y),
        rad: 30, launch: 36, boost: true, shortcut: true,
        aimX: landPt.x, aimY: landPt.y,
      }],
      lakes: [lake],
      shortcut: {
        entry: { x: entry.x, y: entry.y },
        waypoints: scWaypoints,
        landing: { x: landPt.x, y: landPt.y, s: landS },
        ramp: rampPt,
        lake, s0: 0.882 * total, s1: landS,
      },
      roadW: ROAD_W, dealership, openShortcut, restoreShortcut, stampRoad,
      isWater, skipShortcutChecks,
      typeAt(x, y) { return getT(x, y); },
      onRoad(x, y) {
        const t = getT(x, y);
        return t === TYPE.ROAD || t === TYPE.BOOST || t === TYPE.CHECK;
      },
      isBoost(x, y) { return getT(x, y) === TYPE.BOOST; },
      nearestS(x, y) { return _nearestS(path, x, y); },
      pointAt(s) { return _at(path, ((s % total) + total) % total); },
      TYPE,
    };
    return G.track;
  }


  const RAW_GY = [
    /* Start south heading east, a winding dusk loop with a tight northern hairpin. */
    [500, 1500], [740, 1510], [1000, 1504], [1260, 1470], [1460, 1400],
    [1560, 1280], [1600, 1100], [1580, 920], [1500, 760],
    [1380, 640], [1220, 560], [1060, 520], [900, 540],
    /* hairpin — tight 180, drift-friendly */
    [780, 620], [720, 740], [760, 860], [900, 920], [1040, 900],
    [1160, 980], [1140, 1120], [1000, 1220], [820, 1280],
    [640, 1340], [540, 1420],
  ];

  function buildGraveyardTrack() {
    const line = catmull(RAW_GY, 12);
    const path = [];
    let total = 0;
    for (let i = 0; i < line.length; i++) {
      const a = line[i], b = line[(i + 1) % line.length];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      path.push({ x: a[0], y: a[1], dx: dx / len, dy: dy / len, s: total, len });
      total += len;
    }
    path.forEach((p) => { p.total = total; });

    const map = document.createElement("canvas");
    map.width = SIZE; map.height = SIZE;
    const mctx = map.getContext("2d");
    const img = mctx.createImageData(SIZE, SIZE);
    const data = img.data;
    const typ = new Uint8Array(SIZE * SIZE);
    const rnd = G.seeded(4242);

    function setP(x, y, r, g, b, t) {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
      const i = y * SIZE + x;
      typ[i] = t;
      const p = i * 4;
      data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = 255;
    }
    function getT(x, y) {
      x = x | 0; y = y | 0;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return TYPE.OFF;
      return typ[y * SIZE + x];
    }

    /* purple-violet turf */
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const n = rnd();
        let r, g, b;
        if (n > 0.997) { r = 255; g = 230; b = 160; } /* tiny sparkle in the grass */
        else if (n > 0.7) { r = 78; g = 52; b = 112; }
        else if (n > 0.35) { r = 64; g = 42; b = 98; }
        else { r = 52; g = 34; b = 84; }
        const p = (y * SIZE + x) * 4;
        data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = 255;
        typ[y * SIZE + x] = TYPE.OFF;
      }
    }

    const ROAD_W = 88;
    const SHOULDER_W = 114;
    function stamp(x, y, r, g, b, t, radius) {
      const rad = radius | 0;
      for (let oy = -rad; oy <= rad; oy++) {
        for (let ox = -rad; ox <= rad; ox++) {
          if (ox * ox + oy * oy > rad * rad) continue;
          setP(x + ox, y + oy, r, g, b, t);
        }
      }
    }
    for (const p of path) stamp(p.x, p.y, 70, 52, 92, TYPE.SHOULDER, SHOULDER_W / 2);
    for (const p of path) {
      const shade = ((p.s / 8) & 1) ? 0 : 8;
      stamp(p.x, p.y, 48 + shade, 48 + shade, 56 + shade, TYPE.ROAD, ROAD_W / 2);
    }
    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      const nx = -p.dy, ny = p.dx;
      const e = ROAD_W / 2 - 5;
      setP(p.x + nx * e, p.y + ny * e, 230, 230, 236, TYPE.ROAD);
      setP(p.x - nx * e, p.y - ny * e, 230, 230, 236, TYPE.ROAD);
      if (((p.s / 18) | 0) % 2 === 0) stamp(p.x, p.y, 255, 212, 0, TYPE.ROAD, 2);
    }
    const start = path[0];
    for (let s = -ROAD_W / 2; s < ROAD_W / 2; s++) {
      for (let tt = -8; tt < 8; tt++) {
        const u = (s / 8) | 0, v = (tt / 8) | 0;
        const on = ((u + v) & 1) === 0;
        const x = start.x + start.dx * tt - start.dy * s;
        const y = start.y + start.dy * tt + start.dx * s;
        if (on) setP(x, y, 255, 212, 0, TYPE.CHECK);
        else setP(x, y, 16, 16, 18, TYPE.CHECK);
      }
    }
    const boostAt = [0.18, 0.44, 0.70, 0.90];
    const boosts = [];
    boostAt.forEach((pct) => {
      const s = pct * total;
      const p = _at(path, s);
      const nx = -p.dy, ny = p.dx;
      for (let row = 0; row < 3; row++) {
        for (let k = -20; k <= 20; k++) {
          const along = row * 12 + (20 - Math.abs(k)) * 0.35;
          stamp(p.x + p.dx * along + nx * k, p.y + p.dy * along + ny * k,
            row % 2 ? 0 : 255, row % 2 ? 240 : 212, row % 2 ? 255 : 0, TYPE.BOOST, 2);
        }
      }
      boosts.push({ x: p.x, y: p.y, s });
    });
    mctx.putImageData(img, 0, 0);

    function sidePoint(pct, side, dist) {
      const p = _at(path, pct * total);
      return { x: p.x - p.dy * side * dist, y: p.y + p.dx * side * dist, ang: Math.atan2(p.dy, p.dx) };
    }

    const props = [];
    /* Hero RIP stones along the track edges (instanced fill is added in populateGraveyardHorizon) */
    for (let i = 0; i < 36; i++) {
      const pct = (i * 0.027 + 0.02) % 1;
      const side = i % 2 === 0 ? 1 : -1;
      const dist = 58 + (i % 5) * 7;
      const st = sidePoint(pct, side, dist);
      props.push({ kind: "tombstone", x: st.x, y: st.y, scale: 2.0 + (i % 4) * 0.25, seed: i });
    }
    /* a cluster near the hairpin and around the crypt */
    for (let i = 0; i < 12; i++) {
      const st = sidePoint(0.42, 1, 120 + (i % 5) * 14);
      props.push({ kind: "tombstone", x: st.x + (i * 13) % 36 - 18, y: st.y + (i * 9) % 28 - 14, scale: 2.1, seed: 200 + i });
    }

    /* Mr. Toasty's Crypt — landmark in the west infield, sign faces the track */
    const crypt = sidePoint(0.82, 1, 115);
    props.push({ kind: "crypt", x: crypt.x, y: crypt.y, scale: 1.85, ang: crypt.ang + Math.PI / 2 });

    /* broken fences along stretches */
    for (let i = 0; i < 14; i++) {
      const pct = (i + 0.2) / 14;
      const side = i % 2 ? 1 : -1;
      const fn = sidePoint(pct, side, 78);
      const pt = _at(path, pct * total);
      props.push({ kind: "brokenFence", x: fn.x, y: fn.y, scale: 1, ang: Math.atan2(pt.dx, pt.dy) + Math.PI / 2 });
    }

    /* bare trees */
    for (let i = 0; i < 18; i++) {
      const pct = (i + 0.08) / 18;
      const side = i % 2 ? -1 : 1;
      const tr = sidePoint(pct, side, 120 + (i % 5) * 18);
      props.push({ kind: "bareTree", x: tr.x, y: tr.y, scale: 1.2 + (i % 3) * 0.2, seed: i });
    }

    /* a billboard nod */
    const sign = sidePoint(0.08, -1, 80);
    props.push({ kind: "sign", variant: "skull", x: sign.x, y: sign.y, scale: 2.0 });

    /* two jumps: after the start straight, and on the east run */
    const jumpPct = [0.10, 0.28];
    const jumps = [];
    jumpPct.forEach((pct, i) => {
      const p = _at(path, pct * total);
      jumps.push({ s: p.s, x: p.x, y: p.y, len: 30, launch: 36 + i * 4, boost: true });
      props.push({
        kind: "ramp", x: p.x, y: p.y, scale: 1,
        ang: Math.atan2(p.dx, p.dy),
      });
    });

    const items = [0.14, 0.32, 0.48, 0.66, 0.84, 0.94].map((pct) => {
      const p = _at(path, pct * total);
      const lane = (pct * 10) % 1 > 0.5 ? 18 : -18;
      return { x: p.x - p.dy * lane, y: p.y + p.dx * lane, ready: true, t: 0 };
    });

    const checks = [];
    for (let i = 0; i < 12; i++) {
      const p = _at(path, (i / 12) * total);
      checks.push({ x: p.x, y: p.y, s: (i / 12) * total, i });
    }

    function stampRoad() {}
    function openShortcut() {}
    function restoreShortcut() {}

    G.track = {
      id: "graveyard", theme: "graveyard",
      displayName: "Skullz Graveyard", shortName: "Skullz Graveyard",
      size: SIZE, map, typ, path, total, boosts, props, items, checks, jumps,
      roadW: ROAD_W, gateGuide: 30, dealership: null, openShortcut, restoreShortcut, stampRoad,
      typeAt(x, y) { return getT(x, y); },
      onRoad(x, y) {
        const t = getT(x, y);
        return t === TYPE.ROAD || t === TYPE.BOOST || t === TYPE.CHECK;
      },
      isBoost(x, y) { return getT(x, y) === TYPE.BOOST; },
      nearestS(x, y) { return _nearestS(path, x, y); },
      pointAt(s) { return _at(path, ((s % total) + total) % total); },
      TYPE,
    };
    return G.track;
  }



  function _at(path, s) {
    const total = path[0].total;
    s = ((s % total) + total) % total;
    /* binary search */
    let lo = 0, hi = path.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (path[mid].s <= s) lo = mid; else hi = mid - 1;
    }
    const p = path[lo];
    const t = (s - p.s) / (p.len || 1);
    return { x: p.x + p.dx * (s - p.s), y: p.y + p.dy * (s - p.s), dx: p.dx, dy: p.dy, s };
  }
  function _nearestS(path, x, y) {
    let best = 0, bd = 1e15;
    /* coarse then refine */
    const step = 6;
    for (let i = 0; i < path.length; i += step) {
      const p = path[i];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bd) { bd = d; best = i; }
    }
    const lo = Math.max(0, best - step);
    const hi = Math.min(path.length - 1, best + step);
    for (let i = lo; i <= hi; i++) {
      const p = path[i];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bd) { bd = d; best = i; }
    }
    return path[best].s;
  }
})(window.TK = window.TK || {});
