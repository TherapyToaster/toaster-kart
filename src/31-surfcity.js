/* Toaster Tide Run — Surf City there-and-back track data + typemap.
   Self-contained: only registers into TRACK_CATALOG / buildTrack. */
(function (G) {
  const SIZE = 2048;
  const TYPE = { OFF: 0, ROAD: 1, BOOST: 2, SHOULDER: 3, CHECK: 4, WATER: 5 };
  const ROAD_W = 88;
  const CREST_H = 70;
  const RAB_R = 150;
  const ISLAND = { x: 1328.83, y: 1519.32 };
  const MAINLAND = { x: 719.17, y: 528.68 };

  /* Closed Catmull-Rom control points, y-down, start on the island-bound deck. */
  const RAW = [
    [704.5, 777.0], [712.8, 872.8], [721.1, 968.5], [729.4, 1064.3], [745.9, 1169.9],
    [763.7, 1220.6], [814.8, 1315.6], [887.0, 1398.3], [929.3, 1431.8], [1024.6, 1483.8],
    [1122.7, 1513.9], [1169.0, 1526.9], [1257.9, 1651.5], [1329.6, 1669.3], [1401.2, 1650.7],
    [1455.2, 1600.2], [1465.4, 1457.2], [1419.1, 1399.5], [1350.9, 1370.9], [1277.3, 1378.4],
    [1168.2, 1410.4], [1079.3, 1384.8], [999.8, 1344.5], [928.2, 1280.1], [875.8, 1197.4],
    [846.4, 1106.8], [837.5, 1014.7], [829.2, 919.0], [820.9, 823.2], [816.8, 775.3],
    [808.4, 679.6], [854.7, 593.0], [868.9, 520.2], [793.2, 398.2], [721.6, 378.7],
    [649.5, 395.8], [594.4, 445.4], [581.6, 588.5], [627.0, 647.0], [694.9, 676.7],
  ];

  const AXIS_DX = MAINLAND.x - ISLAND.x;
  const AXIS_DY = MAINLAND.y - ISLAND.y;
  const AXIS_LEN = Math.hypot(AXIS_DX, AXIS_DY) || 1;
  const AXIS_UX = AXIS_DX / AXIS_LEN, AXIS_UY = AXIS_DY / AXIS_LEN;
  const RAMP_START = RAB_R + 10;

  function catmull(pts, steps) {
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      for (let s = 0; s < steps; s++) {
        const t = s / steps, t2 = t * t, t3 = t2 * t;
        const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        out.push([x, y]);
      }
    }
    return out;
  }
  function atPath(path, s) {
    const total = path[0].total;
    s = ((s % total) + total) % total;
    let lo = 0, hi = path.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (path[mid].s <= s) lo = mid; else hi = mid - 1;
    }
    const p = path[lo];
    return { x: p.x + p.dx * (s - p.s), y: p.y + p.dy * (s - p.s), dx: p.dx, dy: p.dy, s };
  }
  function axisT(x, y) {
    return ((x - ISLAND.x) * AXIS_UX + (y - ISLAND.y) * AXIS_UY) / AXIS_LEN;
  }
  function heightAt(x, y) {
    const dIsl = Math.hypot(x - ISLAND.x, y - ISLAND.y);
    const dMain = Math.hypot(x - MAINLAND.x, y - MAINLAND.y);
    if (dIsl < RAMP_START || dMain < RAMP_START) return 0;
    const t = axisT(x, y);
    const t0 = RAMP_START / AXIS_LEN, t1 = 1 - t0;
    if (t <= t0 || t >= t1) return 0;
    const u = (t - t0) / (t1 - t0);
    return CREST_H * Math.sin(Math.PI * u);
  }
  function onCorridor(x, y, pad) {
    const t = axisT(x, y);
    if (t < -0.04 || t > 1.04) return false;
    const px = ISLAND.x + AXIS_UX * t * AXIS_LEN, py = ISLAND.y + AXIS_UY * t * AXIS_LEN;
    return Math.hypot(x - px, y - py) < (ROAD_W + 40 + (pad || 0));
  }

  function buildSurfCityTrack() {
    const line = catmull(RAW, 12);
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
    const rnd = G.seeded(21050);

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
    function stamp(x, y, r, g, b, t, radius) {
      const rad = radius | 0;
      for (let oy = -rad; oy <= rad; oy++) {
        for (let ox = -rad; ox <= rad; ox++) {
          if (ox * ox + oy * oy > rad * rad) continue;
          setP(x + ox, y + oy, r, g, b, t);
        }
      }
    }
    function stampSeg(ax, ay, bx, by, rad, r, g, b, t) {
      const steps = Math.max(2, (Math.hypot(bx - ax, by - ay) / 4) | 0);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        stamp(ax + (bx - ax) * u, ay + (by - ay) * u, r, g, b, t, rad);
      }
    }

    /* sand / grass base */
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const n = rnd();
        let r, g, b;
        if (n > 0.7) { r = 110; g = 186; b = 78; }
        else if (n > 0.35) { r = 98; g = 172; b = 70; }
        else { r = 88; g = 158; b = 64; }
        const p = (y * SIZE + x) * 4;
        data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = 255;
        typ[y * SIZE + x] = TYPE.OFF;
      }
    }

    /* Median between opposite carriageways (the OSM bridge is offset from the
       straight RAB–RAB axis, so the jersey barrier must follow the lanes). */
    function buildMedian() {
      const segs = [];
      const outPts = [], retPts = [];
      for (const p of path) {
        if (p.s < 0.36 * total) outPts.push(p);
        else if (p.s > 0.44 * total && p.s < 0.84 * total) retPts.push(p);
      }
      for (let i = 0; i < outPts.length; i++) {
        const p = outPts[i];
        let best = null, bd = 1e15;
        for (let j = 0; j < retPts.length; j++) {
          const q = retPts[j];
          const d = (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
          if (d < bd) { bd = d; best = q; }
        }
        if (!best) continue;
        const gap = Math.sqrt(bd);
        if (gap < 90 || gap > 140) continue;
        const x = (p.x + best.x) * 0.5, y = (p.y + best.y) * 0.5;
        const dI = Math.hypot(x - ISLAND.x, y - ISLAND.y);
        const dM = Math.hypot(x - MAINLAND.x, y - MAINLAND.y);
        if (dI < RAB_R + 28 || dM < RAB_R + 28) continue;
        segs.push({
          x, y, ang: Math.atan2(p.dy, p.dx), dx: p.dx, dy: p.dy,
          h: heightAt(x, y), gap, s: p.s,
        });
      }
      return segs;
    }
    const median = buildMedian();

    /* Water under the actual deck + a sound band + the SE ocean. Road stamps over. */
    function stampWater(x, y, rad) {
      /* Keep circulating roadways and their infields dry. */
      const keep = RAB_R + ROAD_W * 0.55;
      let r = rad;
      const dI = Math.hypot(x - ISLAND.x, y - ISLAND.y);
      const dM = Math.hypot(x - MAINLAND.x, y - MAINLAND.y);
      if (dI < keep + r) r = Math.min(r, Math.max(0, dI - keep));
      if (dM < keep + r) r = Math.min(r, Math.max(0, dM - keep));
      if (r < 4) return;
      stamp(x, y, 42, 140, 196, TYPE.WATER, r);
    }
    for (let i = 0; i < median.length; i += 2) {
      const m = median[i];
      const nx = -m.dy, ny = m.dx;
      stampWater(m.x, m.y, 200);
      stampWater(m.x + nx * 110, m.y + ny * 110, 160);
      stampWater(m.x - nx * 110, m.y - ny * 110, 160);
      stampWater(m.x + nx * 200, m.y + ny * 200, 130);
      stampWater(m.x - nx * 200, m.y - ny * 200, 130);
      stampWater(m.x + nx * 280, m.y + ny * 280, 90);
      stampWater(m.x - nx * 280, m.y - ny * 280, 90);
    }
    for (let s = 0; s <= AXIS_LEN; s += 10) {
      const x = ISLAND.x + AXIS_UX * s, y = ISLAND.y + AXIS_UY * s;
      if (s < 90 || AXIS_LEN - s < 90) continue;
      stampWater(x, y, 90);
    }
    /* ocean off the island beach (east / south-east) */
    for (let i = 0; i < 80; i++) {
      stampWater(1680 + (i % 10) * 40, 1480 + ((i / 10) | 0) * 50, 90);
    }
    for (let i = 0; i < 40; i++) stampWater(1580 + i * 12, 1750, 70);

    /* shoulders only on the outside of each carriageway so the median stays empty */
    function nearestMedian(x, y) {
      let best = null, bd = 1e15;
      for (let i = 0; i < median.length; i++) {
        const m = median[i];
        const d = (m.x - x) * (m.x - x) + (m.y - y) * (m.y - y);
        if (d < bd) { bd = d; best = m; }
      }
      return best;
    }
    for (const p of path) {
      const nx = -p.dy, ny = p.dx;
      let sideToMid;
      const med = nearestMedian(p.x, p.y);
      const md = med ? Math.hypot(p.x - med.x, p.y - med.y) : 1e9;
      if (med && md < 80) {
        sideToMid = ((med.x - p.x) * nx + (med.y - p.y) * ny) >= 0 ? 1 : -1;
      } else {
        const c = Math.hypot(p.x - ISLAND.x, p.y - ISLAND.y) < Math.hypot(p.x - MAINLAND.x, p.y - MAINLAND.y) ? ISLAND : MAINLAND;
        sideToMid = ((c.x - p.x) * nx + (c.y - p.y) * ny) >= 0 ? 1 : -1;
      }
      const ox = p.x + nx * (-sideToMid) * (ROAD_W / 2 + 10);
      const oy = p.y + ny * (-sideToMid) * (ROAD_W / 2 + 10);
      stamp(ox, oy, 214, 198, 142, TYPE.SHOULDER, 14);
    }
    for (const p of path) {
      const shade = ((p.s / 8) & 1) ? 0 : 8;
      stamp(p.x, p.y, 48 + shade, 50 + shade, 58 + shade, TYPE.ROAD, ROAD_W / 2);
    }

    /* start / finish checkers */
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

    /* crest boosts — highest point on each carriageway (the deck is offset from the RAB axis) */
    function highestOnHalf(fromFrac, toFrac) {
      let best = path[0], bh = -1;
      const a = fromFrac * total, b = toFrac * total;
      for (const p of path) {
        if (p.s < a || p.s > b) continue;
        const h = heightAt(p.x, p.y);
        if (h > bh) { bh = h; best = p; }
      }
      return best;
    }
    const crestOut = highestOnHalf(0.0, 0.35);
    const crestRet = highestOnHalf(0.45, 0.85);
    const boosts = [];
    function paintBoost(p) {
      const nx = -p.dy, ny = p.dx;
      for (let row = 0; row < 3; row++) {
        for (let k = -20; k <= 20; k++) {
          const along = row * 12 + (20 - Math.abs(k)) * 0.35;
          stamp(p.x + p.dx * along + nx * k, p.y + p.dy * along + ny * k,
            row % 2 ? 0 : 255, row % 2 ? 240 : 212, row % 2 ? 255 : 0, TYPE.BOOST, 2);
        }
      }
      boosts.push({ x: p.x, y: p.y, s: p.s });
    }
    paintBoost(crestOut);
    paintBoost(crestRet);

    /* Shortcut: Soundside Toast Park boardwalk — stay on the outbound side of
       the island pocket, then jump a marsh channel onto the return climb.
       (A straight cut through the original park coords would pave over the return.) */
    const entry = atPath(path, 0.2085 * total);
    const land = atPath(path, 0.5072 * total);
    const park = { x: 1100, y: 1590 };
    const midA = { x: 1020, y: 1515 };
    const rampPt = { x: 1100, y: 1590 };
    const landPt = { x: land.x, y: land.y, s: land.s };
    const SH = ROAD_W * 0.42;
    stampSeg(entry.x, entry.y, midA.x, midA.y, SH, 40, 40, 46, TYPE.ROAD);
    stampSeg(midA.x, midA.y, rampPt.x, rampPt.y, SH, 40, 40, 46, TYPE.ROAD);
    /* Do not pave the jump gap — landing is the official return road. */
    /* Marsh pond off the boardwalk, official line, and jump corridor. */
    const lake = { x: park.x - 10, y: park.y + 80, rx: 26, ry: 20 };
    (function placeLake() {
      const isPaved = function (t) { return t === TYPE.ROAD || t === TYPE.BOOST || t === TYPE.CHECK; };
      const tryAt = function (x, y) {
        if (isPaved(getT(x, y))) return false;
        if (Math.hypot(x - ISLAND.x, y - ISLAND.y) < RAB_R + ROAD_W * 0.7) return false;
        lake.x = x; lake.y = y;
        return true;
      };
      if (!tryAt(lake.x, lake.y)) {
        let found = false;
        for (let a = 0; a < 24 && !found; a++) {
          const ang = a * Math.PI / 12;
          found = tryAt(park.x + Math.cos(ang) * 90, park.y + Math.sin(ang) * 90);
        }
        for (let dy = -120; dy <= 120 && !found; dy += 10) {
          for (let dx = -120; dx <= 120 && !found; dx += 10) {
            found = tryAt(park.x + dx, park.y + dy);
          }
        }
      }
    })();
    for (let yy = -36; yy <= 36; yy++) {
      for (let xx = -44; xx <= 44; xx++) {
        const dx = xx / lake.rx, dy = yy / lake.ry;
        if (dx * dx + dy * dy > 1) continue;
        const cur = getT(lake.x + xx, lake.y + yy);
        if (cur === TYPE.ROAD || cur === TYPE.BOOST || cur === TYPE.CHECK) continue;
        setP(lake.x + xx, lake.y + yy, 36, 110, 168, TYPE.WATER);
      }
    }

    mctx.putImageData(img, 0, 0);

    const items = [0.08, 0.22, 0.38, 0.55, 0.70, 0.90].map((pct, i) => {
      const p = atPath(path, pct * total);
      const lane = (i % 2 ? 16 : -16);
      return { x: p.x - p.dy * lane, y: p.y + p.dx * lane, ready: true, t: 0 };
    });
    const checks = [];
    for (let i = 0; i < 12; i++) {
      const p = atPath(path, (i / 12) * total);
      checks.push({ x: p.x, y: p.y, s: (i / 12) * total, i });
    }

    const jumps = [
      { byPos: true, x: crestOut.x, y: crestOut.y, rad: 26, launch: 18, boost: true },
      { byPos: true, x: crestRet.x, y: crestRet.y, rad: 26, launch: 18, boost: true },
      {
        byPos: true, x: rampPt.x, y: rampPt.y,
        ang: Math.atan2(landPt.x - rampPt.x, landPt.y - rampPt.y),
        rad: 24, launch: 48, boost: true, shortcut: true,
        aimX: landPt.x, aimY: landPt.y,
      },
    ];

    const scWaypoints = [
      { x: entry.x, y: entry.y },
      { x: midA.x, y: midA.y },
      { x: rampPt.x, y: rampPt.y },
      { x: landPt.x, y: landPt.y },
    ];

    const props = [];
    props.push({ kind: "sign", variant: "shortcut", x: entry.x - entry.dy * 50, y: entry.y + entry.dx * 50, scale: 2.2, ang: Math.atan2(midA.y - entry.y, midA.x - entry.x) });
    /* Visual launch is a wooden boardwalk in populateSurfCity, not a dirt ramp. */

    function isWater(x, y) {
      if (getT(x, y) === TYPE.WATER) return true;
      const dx = (x - lake.x) / (lake.rx + 4), dy = (y - lake.y) / (lake.ry + 4);
      return dx * dx + dy * dy < 1 && getT(x, y) !== TYPE.ROAD;
    }
    function skipShortcutChecks(k) {
      const n = checks.length;
      if (!n) return;
      let i = 0;
      for (; i < n; i++) if (checks[i].s >= land.s - 30) break;
      if (i >= n) i = 0;
      const destMod = i % n;
      const dest = destMod === 0 ? (k.laps + 1) * n : k.laps * n + destMod;
      if (dest > k.nextCheck) k.nextCheck = dest;
    }
    function nearestS(x, y, prevS) {
      /* Prefer continuity so the opposite carriageway (only ~112 u away) cannot steal s. */
      let best = 0, bd = 1e15;
      const step = 6;
      if (prevS != null && isFinite(prevS)) {
        const window = 260;
        for (let i = 0; i < path.length; i += step) {
          const p = path[i];
          let ds = p.s - prevS;
          const tot = total;
          if (ds > tot * 0.5) ds -= tot;
          if (ds < -tot * 0.5) ds += tot;
          if (Math.abs(ds) > window) continue;
          const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
          if (d < bd) { bd = d; best = i; }
        }
        if (bd < 1e14) {
          const lo = Math.max(0, best - step), hi = Math.min(path.length - 1, best + step);
          for (let i = lo; i <= hi; i++) {
            const p = path[i];
            const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
            if (d < bd) { bd = d; best = i; }
          }
          return path[best].s;
        }
      }
      for (let i = 0; i < path.length; i += step) {
        const p = path[i];
        const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d < bd) { bd = d; best = i; }
      }
      const lo = Math.max(0, best - step), hi = Math.min(path.length - 1, best + step);
      for (let i = lo; i <= hi; i++) {
        const p = path[i];
        const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d < bd) { bd = d; best = i; }
      }
      return path[best].s;
    }

    G.track = {
      id: "surfcity", theme: "coast",
      displayName: "Toaster Tide Run", shortName: "Tide Run",
      size: SIZE, map, typ, path, total, boosts, props, items, checks, jumps,
      lakes: [lake],
      shortcut: {
        entry: { x: entry.x, y: entry.y },
        waypoints: scWaypoints,
        landing: { x: landPt.x, y: landPt.y, s: land.s },
        ramp: rampPt,
        lake, s0: entry.s, s1: land.s,
      },
      roadW: ROAD_W, dealership: null,
      noCenterDashes: true,
      crestH: CREST_H,
      laps: 4,
      islandRab: ISLAND, mainlandRab: MAINLAND, rabR: RAB_R,
      crestOut: { x: crestOut.x, y: crestOut.y, s: crestOut.s },
      crestRet: { x: crestRet.x, y: crestRet.y, s: crestRet.s },
      park: { x: park.x, y: park.y },
      median,
      openShortcut() {}, restoreShortcut() {}, stampRoad() {},
      isWater, skipShortcutChecks, axisT, onCorridor,
      typeAt(x, y) { return getT(x, y); },
      heightAt(x, y) {
        const h = heightAt(x, y);
        if (h <= 0) return 0;
        const maxd = ROAD_W * 0.5 + 30, maxd2 = maxd * maxd;
        for (let i = 0; i < path.length; i += 2) {
          const q = path[i];
          const dx = q.x - x, dy = q.y - y;
          if (dx * dx + dy * dy < maxd2) return h;
        }
        return 0;
      },
      onRoad(x, y) {
        const t = getT(x, y);
        return t === TYPE.ROAD || t === TYPE.BOOST || t === TYPE.CHECK;
      },
      isBoost(x, y) { return getT(x, y) === TYPE.BOOST; },
      nearestS(x, y, prevS) { return nearestS(x, y, prevS); },
      pointAt(s) { return atPath(path, ((s % total) + total) % total); },
      TYPE,
    };
    return G.track;
  }

  /* Register without clobbering a catalog the cel branch might also extend. */
  const cat = G.TRACK_CATALOG || (G.TRACK_CATALOG = []);
  if (!cat.some((t) => t.id === "surfcity")) {
    const gy = cat.findIndex((t) => t.id === "graveyard");
    const entry = { id: "surfcity", name: "Toaster Tide Run", short: "Tide Run", laps: 4 };
    if (gy >= 0) cat.splice(gy, 0, entry);
    else cat.push(entry);
  }
  const _build = G.buildTrack;
  G.buildTrack = function (id) {
    id = id || G.trackId || "suburb";
    if (id === "surfcity") {
      G.trackId = "surfcity";
      return buildSurfCityTrack();
    }
    return _build ? _build(id) : null;
  };
  G.buildSurfCityTrack = buildSurfCityTrack;
  G.SURFCITY = { SIZE, ROAD_W, CREST_H, RAB_R, ISLAND, MAINLAND, AXIS_LEN, AXIS_UX, AXIS_UY, heightAt, axisT };
})(window.TK = window.TK || {});
