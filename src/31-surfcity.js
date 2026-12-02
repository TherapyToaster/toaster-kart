/* Toaster Tide Run — Surf City there-and-back track data + typemap.
   Self-contained: only registers into TRACK_CATALOG / buildTrack. */
(function (G) {
  const SIZE = 3072;
  const TYPE = { OFF: 0, ROAD: 1, BOOST: 2, SHOULDER: 3, CHECK: 4, WATER: 5 };
  const ROAD_W = 88;
  const CREST_H = 180;
  const RAB_R = 280;
  const LAPS = 2;
  const ISLAND = { x: 2238.33, y: 2677.20 };
  const MAINLAND = { x: 833.67, y: 394.80 };

  /* Closed Catmull-Rom control points, y-down, start on the island-bound deck.
     World is 3072 so the high-rise and both roundabouts can grow together. */
  const RAW = [
    [958.3, 869.5], [1025.3, 1060.6], [1092.3, 1251.7], [1159.3, 1442.9], [1243.2, 1658.0],
    [1296.9, 1767.1], [1421.6, 1981.7], [1567.7, 2184.6], [1644.8, 2274.4], [1804.4, 2431.0],
    [1960.9, 2627.4], [1939.9, 2691.3], [2106.0, 2923.9], [2239.8, 2957.2], [2373.4, 2922.5],
    [2474.2, 2828.1], [2493.2, 2561.3], [2406.8, 2453.5], [2279.6, 2400.1], [2142.1, 2414.1],
    [2001.0, 2476.8], [1821.1, 2270.3], [1689.6, 2145.5], [1554.9, 1978.6], [1435.7, 1787.1],
    [1342.9, 1593.7], [1277.2, 1409.3], [1210.3, 1218.3], [1143.2, 1027.0], [1109.8, 931.4],
    [1066.6, 782.4], [1086.7, 514.9], [1113.2, 379.0], [971.9, 151.2], [838.2, 114.8],
    [703.7, 146.7], [600.8, 239.4], [576.8, 506.5], [661.7, 615.7], [788.4, 671.1],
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

    /* Put s=0 at the foot of the outbound climb so the race (and title hero)
       starts looking up the span, not already halfway to the crest. */
    (function rotateToRampFoot() {
      let startI = 0, best = 1e15;
      const want = RAMP_START + 40;
      for (let i = 0; i < path.length; i++) {
        const p = path[i];
        const dM = Math.hypot(p.x - MAINLAND.x, p.y - MAINLAND.y);
        const towardIsl = p.dx * AXIS_UX + p.dy * AXIS_UY; /* AXIS runs island→mainland */
        if (towardIsl >= 0) continue;
        const err = Math.abs(dM - want);
        if (err < best) { best = err; startI = i; }
      }
      if (!startI) return;
      const rotated = path.slice(startI).concat(path.slice(0, startI));
      let s = 0;
      for (const p of rotated) { p.s = s; s += p.len; }
      path.length = 0;
      Array.prototype.push.apply(path, rotated);
      total = s;
      path.forEach((p) => { p.total = total; });
    })();

    /* Path sections: first/last samples inside each RAB (hysteresis-free),
       so a brief Catmull bulge at the lip cannot close the loop early. */
    let islEnterS = 0.24 * total, islExitS = 0.50 * total, mainEnterS = 0.73 * total;
    (function markSections() {
      const lim = RAB_R + 24;
      let firstIsl = -1, lastIsl = -1, firstMain = -1;
      for (const p of path) {
        if (Math.hypot(p.x - ISLAND.x, p.y - ISLAND.y) < lim) {
          if (firstIsl < 0) firstIsl = p.s;
          lastIsl = p.s;
        }
      }
      if (firstIsl >= 0) { islEnterS = firstIsl; islExitS = lastIsl; }
      /* Mainland wraps near s=0 after the start is rotated to the ramp foot,
         so pick the first mainland hit after the island exit. */
      for (const p of path) {
        if (p.s <= lastIsl + 80) continue;
        if (Math.hypot(p.x - MAINLAND.x, p.y - MAINLAND.y) < lim) {
          firstMain = p.s;
          break;
        }
      }
      if (firstMain >= 0) mainEnterS = firstMain;
    })();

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
        if (p.s < islEnterS) outPts.push(p);
        else if (p.s > islExitS && p.s < mainEnterS) retPts.push(p);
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
      const keep = RAB_R + ROAD_W + 28;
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
    /* ocean off the island beach (east / south-east), kept off the circulating road */
    const oceanOriginX = ISLAND.x + 420, oceanOriginY = ISLAND.y + 180;
    for (let i = 0; i < 80; i++) {
      stampWater(oceanOriginX + (i % 10) * 40, oceanOriginY + ((i / 10) | 0) * 50, 90);
    }
    for (let i = 0; i < 40; i++) stampWater(oceanOriginX - 80 + i * 12, oceanOriginY + 220, 70);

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
    /* Fast hairpin runoff — a wide apron so a 260+ entry can run a little
       wide without sinking into grass and stalling the circulating lane. */
    function stampRabApron(cx, cy) {
      for (let a = 0; a < Math.PI * 2; a += 0.03) {
        const r = RAB_R + ROAD_W * 0.5 + 16;
        stamp(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 48, 50, 58, TYPE.ROAD, 24);
      }
    }
    stampRabApron(ISLAND.x, ISLAND.y);
    stampRabApron(MAINLAND.x, MAINLAND.y);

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
    function highestOnRange(a, b) {
      let best = path[0], bh = -1;
      for (const p of path) {
        if (p.s < a || p.s > b) continue;
        const h = heightAt(p.x, p.y);
        if (h > bh) { bh = h; best = p; }
      }
      return best;
    }
    const crestOut = highestOnRange(0.0, islEnterS);
    const crestRet = highestOnRange(islExitS, mainEnterS);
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
    /* Leave the outbound just as the descent meets grade, hook south into the
       park, then jump a marsh gap onto the start of the return climb. */
    const entry = atPath(path, Math.max(0, islEnterS - 90));
    const land = atPath(path, islExitS + 40);
    function awayFromRab(x, y, minD) {
      const dx = x - ISLAND.x, dy = y - ISLAND.y, d = Math.hypot(dx, dy) || 1;
      if (d >= minD) return { x, y };
      const s = minD / d;
      return { x: ISLAND.x + dx * s, y: ISLAND.y + dy * s };
    }
    function pathClear(x, y, minD) {
      for (let s = 0; s < total; s += 10) {
        const q = atPath(path, s);
        if (Math.hypot(q.x - x, q.y - y) < minD) return false;
      }
      return true;
    }
    const minPocket = RAB_R + ROAD_W * 0.75 + 20;
    /* Push due-south (and slightly outward) from the entry so the boardwalk
       sits in the island pocket. Do not lerp toward land — entry and land are
       only ~120 units apart, and that lerp sat mid on the official path. */
    const ex = entry.x - ISLAND.x, ey = entry.y - ISLAND.y, el = Math.hypot(ex, ey) || 1;
    let px = 0, py = 1;
    if (ex / el * px + ey / el * py < 0) { /* prefer outward from the RAB */ }
    let midA = { x: entry.x, y: entry.y }, rampPt = { x: entry.x, y: entry.y };
    for (let dist = 130; dist <= 280; dist += 8) {
      const candMid = awayFromRab(entry.x + px * (dist * 0.45) + (ex / el) * 18, entry.y + py * (dist * 0.45) + (ey / el) * 18, minPocket);
      const candRamp = awayFromRab(entry.x + px * dist + (ex / el) * 30, entry.y + py * dist + (ey / el) * 30, minPocket);
      const midGap = Math.hypot(candRamp.x - candMid.x, candRamp.y - candMid.y);
      if (midGap < 70) continue;
      if (pathClear(candMid.x, candMid.y, 52) && pathClear(candRamp.x, candRamp.y, 70)) {
        midA = candMid; rampPt = candRamp; break;
      }
    }
    /* Launch 48 covers ~180-200 units at race speed; leave the landing unpaved. */
    (function tuneGap() {
      const want = 185;
      const gdx = land.x - rampPt.x, gdy = land.y - rampPt.y, glen = Math.hypot(gdx, gdy) || 1;
      let cand = awayFromRab(land.x - gdx / glen * want, land.y - gdy / glen * want, minPocket);
      const midGap = Math.hypot(cand.x - midA.x, cand.y - midA.y);
      if (midGap >= 70 && pathClear(cand.x, cand.y, 48)) rampPt = cand;
    })();
    const park = { x: midA.x, y: midA.y };
    const landPt = { x: land.x, y: land.y, s: land.s };
    /* Narrow wood-colored typ so the approach does not smear asphalt or grass. */
    const SH = 8;
    stampSeg(entry.x, entry.y, midA.x, midA.y, SH, 126, 96, 62, TYPE.ROAD);
    stampSeg(midA.x, midA.y, rampPt.x, rampPt.y, SH, 126, 96, 62, TYPE.ROAD);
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
        rad: 28, launch: 48, boost: true, shortcut: true,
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
      laps: LAPS,
      islandRab: ISLAND, mainlandRab: MAINLAND, rabR: RAB_R,
      islEnterS, islExitS, mainEnterS, bridgeSpan: AXIS_LEN - 2 * RAMP_START,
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
    const entry = { id: "surfcity", name: "Toaster Tide Run", short: "Tide Run", laps: LAPS };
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
  G.SURFCITY = { SIZE, ROAD_W, CREST_H, RAB_R, LAPS, ISLAND, MAINLAND, AXIS_LEN, AXIS_UX, AXIS_UY, RAMP_START, heightAt, axisT };
})(window.TK = window.TK || {});
