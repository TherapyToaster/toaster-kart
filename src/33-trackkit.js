/* TKS track kit: a shared builder for the hand-designed theme tracks
   (Toaster Town, Toasty's Prize Floor). Builds the 2048 collision/minimap
   map, racing line, checks, boosts, jumps, item boxes, marked shortcuts
   (with skippable checks), hazards, and registers into TRACK_CATALOG. */
(function (G) {
  const SIZE = 2048;
  const TYPE = { OFF: 0, ROAD: 1, BOOST: 2, SHOULDER: 3, CHECK: 4, WATER: 5 };
  G.KIT_THEMES = G.KIT_THEMES || {};

  function catmull(pts, steps) {
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      for (let s = 0; s < steps; s++) {
        const t = s / steps, t2 = t * t, t3 = t2 * t;
        out.push([
          0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        ]);
      }
    }
    return out;
  }
  function makePath(line, closed) {
    const path = [];
    let total = 0;
    const n = line.length;
    for (let i = 0; i < n; i++) {
      const a = line[i], b = closed ? line[(i + 1) % n] : line[Math.min(i + 1, n - 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      let len = Math.hypot(dx, dy);
      if (!closed && i === n - 1) {
        const pa = line[i - 1];
        dx = a[0] - pa[0]; dy = a[1] - pa[1]; len = 0;
      }
      const L = Math.hypot(dx, dy) || 1;
      path.push({ x: a[0], y: a[1], dx: dx / L, dy: dy / L, s: total, len });
      total += len;
    }
    path.forEach((p) => { p.total = total; });
    return { path, total };
  }
  function at(path, s) {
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
  function nearestS(path, x, y) {
    let best = 0, bd = 1e15;
    const step = 6;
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
  G.kitCatmull = catmull;
  G.kitMakePath = makePath;
  G.kitAt = at;

  /* cfg: { id, theme, name, short, laps, seed, raw, roadW, ground(rnd,x,y)->[r,g,b],
            shoulder:[r,g,b], road:[r,g,b], edge:[r,g,b], dash:[r,g,b]|null,
            boostAt:[], jumpAt:[], itemAt:[], shortcuts:[{pts, w, name, boostAt}],
            tod, extra(T) } */
  G.buildKitTrack = function (cfg) {
    const { path, total } = makePath(catmull(cfg.raw, 12), true);
    const map = document.createElement("canvas");
    map.width = SIZE; map.height = SIZE;
    const mctx = map.getContext("2d");
    const img = mctx.createImageData(SIZE, SIZE);
    const data = img.data;
    const typ = new Uint8Array(SIZE * SIZE);
    const rnd = G.seeded(cfg.seed || 777);
    function setP(x, y, r, g, b, t) {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
      const i = y * SIZE + x;
      if (t != null) typ[i] = t;
      const p = i * 4;
      data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = 255;
    }
    function getT(x, y) {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return TYPE.OFF;
      return typ[y * SIZE + x];
    }
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const c = cfg.ground(rnd, x, y);
        const p = (y * SIZE + x) * 4;
        data[p] = c[0]; data[p + 1] = c[1]; data[p + 2] = c[2]; data[p + 3] = 255;
      }
    }
    function stamp(x, y, rad, col, t, onlyOff) {
      rad |= 0;
      for (let oy = -rad; oy <= rad; oy++) {
        for (let ox = -rad; ox <= rad; ox++) {
          if (ox * ox + oy * oy > rad * rad) continue;
          if (onlyOff) {
            const cur = getT(x + ox, y + oy);
            if (cur === TYPE.ROAD || cur === TYPE.BOOST || cur === TYPE.CHECK) continue;
          }
          setP(x + ox, y + oy, col[0], col[1], col[2], t);
        }
      }
    }
    const ROAD_W = cfg.roadW || 90;
    const SH = (cfg.shoulderW || ROAD_W + 26) / 2;
    for (const p of path) stamp(p.x, p.y, SH, cfg.shoulder, TYPE.SHOULDER);
    for (const p of path) stamp(p.x, p.y, ROAD_W / 2, cfg.road, TYPE.ROAD);

    /* shortcuts: stamped as narrower road; each knows the stretch of the
       main loop it bypasses so the lap logic can skip those checks */
    const shortcuts = (cfg.shortcuts || []).map(function (sc) {
      /* open spline: mirror the end points so the ends do not wrap round */
      const P = sc.pts, n = P.length;
      const ext = [[2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]]].concat(P, [[2 * P[n - 1][0] - P[n - 2][0], 2 * P[n - 1][1] - P[n - 2][1]]]);
      const line = catmull(ext, 8).slice(8, 8 + (n - 1) * 8 + 1);
      const { path: sp, total: sl } = makePath(line, false);
      const w = sc.w || 52;
      for (const p of sp) stamp(p.x, p.y, w / 2 + 8, cfg.shoulder, TYPE.SHOULDER, true);
      for (const p of sp) stamp(p.x, p.y, w / 2, sc.col || cfg.road, TYPE.ROAD);
      const a = sp[0], b = sp[sp.length - 1];
      return {
        name: sc.name || "SHORTCUT", path: sp, total: sl, w,
        entry: { x: a.x, y: a.y, s: nearestS(path, a.x, a.y) },
        exit: { x: b.x, y: b.y, s: nearestS(path, b.x, b.y) },
        boostAt: sc.boostAt || [], jump: sc.jump || null, gate: sc.gate || null,
      };
    });

    /* edge lines + centre dashes */
    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      const nx = -p.dy, ny = p.dx, e = ROAD_W / 2 - 5;
      const ec = cfg.edge || [230, 230, 236];
      setP(p.x + nx * e, p.y + ny * e, ec[0], ec[1], ec[2]);
      setP(p.x - nx * e, p.y - ny * e, ec[0], ec[1], ec[2]);
      if (cfg.dash && ((p.s / 18) | 0) % 2 === 0) stamp(p.x, p.y, 2, cfg.dash, TYPE.ROAD);
    }
    const start = path[0];
    for (let s = -ROAD_W / 2; s < ROAD_W / 2; s++) {
      for (let tt = -8; tt < 8; tt++) {
        const on = ((((s / 8) | 0) + ((tt / 8) | 0)) & 1) === 0;
        const x = start.x + start.dx * tt - start.dy * s;
        const y = start.y + start.dy * tt + start.dx * s;
        if (on) setP(x, y, 255, 212, 0, TYPE.CHECK); else setP(x, y, 16, 16, 18, TYPE.CHECK);
      }
    }
    const boosts = [];
    function paintBoost(p, s) {
      const nx = -p.dy, ny = p.dx;
      for (let row = 0; row < 3; row++) {
        for (let k = -18; k <= 18; k++) {
          const along = row * 12 + (18 - Math.abs(k)) * 0.35;
          stamp(p.x + p.dx * along + nx * k, p.y + p.dy * along + ny * k, 2,
            row % 2 ? [0, 240, 255] : [255, 212, 0], TYPE.BOOST);
        }
      }
      boosts.push({ x: p.x, y: p.y, s, dx: p.dx, dy: p.dy });
    }
    (cfg.boostAt || []).forEach(function (pct) { const s = pct * total; paintBoost(at(path, s), s); });
    shortcuts.forEach(function (sc) {
      sc.boostAt.forEach(function (f) {
        const p = at(sc.path, f * sc.total);
        paintBoost(p, null);
        boosts[boosts.length - 1].offLine = true;
      });
    });
    mctx.putImageData(img, 0, 0);
    /* shortcut chevrons on the minimap */
    mctx.strokeStyle = "rgba(255,212,0,0.95)";
    mctx.lineWidth = 5;
    mctx.setLineDash([16, 12]);
    shortcuts.forEach(function (sc) {
      mctx.beginPath();
      sc.path.forEach(function (p, i) { if (i) mctx.lineTo(p.x, p.y); else mctx.moveTo(p.x, p.y); });
      mctx.stroke();
    });
    mctx.setLineDash([]);
    data.set(mctx.getImageData(0, 0, SIZE, SIZE).data);

    const checks = [];
    const NC = cfg.checks || 14;
    for (let i = 0; i < NC; i++) {
      const p = at(path, (i / NC) * total);
      checks.push({ x: p.x, y: p.y, s: (i / NC) * total, i });
    }
    /* checks inside a shortcut's bypassed stretch may be skipped once the
       kart reaches the first check after the shortcut exit */
    const skippable = new Array(NC).fill(false);
    shortcuts.forEach(function (sc) {
      let s0 = sc.entry.s, s1 = sc.exit.s;
      if (s1 < s0) s1 += total;
      checks.forEach(function (c, i) {
        if (i === 0) return;
        let cs = c.s;
        if (cs < s0) cs += total;
        if (cs > s0 + 20 && cs < s1 - 20) skippable[i] = true;
      });
      sc.skipped = skippable.map(function (v, i) { return v ? i : -1; }).filter(function (i) { return i >= 0; });
    });

    const jumps = [];
    const props = [];
    (cfg.jumpAt || []).forEach(function (pct, i) {
      const p = at(path, pct * total);
      jumps.push({ s: p.s, x: p.x, y: p.y, len: 30, launch: 36 + (i % 2) * 4, boost: true });
      props.push({ kind: "ramp", x: p.x, y: p.y, scale: 1, ang: Math.atan2(p.dx, p.dy) });
    });
    shortcuts.forEach(function (sc) {
      if (!sc.jump) return;
      const p = at(sc.path, sc.jump * sc.total);
      jumps.push({ byPos: true, x: p.x, y: p.y, rad: 22, launch: 34, boost: true, ang: Math.atan2(p.dx, p.dy) });
      props.push({ kind: "ramp", x: p.x, y: p.y, scale: 0.9, ang: Math.atan2(p.dx, p.dy) });
    });
    const items = (cfg.itemAt || [0.15, 0.4, 0.62, 0.86]).map(function (pct) {
      const p = at(path, pct * total);
      const lane = (pct * 10) % 1 > 0.5 ? 18 : -18;
      return { x: p.x - p.dy * lane, y: p.y + p.dx * lane, ready: true, t: 0 };
    });

    const main = shortcuts[0];
    const T = {
      id: cfg.id, theme: cfg.theme, kit: true, tod: cfg.tod || "day",
      displayName: cfg.name, shortName: cfg.short, laps: cfg.laps || 3,
      size: SIZE, map, typ, path, total, boosts, props, items, checks, jumps,
      roadW: ROAD_W, dealership: null, noGraffiti: true, noCenterDashes: !cfg.dash,
      shortcuts, skippable, hazards: [], landmarks: [],
      shortcut: main ? {
        entry: { x: main.entry.x, y: main.entry.y },
        waypoints: main.path.filter(function (p, i) { return i % 6 === 0 || i === main.path.length - 1; })
          .map(function (p) { return { x: p.x, y: p.y }; }),
        kit: true,
      } : null,
      stampRoad() {}, openShortcut() {}, restoreShortcut() {},
      typeAt(x, y) { return getT(x, y); },
      onRoad(x, y) { const t = getT(x, y); return t === TYPE.ROAD || t === TYPE.BOOST || t === TYPE.CHECK; },
      isBoost(x, y) { return getT(x, y) === TYPE.BOOST; },
      nearestS(x, y) { return nearestS(path, x, y); },
      pointAt(s) { return at(path, ((s % total) + total) % total); },
      sidePoint(pct, side, dist) {
        const p = at(path, pct * total);
        return { x: p.x - p.dy * side * dist, y: p.y + p.dx * side * dist, ang: Math.atan2(p.dy, p.dx), dx: p.dx, dy: p.dy };
      },
      /* distance from (x,y) to the nearest drivable centre line (main or shortcut) */
      distToRoad(x, y) {
        let bd = 1e9;
        for (let i = 0; i < path.length; i += 3) {
          const p = path[i];
          const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
          if (d < bd) bd = d;
        }
        let r = Math.sqrt(bd) - ROAD_W / 2;
        shortcuts.forEach(function (sc) {
          for (let i = 0; i < sc.path.length; i += 2) {
            const p = sc.path[i];
            const d = Math.hypot(p.x - x, p.y - y) - sc.w / 2;
            if (d < r) r = d;
          }
        });
        return r;
      },
      TYPE,
    };
    T.tickHazards = function (field, dt) {
      if (!T.hazards.length) return;
      const tm = (G.race && G.race.timer) || 0;
      T.hazards.forEach(function (h) {
        if (h.update) h.update(tm, dt);
        field.karts.forEach(function (k) {
          if ((k.alt || 0) > 4) return;
          const d = Math.hypot(k.x - h.x, k.y - h.y);
          if (d > (h.r || 12)) return;
          if (h.kind === "spin") {
            if (k.spinT > 0 || (k.spinImmuneT || 0) > 0 || k.shieldT > 0) return;
            k.spinT = h.spin || 0.7;
            if (k.isPlayer && G.audio && G.audio.hit) G.audio.hit();
            if (k.isPlayer && G.pulseGlitch) G.pulseGlitch(0.45, 0.2);
            if (G.burstAt) G.burstAt(field, k.x, k.y, h.burst || "butter", 10);
          } else if (h.kind === "bump") {
            const nx = (k.x - h.x) / (d || 1), ny = (k.y - h.y) / (d || 1);
            k.x = h.x + nx * (h.r + 0.5);
            k.y = h.y + ny * (h.r + 0.5);
            const push = h.push || 160;
            k.vx = nx * push; k.vy = ny * push;
            k.speed = Math.max(60, k.speed * 0.7);
            h.hitT = 0.35;
            if (k.isPlayer && G.shakeT != null) G.shakeT = Math.max(G.shakeT || 0, 0.16);
            if (G.burstAt) G.burstAt(field, k.x, k.y, h.burst || "spark", 8);
            if (k.isPlayer && G.audio && G.audio.hit) G.audio.hit();
          } else if (h.kind === "slow") {
            k.speed = Math.min(k.speed, h.cap || 120);
          }
        });
      });
    };
    if (cfg.extra) cfg.extra(T);
    G.track = T;
    return T;
  };

  /* Register a kit track: catalog entry + buildTrack dispatch + world/tick hooks. */
  G.registerKitTrack = function (entry, build, populate) {
    const cat = G.TRACK_CATALOG || (G.TRACK_CATALOG = []);
    if (!cat.some(function (t) { return t.id === entry.id; })) cat.push(entry);
    G.KIT_THEMES[entry.theme] = { populate: populate, entry: entry };
    const prev = G.buildTrack;
    G.buildTrack = function (id) {
      id = id || G.trackId || "suburb";
      if (id === entry.id) { G.trackId = id; return build(); }
      return prev ? prev(id) : null;
    };
  };
})(window.TK = window.TK || {});
