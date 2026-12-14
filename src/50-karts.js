/* Kart physics, rubber-band AI, items, collisions */
(function (G) {
  const ITEM_NAMES = ["rocket", "butter", "lightbar"];
  const ITEM_LABEL = { rocket: "TOAST ROCKET", butter: "BUTTER BLASTER", lightbar: "850HP LIGHTBAR" };

  G.ITEM_NAMES = ITEM_NAMES;
  G.ITEM_LABEL = ITEM_LABEL;

  function makeKart(opt) {
    return {
      id: opt.id,
      name: opt.name,
      sprite: opt.sprite,
      x: 0, y: 0, ang: 0,
      vx: 0, vy: 0, speed: 0,
      steer: 0,
      drifting: false,
      driftDir: 0,
      driftTime: 0,
      driftTier: 0,
      boostT: 0,
      boostKind: "",
      spinT: 0,
      spinImmuneT: 0,
      spinCount: 0,
      item: null,
      rouletteT: 0,
      nextCheck: 1,
      laps: 0,
      finished: false,
      finishTime: 0,
      place: 0,
      progress: 0,
      s: 0,
      alt: 0, vz: 0, jumpId: -1,
      chargeT: 0, /* Fat Coty rocket charge */
      rage: 0,    /* Triggered Coty */
      shieldT: 0, /* Yellow Blankey visual */
      isPlayer: !!opt.isPlayer,
      stats: opt.stats,
      color: opt.color,
    };
  }

  G.makeField = function () {
    const T = G.track;
    const start = T.pointAt(0);
    /* grid: two rows, facing start direction. Player in P3 so rivals are ahead in the first seconds. */
    const slots = [
      { id: "trig", name: "TRIGGERED COTY", sprite: "trig", stats: { accel: 200, max: 230, turn: 2.55, grip: 1, mass: 1 }, color: "#ffd400" },
      { id: "blankey", name: "YELLOW BLANKEY", sprite: "blankey", stats: { accel: 195, max: 225, turn: 2.8, grip: 1.1, mass: 0.95 }, color: "#ffd400" },
      { id: "fat", name: "FAT COTY", sprite: "fat", stats: { accel: 160, max: 215, turn: 2.15, grip: 0.9, mass: 1.35 }, color: "#ff5aa0" },
      { id: "crumbcruiser", name: "CRUMB CRUISER", sprite: "crumbcruiser", stats: { accel: 188, max: 226, turn: 2.4, grip: 1, mass: 1.1 }, color: "#c8d0d8" },
      { id: "jamhaulerR", name: "STRAWBERRY JAM", sprite: "jamhaulerR", stats: { accel: 168, max: 208, turn: 2.05, grip: 0.95, mass: 1.32 }, color: "#a31c1c" },
      { id: "jamhaulerB", name: "BLUEBERRY JAM", sprite: "jamhaulerB", stats: { accel: 170, max: 210, turn: 2.05, grip: 0.95, mass: 1.32 }, color: "#164a8c" },
      { id: "toasty", name: "MR. TOASTY", sprite: "toasty", stats: { accel: 210, max: 240, turn: 2.7, grip: 1, mass: 1 }, color: "#c8c8d0", isPlayer: true },
    ];
    /* Rivals start down the long east straight so a mid-race shot shows them ahead. */
    const layout = [
      { back: 170, side: -32 }, /* trig */
      { back: 170, side:  32 }, /* blankey */
      { back: 118, side: -18 }, /* fat */
      { back: 118, side:  18 }, /* crumbcruiser */
      { back:  70, side: -30 }, /* strawberry jam hauler */
      { back:  70, side:  30 }, /* blueberry jam hauler */
      { back: -20, side:   0 }, /* player */
    ];
    const karts = slots.map((s, i) => {
      const k = makeKart(s);
      const back = layout[i].back;
      const side = layout[i].side;
      k.x = start.x + start.dx * back - start.dy * side;
      k.y = start.y + start.dy * back + start.dx * side;
      k.ang = Math.atan2(start.dy, start.dx);
      k.s = T.nearestS(k.x, k.y);
      k.alt = T.heightAt ? T.heightAt(k.x, k.y) : 0;
      return k;
    });
    return { karts, player: karts.find((k) => k.isPlayer), projectiles: [], slicks: [], particles: [] };
  };

  G.resetRace = function (field) {
    if (G.thawCam) G.thawCam();
    const fresh = G.makeField();
    field.karts = fresh.karts;
    field.player = fresh.player;
    field.projectiles = [];
    field.slicks = [];
    field.particles = [];
    G.track.items.forEach((it) => { it.ready = true; it.t = 0; });
    if (G.track.restoreShortcut) G.track.restoreShortcut();
    if (G.track.dealership) { G.track.dealership.smashed = false; G.track.dealership.shortcutOn = false; }
    G.shortcutT = 0;
    G._autoDrive = null;
    if (G.dealershipGroup && G.dealershipGroup.userData.glasses) {
      G.dealershipGroup.userData.glasses.forEach((g) => { g.visible = true; });
    }
    if (G.rebuildKartMeshes) G.rebuildKartMeshes();
  };

  G.updateField = function (field, dt, racing) {
    const T = G.track;
    const player = field.player;
    if (racing) {
      field.karts.forEach((k) => {
        if (k.finished) { _coast(k, dt); return; }
        if (k.isPlayer) _controlPlayer(k, dt);
        else _controlAI(k, dt, player, T);
        _integrate(k, dt, T, field);
      });
      _collisions(field);
      _dealershipSmash(field);
      _itemsWorld(field, dt);
      _projectiles(field, dt);
      _slicks(field, dt);
      if (T.tickHazards) T.tickHazards(field, dt);
      _laps(field, T);
    } else {
      field.karts.forEach((k) => _coast(k, dt));
    }
    _particles(field, dt);
  };

  function _controlPlayer(k, dt) {
    /* Test hook: let the racing AI drive the player kart (lap tests). */
    if (G._playerAI) { _controlAI(k, dt, k, G.track); return; }
    if (G._autoDrive && G._autoDrive.pts && G._autoDrive.pts.length) {
      const w = G._autoDrive;
      const pts = w.pts;
      while (w.i < pts.length && G.dist(k.x, k.y, pts[w.i].x, pts[w.i].y) < (pts[w.i].r || 30)) w.i++;
      const t = pts[Math.min(w.i, pts.length - 1)];
      const want = Math.atan2(t.y - k.y, t.x - k.x);
      const err = G.angWrap(want - k.ang);
      _drive(k, dt, {
        accel: w.accel !== false, brake: !!w.brake,
        left: err < -0.04, right: err > 0.04, driftBtn: false,
      });
      return;
    }
    const accel = G.input.down("accel") || !!G._debugAccel;
    const brake = G.input.down("brake");
    const left = G.input.down("left");
    const right = G.input.down("right");
    const driftBtn = G.input.down("drift");
    _drive(k, dt, { accel, brake, left, right, driftBtn });
    if (G.input.pressed("item") && k.item && !(k.rouletteT > 0)) _useItem(k);
  }

  function _controlAI(k, dt, player, T) {
    /* look-ahead along racing line with rubber-band speed target */
    const look = 80 + k.speed * 0.25;
    let target = T.pointAt(k.s + look);
    /* One rival may take the dealership shortcut; the rest stay on the main road. */
    if (T.shortcut && T.shortcut.entry) {
      const sc = T.shortcut;
      const nearEnt = G.dist(k.x, k.y, sc.entry.x, sc.entry.y) < 80;
      if (!k._takeSC && !k._skipSC && nearEnt) {
        if (k.id === "crumbcruiser" || k._wantSC) k._takeSC = true;
        else k._skipSC = true;
      }
      if (k._takeSC && !k._scDone) {
        const pts = sc.waypoints || [];
        k._scI = k._scI || 0;
        while (k._scI < pts.length && G.dist(k.x, k.y, pts[k._scI].x, pts[k._scI].y) < 32) k._scI++;
        if (k._scI >= pts.length) k._scDone = true;
        else target = pts[k._scI];
      }
    }
    /* Skullz Graveyard: the start line sits on a tight corner. A rival that cuts the
       inside never gets behind the line, so its lap would not count. Aim at the
       path point just before the line until the kart is behind it. */
    if (T.gateGuide && T.checks && k.nextCheck >= T.checks.length && k.nextCheck % T.checks.length === 0 &&
        k.s > T.total - 260 && (k._alongStart == null || k._alongStart >= 0)) {
      const g0 = T.pointAt(0), gp = T.pointAt(T.total - T.gateGuide);
      if ((k.x - g0.x) * g0.dx + (k.y - g0.y) * g0.dy >= -2) target = gp;
    }
    const want = Math.atan2(target.y - k.y, target.x - k.x);
    const err = G.angWrap(want - k.ang);
    /* err < 0 means the target is clockwise, which is screen-left from the chase cam. */
    const left = err < -0.04, right = err > 0.04;
    /* rubber band based on progress difference */
    const pd = player.progress - k.progress;
    let push = 1;
    if (pd > 80) push = 1.18 + G.clamp((pd - 80) / 600, 0, 0.25);
    else if (pd < -120) push = 0.86;
    k._aiPush = push;
    /* drift on sharp upcoming turns if fast */
    const t2 = T.pointAt(k.s + 140);
    const aheadAng = Math.atan2(t2.y - target.y, t2.x - target.x);
    const bend = Math.abs(G.angWrap(aheadAng - Math.atan2(target.y - k.y, target.x - k.x)));
    const driftBtn = k.speed > 125 && bend > 0.38 && Math.abs(err) > 0.12;
    let accel = true, brake = false;
    if (bend > 0.85 && k.speed > 180) { accel = false; brake = true; }

    /* Fat Coty rocket charge on straights */
    if (k.id === "fat" && bend < 0.2 && k.speed > 100 && k.chargeT <= 0 && Math.random() < dt * 0.25) {
      k.chargeT = 0.9;
      k.boostT = Math.max(k.boostT, 0.9);
      k.boostKind = "charge";
      _burst(k, "crumb", 8);
    }
    /* Triggered Coty rage dump */
    if (k.id === "trig" && k.rage >= 1) {
      k.rage = 0;
      k.boostT = Math.max(k.boostT, 1.3);
      k.boostKind = "rage";
      _burst(k, "glitch", 12);
      G.audio.boost();
    }

    _drive(k, dt, { accel, brake, left, right, driftBtn, push });

    /* use items with a short think delay */
    if (k.item) {
      k._itemWait = (k._itemWait || 0) + dt;
      if (k._itemWait > 0.7 + Math.random() * 0.8) {
        /* rockets if someone is ahead nearby, else lightbar on straight, else butter if someone behind */
        const fwd = _kartAhead(k, 220);
        if (k.item === "rocket" && fwd) _useItem(k);
        else if (k.item === "lightbar" && bend < 0.3) _useItem(k);
        else if (k.item === "butter") _useItem(k);
        else if (k._itemWait > 2.4) _useItem(k);
      }
    } else k._itemWait = 0;
  }

  function _drive(k, dt, c) {
    const st = k.stats;
    if (k.spinT > 0) {
      k.spinT -= dt;
      k.ang += 9 * dt;
      k.speed = Math.max(0, k.speed - 220 * dt);
      k.drifting = false;
      k.driftTime = 0;
      k.driftTier = 0;
      if (k.spinT <= 0) {
        k.spinT = 0;
        k.spinImmuneT = Math.max(k.spinImmuneT || 0, 1.5);
      }
      return;
    }
    if (k.spinImmuneT > 0) k.spinImmuneT -= dt;
    const push = c.push || 1;
    const max = (st.max * push) + (k.boostT > 0 ? (k.boostKind === "lightbar" ? 140 : 90) : 0);
    if (c.accel) k.speed += st.accel * push * dt;
    if (c.brake) k.speed -= (c.accel ? 80 : 280) * dt;
    /* natural drag */
    k.speed -= k.speed * 0.35 * dt;
    if (!c.accel && k.boostT <= 0) k.speed -= 20 * dt;
    if (k.speed < 0) k.speed = Math.max(k.speed, c.brake ? -80 : 0);

    const canDrift = c.driftBtn && (c.left || c.right) && k.speed > 70;
    if (canDrift) {
      if (!k.drifting) {
        k.drifting = true;
        /* left is negative: +ang is CCW, which is screen-right from the chase camera. */
        k.driftDir = c.left ? -1 : 1;
        k.driftTime = 0;
        k.driftTier = 0;
        k._driftBlend = 0;
      }
      k._driftBlend = Math.min(1, (k._driftBlend || 0) + dt * 6.2);
      k.driftTime += dt;
      /* 3-tier turbo: mini / super / ultra */
      if (k.driftTime > 1.28) k.driftTier = 3;
      else if (k.driftTime > 0.72) k.driftTier = 2;
      else if (k.driftTime > 0.28) k.driftTier = 1;
      else k.driftTier = 0;
    } else if (k.drifting) {
      if (k.driftTier > 0) {
        const dur = [0, 0.48, 0.82, 1.28][k.driftTier];
        k.boostT = Math.max(k.boostT, dur);
        k.boostKind = k.driftTier >= 3 ? "ultra" : (k.driftTier >= 2 ? "super" : "mini");
        G.audio.turbo(k.driftTier);
        _burst(k, k.driftTier >= 3 ? "glitch" : "spark", 8 + k.driftTier * 5);
      }
      k.drifting = false;
      k.driftTime = 0;
      k.driftTier = 0;
    }
    if (!k.drifting) k._driftBlend = Math.max(0, (k._driftBlend || 0) - dt * 8);

    /* Left must decrease heading. +ang is CCW in x/z, and a Y-up chase camera
       looking along the heading has a right-vector of (-sin(ang), cos(ang)), so
       +ang is a screen-right turn. */
    let steerIn = (c.right ? 1 : 0) - (c.left ? 1 : 0);
    if (k.drifting && k.driftDir && Math.sign(steerIn || k.driftDir) !== k.driftDir) {
      /* allow tightening / widening */
    }
    const spdN = G.clamp(Math.abs(k.speed) / 240, 0, 1);
    const dBlend = k._driftBlend || 0;
    const turn = st.turn * (1 + 0.62 * dBlend) * (0.48 + 0.68 * (1 - Math.abs(spdN - 0.42)));
    k.steer = G.lerp(k.steer, steerIn, 1 - Math.pow(0.0004, dt));
    k.ang += k.steer * turn * (k.speed >= 0 ? 1 : -1) * dt * (0.38 + spdN);

    if (k.rouletteT > 0) k.rouletteT -= dt;
    if (k.boostT > 0) k.boostT -= dt;
    if (k.chargeT > 0) k.chargeT -= dt;
    if (k.shieldT > 0) k.shieldT -= dt;
    if (k.id === "trig" && k.rage > 0) k.rage = Math.max(0, k.rage - 0.08 * dt);

    if (k.speed > max) k.speed = G.lerp(k.speed, max, 1 - Math.pow(0.02, dt));
  }

  function _integrate(k, dt, T, field) {
    const hx = Math.cos(k.ang), hy = Math.sin(k.ang);
    const dBlend = k._driftBlend || 0;
    /* Tight on-road grip; slide ramps in with the drift so entry is smooth. */
    const wantVx = hx * k.speed, wantVy = hy * k.speed;
    const grip = (k.stats.grip || 1) * (1 - 0.60 * dBlend);
    const gK = 1 - Math.pow(1 - grip * 0.9, dt * 60);
    k.vx = G.lerp(k.vx, wantVx, gK);
    k.vy = G.lerp(k.vy, wantVy, gK);
    if (dBlend > 0.02 && k.driftDir) {
      const lx = -hy, ly = hx;
      k.vx += lx * k.driftDir * k.speed * 0.58 * dBlend * dt;
      k.vy += ly * k.driftDir * k.speed * 0.58 * dBlend * dt;
    }
    k.x += k.vx * dt;
    k.y += k.vy * dt;

    const ground = T.heightAt ? T.heightAt(k.x, k.y) : 0;
    /* Teleports (playtest placeAt, respawn) must not look like a cliff drop. */
    if (k._px != null && (Math.abs(k.x - k._px) + Math.abs(k.y - k._py) > 60)) {
      k._prevGround = ground;
      if ((k.jumpId == null || k.jumpId < 0) && (k.vz || 0) <= 2) { k.alt = ground; k.vz = 0; }
    }
    k._px = k.x; k._py = k.y;
    /* off-road slowdown — not while airborne over a gap, lake, or off a deck */
    if ((k.alt || 0) <= ground + 0.2 && !T.onRoad(k.x, k.y) && !(T.isWater && T.isWater(k.x, k.y))) {
      k.speed = Math.min(k.speed, 108);
      k.speed *= 1 - 1.35 * dt;
      if (Math.random() < 14 * dt) _burst(k, "dirt", 2);
      k._offRoad = true;
    } else k._offRoad = false;
    /* boost pads */
    if (T.isBoost(k.x, k.y) && k.boostT < 0.7) {
      k.boostT = 0.85;
      k.boostKind = "pad";
      G.audio.boost();
      _burst(k, "glow", 6);
      _playerGlitch(k, 0.55, 0.22);
    }

    /* keep inside world */
    const m = 40;
    k.x = G.clamp(k.x, m, T.size - m);
    k.y = G.clamp(k.y, m, T.size - m);

    if (T.resolveWalls) T.resolveWalls(k);

    k.s = T.nearestS(k.x, k.y, k.s);

    /* simple hops off marked ramps; heightAt is the local deck / ground */
    k.alt = k.alt || 0;
    k.vz = k.vz || 0;
    const landFromJump = function () {
      const impact = Math.max(0, -(k.vz || 0));
      const wasShortcut = !!k._onShortcutJump;
      k.alt = ground;
      k.jumpId = -1;
      k._landImpact = impact;
      if (k.isPlayer && G.shakeT < 0.2) G.shakeT = 0.18;
      if (k._onShortcutJump) {
        k._onShortcutJump = false;
        if (T.isWater && T.isWater(k.x, k.y)) {
          _splashRespawn(k, T);
        } else {
          _burst(k, "dirt", 6);
          if (T.skipShortcutChecks) T.skipShortcutChecks(k);
          G.shortcutT = 1.4;
          if (k.isPlayer && G.audio && G.audio.boost) G.audio.boost();
        }
      } else {
        _burst(k, impact > 18 ? "splash" : "dirt", impact > 18 ? 8 : 4);
      }
      /* Clean landing: a little hop and a short boost if you land straight. */
      const heading = Math.atan2(k.vy || 0, k.vx || 0);
      const clean = Math.abs(G.angWrap(heading - k.ang)) < 0.65 && k.spinT <= 0 && impact > 5 && impact < 80;
      if (clean && !wasShortcut) {
        k.boostT = Math.max(k.boostT, 0.20 + Math.min(0.14, impact * 0.003));
        if (!k.boostKind || k.boostKind === "land") k.boostKind = "land";
        k._cleanLand = 0.35;
        if (k._airTrick) {
          k.boostT = Math.max(k.boostT, 0.38);
          k._airTrick = false;
        }
      }
      if (!wasShortcut && impact > 16) {
        k.vz = Math.min(14, impact * 0.18);
        k.alt = ground + 0.12;
        k._bounceLeft = 1;
      } else {
        k.vz = 0;
      }
    };
    /* Optional jump trick: holding drift in the air gives a slightly juicier landing. */
    if ((k.jumpId != null && k.jumpId >= 0) || (k.vz || 0) > 2 || (k.alt || 0) > ground + 1.0) {
      if (k.drifting || (k.isPlayer && G.input && G.input.down("drift"))) k._airTrick = true;
      k.vz -= 86 * dt;
      k.alt += k.vz * dt;
      if (k.alt <= ground) {
        landFromJump();
      } else if (T.isWater && T.isWater(k.x, k.y)) {
        if (!k._lakeSpray) {
          k._lakeSpray = true;
          G.lakeSplashT = 0.95;
          _burstAt(field, k.x, k.y, "splash", 32);
          _playerGlitch(k, 0.6, 0.22);
          if (k.isPlayer) G.shakeT = Math.max(G.shakeT || 0, 0.25);
        } else if (Math.random() < 28 * dt) {
          _burstAt(field, k.x, k.y, "splash", 3);
        }
      } else {
        k._lakeSpray = false;
      }
    } else if (k.jumpId != null && k.jumpId >= 0) {
      /* Ground rose to meet a stale jump (shortcut landing at the foot of
         the return climb) so the airborne branch never saw alt <= ground. */
      landFromJump();
    } else if (T.isWater && T.isWater(k.x, k.y)) {
      _splashRespawn(k, T);
    } else if (T.jumps && T.jumps.length) {
      const total = T.total;
      for (let ji = 0; ji < T.jumps.length; ji++) {
        const j = T.jumps[ji];
        if (k.jumpId === ji) continue;
        let hit = false;
        if (j.byPos) {
          hit = G.dist(k.x, k.y, j.x, j.y) < (j.rad || 28);
        } else {
          let ds = k.s - j.s;
          if (ds < -total * 0.5) ds += total;
          hit = ds >= 0 && ds < (j.len || 26);
        }
        if (hit) {
          k.jumpId = ji;
          k.vz = j.launch || 34;
          k.alt = 0.25;
          if (j.shortcut) {
            k._onShortcutJump = true;
            /* Advance checks as soon as the jump is taken, not only on
               touchdown, so a mid-air snapshot cannot miss the skip. */
            if (T.skipShortcutChecks) T.skipShortcutChecks(k);
          }
          _playerGlitch(k, 0.55, 0.22);
          if (j.aimX != null) {
            const want = Math.atan2(j.aimY - k.y, j.aimX - k.x);
            k.ang = want;
            const spd = Math.max(k.speed, 190);
            k.vx = Math.cos(k.ang) * spd;
            k.vy = Math.sin(k.ang) * spd;
            k.speed = spd;
          }
          if (j.boost) {
            k.boostT = Math.max(k.boostT, 0.55);
            k.boostKind = k.boostKind || "pad";
          }
          k.alt = ground + 0.25;
          break;
        }
      }
    }
    /* Follow the deck on slopes and over the crest so we do not launch
       unless we hit a marked ramp or walk off a real gap. */
    const drop = (k._prevGround != null) ? (k._prevGround - ground) : 0;
    k._prevGround = ground;
    const flying = (k.jumpId != null && k.jumpId >= 0) || (k.vz || 0) > 1.2 || (k.alt || 0) > ground + 1.2;
    if (!flying) {
      if (drop >= 8) {
        k.vz = Math.min(k.vz || 0, 0) - 8;
      } else {
        k.alt = ground;
        k.vz = 0;
        k._bounceLeft = 0;
      }
    }
    const total = T.total;
    /* progress: laps * total + s, with wrap care vs nextCheck handled in _laps */
    k.progress = k.laps * total + k.s;

    /* item boxes */
    T.items.forEach((it) => {
      if (!it.ready) return;
      if (G.dist(k.x, k.y, it.x, it.y) < 22) {
        it.ready = false;
        it.t = 4;
        if (!k.item) {
          k.item = G.pick(ITEM_NAMES);
          k.rouletteT = k.isPlayer ? 0.85 : 0;
          if (k.isPlayer) G.audio.itemGet();
        }
        _burstAt(field, it.x, it.y, "glow", 10);
      }
    });

    /* butter slicks — one short spin per kart, then immunity; puddle is consumed */
    field.slicks.forEach((s) => {
      if (s.life <= 0) return;
      if (G.dist(k.x, k.y, s.x, s.y) < 20 && k.spinT <= 0 && (k.spinImmuneT || 0) <= 0) {
        if (s.owner === k && s.age < 0.4) return;
        if (k.id === "blankey" && k.shieldT > 0) { k.shieldT = 0; s.life = 0; return; }
        k.spinT = 0.9;
        _playerGlitch(k, 0.65, 0.25);
        k.spinCount = (k.spinCount || 0) + 1;
        k.speed *= 0.4;
        s.life = 0;
        G.audio.stumble();
        if (k.isPlayer) G.shakeT = Math.max(G.shakeT || 0, 0.4);
        _burst(k, "butter", 10);
        if (k.id === "trig") k.rage = Math.min(1, k.rage + 0.45);
      }
    });

    /* drift spark particles */
    if (k.drifting && k.driftTier > 0 && Math.random() < 20 * dt) {
      _burst(k, k.driftTier >= 3 ? "glitch" : "spark", 1);
    }
    if (k.boostT > 0 && Math.random() < 14 * dt) _burst(k, "crumb", 1);
  }

  function _coast(k, dt) {
    if (k.spinT > 0 || k.spinImmuneT > 0) { k.spinT = 0; k.spinImmuneT = 0; }
    k.speed = Math.max(0, k.speed - 80 * dt);
    k.x += Math.cos(k.ang) * k.speed * dt;
    k.y += Math.sin(k.ang) * k.speed * dt;
    k.drifting = false;
  }

  function _collisions(field) {
    const ks = field.karts;
    for (let i = 0; i < ks.length; i++) {
      for (let j = i + 1; j < ks.length; j++) {
        const a = ks[i], b = ks[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const min = 24;
        if (d < min) {
          const nx = dx / d, ny = dy / d;
          const overlap = min - d;
          const ma = a.stats.mass, mb = b.stats.mass;
          a.x -= nx * overlap * (mb / (ma + mb));
          a.y -= ny * overlap * (mb / (ma + mb));
          b.x += nx * overlap * (ma / (ma + mb));
          b.y += ny * overlap * (ma / (ma + mb));
          const rel = ((b.vx || 0) - (a.vx || 0)) * nx + ((b.vy || 0) - (a.vy || 0)) * ny;
          if (rel < 0) {
            const rest = 0.16;
            let jImp = -(1 + rest) * rel / (1 / ma + 1 / mb);
            /* A bump should shove you, not slam the brakes. */
            const cap = 58;
            if (jImp > cap) jImp = cap;
            if (jImp < -cap) jImp = -cap;
            a.vx = (a.vx || 0) - (jImp / ma) * nx; a.vy = (a.vy || 0) - (jImp / ma) * ny;
            b.vx = (b.vx || 0) + (jImp / mb) * nx; b.vy = (b.vy || 0) + (jImp / mb) * ny;
            a.speed = Math.hypot(a.vx, a.vy) * Math.sign(a.speed || 1);
            b.speed = Math.hypot(b.vx, b.vy) * Math.sign(b.speed || 1);
            a._bumped = 0.2; b._bumped = 0.2;
          }
          if (a.id === "trig") a.rage = Math.min(1, a.rage + 0.08);
          if (b.id === "trig") b.rage = Math.min(1, b.rage + 0.08);
          const ids = a.id + " " + b.id;
          if ((a.isPlayer || b.isPlayer) && /jamhauler/.test(ids)) {
            G.ohYeahT = Math.max(G.ohYeahT || 0, 1.1);
            G.shakeT = Math.max(G.shakeT || 0, 0.35);
            if (G.audio && G.audio.hit) G.audio.hit();
          }
        }
      }
    }
  }

  function _itemsWorld(field, dt) {
    G.track.items.forEach((it) => {
      if (!it.ready) {
        it.t -= dt;
        if (it.t <= 0) it.ready = true;
      }
    });
  }

  function _useItem(k) {
    const kind = k.item;
    k.item = null;
    const field = G.field;
    G.audio.itemUse(kind);
    if (kind === "rocket") {
      field.projectiles.push({
        x: k.x + Math.cos(k.ang) * 18,
        y: k.y + Math.sin(k.ang) * 18,
        vx: Math.cos(k.ang) * 420,
        vy: Math.sin(k.ang) * 420,
        life: 1.4,
        owner: k,
      });
      _burst(k, "crumb", 6);
    } else if (kind === "butter") {
      field.slicks.push({
        x: k.x - Math.cos(k.ang) * 22,
        y: k.y - Math.sin(k.ang) * 22,
        life: 8, age: 0, owner: k,
      });
      _burst(k, "butter", 8);
    } else if (kind === "lightbar") {
      k.boostT = Math.max(k.boostT, 1.7);
      k.boostKind = "lightbar";
      _burst(k, "glow", 14);
    }
  }

  function _projectiles(field, dt) {
    field.projectiles = field.projectiles.filter((p) => {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (Math.random() < 20 * dt) {
        field.particles.push({ x: p.x, y: p.y, vx: G.rand(-20, 20), vy: G.rand(-20, 20), life: 0.35, max: 0.35, kind: "crumb", z: 4 });
      }
      if (p.life <= 0) return false;
      for (const k of field.karts) {
        if (k === p.owner || k.finished) continue;
        if (G.dist(p.x, p.y, k.x, k.y) < 16) {
          if (k.id === "blankey" && k.shieldT > 0) { k.shieldT = 0; return false; }
          k.spinT = 0.7;
          k.spinCount = (k.spinCount || 0) + 1;
          k.speed *= 0.35;
          if (k.id === "trig") k.rage = Math.min(1, k.rage + 0.5);
          G.audio.hit();
          _burst(k, "jam", 12);
          return false;
        }
      }
      return true;
    });
  }
  function _slicks(field, dt) {
    field.slicks = field.slicks.filter((s) => {
      s.life -= dt; s.age += dt;
      return s.life > 0;
    });
  }

  function _laps(field, T) {
    const total = T.total;
    const checks = T.checks;
    const n = checks.length;
    function grantCheck(k) {
      k.nextCheck++;
      if ((k.nextCheck - 1) % n === 0 && k.nextCheck > 1) {
        k.laps++;
        const need = (T && T.laps) || (G.race && G.race.laps) || 3;
        if (k.laps >= need) {
          k.finished = true;
          k.finishTime = G.race.timer;
          k.speed *= 0.5;
        }
      }
    }
    field.karts.forEach((k) => {
      if (k.finished) return;
      const targetingStart = (k.nextCheck % n) === 0 && k.nextCheck >= n;
      const p0 = T.pointAt(0);
      const along = (k.x - p0.x) * p0.dx + (k.y - p0.y) * p0.dy;
      const side = -(k.x - p0.x) * p0.dy + (k.y - p0.y) * p0.dx;
      if (targetingStart) {
        /* Start line is a gate: must cross from behind, on the ground, heading along the straight.
           Stops a shortcut jump that lands past the line from completing the lap on touchdown. */
        const headingOk = Math.cos(k.ang) * p0.dx + Math.sin(k.ang) * p0.dy > 0.35;
        const g0 = T.heightAt ? T.heightAt(k.x, k.y) : 0;
        const grounded = (k.alt || 0) <= g0 + 0.45;
        const onLane = Math.abs(side) < (T.roadW || 92) * 0.9;
        if (grounded && headingOk && onLane && (k._alongStart == null || k._alongStart < 0) && along >= 0) {
          grantCheck(k);
        }
      } else {
        const nxt = checks[k.nextCheck % n];
        if (G.dist(k.x, k.y, nxt.x, nxt.y) < 90) grantCheck(k);
        else if (T.skippable && T.skippable[k.nextCheck % n]) {
          /* TKS kit shortcuts: the bypassed checks are skipped once the kart
             reaches the first regular check after the shortcut exit. */
          let j = k.nextCheck, guard = 0;
          while (T.skippable[j % n] && guard < n) { j++; guard++; }
          const c = checks[j % n];
          if ((j % n) !== 0 && G.dist(k.x, k.y, c.x, c.y) < 90) {
            while (k.nextCheck <= j) grantCheck(k);
          }
        }
      }
      k._alongStart = along;
      /* progress used for placing: laps + fraction around track, using s but
         only if we've passed start correctly. Use nextCheck as primary. */
      const frac = ((k.nextCheck - 1) + _fracToCheck(k, T, k.nextCheck % n)) / n;
      k.progress = (k.laps + frac) * total;
    });
    /* places: not finished sorted by progress desc; finished keep finish order */
    const live = field.karts.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    live.forEach((k, i) => { k.place = i + 1; });
  }

  function _fracToCheck(k, T, idx) {
    const c = T.checks[idx];
    const d = G.dist(k.x, k.y, c.x, c.y);
    return G.clamp(1 - d / 400, 0, 0.99);
  }

  function _kartAhead(k, range) {
    const hx = Math.cos(k.ang), hy = Math.sin(k.ang);
    let found = null, bd = range;
    G.field.karts.forEach((o) => {
      if (o === k) return;
      const dx = o.x - k.x, dy = o.y - k.y;
      const along = dx * hx + dy * hy;
      const side = Math.abs(-dy * hx + dx * hy);
      if (along > 10 && along < range && side < 40 && along < bd) { bd = along; found = o; }
    });
    return found;
  }

  function _playerGlitch(k, amp, dur) {
    if (k && k.isPlayer && G.pulseGlitch) G.pulseGlitch(amp, dur);
  }
  function _burst(k, kind, n) {
    _burstAt(G.field, k.x, k.y, kind, n);
    if (k && k.isPlayer && (kind === "glitch" || kind === "butter" || kind === "jam")) {
      _playerGlitch(k, kind === "jam" ? 0.7 : 0.5, 0.22);
    }
  }
  function _burstAt(field, x, y, kind, n) {
    for (let i = 0; i < n; i++) {
      const splash = kind === "splash";
      field.particles.push({
        x, y,
        vx: G.rand(splash ? -90 : -70, splash ? 90 : 70),
        vy: G.rand(splash ? -90 : -70, splash ? 90 : 70),
        vz: splash ? G.rand(28, 70) : 0,
        life: G.rand(splash ? 0.4 : 0.25, splash ? 0.9 : 0.6),
        max: splash ? 0.9 : 0.6,
        kind, z: splash ? G.rand(2, 8) : G.rand(2, 10),
      });
    }
  }
  G.burstAt = _burstAt;
  function _particles(field, dt) {
    field.particles = field.particles.filter((p) => {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.z = (p.z || 3) + (p.vz || 0) * dt;
      if (p.vz) p.vz -= 80 * dt;
      p.vx *= 0.92; p.vy *= 0.92;
      p.life -= dt;
      return p.life > 0;
    });
  }


  function _splashRespawn(k, T) {
    const sc = T.shortcut;
    const fromSC = !!k._onShortcutJump;
    /* Only the shortcut jump may respawn at the landing and skip checks.
       A wide RAB entry that clips the water used to teleport across the hairpin. */
    const p = (fromSC && sc && sc.landing) ? T.pointAt(sc.landing.s) : T.pointAt(k.s || 0);
    k.x = p.x; k.y = p.y;
    k.ang = Math.atan2(p.dy, p.dx);
    k.speed = 75;
    k.vx = Math.cos(k.ang) * 75;
    k.vy = Math.sin(k.ang) * 75;
    k.alt = T.heightAt ? T.heightAt(k.x, k.y) : 0; k.vz = 0; k.jumpId = -1;
    k.spinT = 0; k.spinImmuneT = 0.5;
    k._onShortcutJump = false;
    _burst(k, "splash", 18);
    if (k.isPlayer) G.shakeT = Math.max(G.shakeT || 0, 0.35);
    if (G.audio && G.audio.hit) G.audio.hit();
    if (fromSC && T.skipShortcutChecks) T.skipShortcutChecks(k);
  }

  function _dealershipSmash(field) {
    const d = G.track && G.track.dealership;
    const grp = G.dealershipGroup;
    if (!d || !grp) return;
    const ca = Math.cos(d.ang), sa = Math.sin(d.ang);
    const glasses = grp.userData.glasses || [];
    let broke = false;
    field.karts.forEach(function (p) {
      const dx = p.x - d.x, dz = p.y - d.y;
      const lx = dx * ca - dz * sa;
      const lz = dx * sa + dz * ca;
      glasses.forEach((mesh) => {
        if (!mesh.visible) return;
        const L = mesh.userData.local;
        if (!L) return;
        if (Math.abs(lz - L.z) < 12 && Math.abs(lx - L.x) < L.sx * 0.75) {
          mesh.visible = false;
          broke = true;
          const wx = d.x + L.x * ca + L.z * sa;
          const wz = d.y + -L.x * sa + L.z * ca;
          if (G.spawnShards) G.spawnShards(wx, 5, wz, 40);
        }
      });
    });
    if (broke) {
      d.smashed = true;
      G.ohYeahT = 1.25;
      if (G.pulseGlitch) G.pulseGlitch(0.7, 0.25);
      G.shakeT = Math.max(G.shakeT || 0, 0.45);
      if (G.audio && G.audio.hit) G.audio.hit();
      if (G.track.openShortcut) G.track.openShortcut();
    }
  }

  G.usePlayerItem = function () {
    const k = G.field && G.field.player;
    if (!k || !k.item) return;
    k.rouletteT = 0;
    _useItem(k);
  };
  G.giveItem = function (k, name) {
    k.item = name || G.pick(ITEM_NAMES);
    k.rouletteT = 0;
  };

  /* Blankey starts each race with a brief cape shield? skip — visual only unless hit once after lightbar? Leave shieldT for a future item. */
})(window.TK = window.TK || {});
