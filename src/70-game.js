/* Game state machine, cameras, main loop, debug hooks */
(function (G) {
  let phase = "title"; /* title | countdown | race | finish */
  let countT = 0, countN = 3;
  let last = 0;
  let time = 0;
  const race = { timer: 0, phase: "title", count: 3, laps: 3 };
  G.race = race;

  G.boot = function () {
    function start() {
      if (G.applyAutoQuality) G.applyAutoQuality();
      G.fit();
      window.addEventListener("resize", G.fit);
      window.addEventListener("orientationchange", function () { setTimeout(G.fit, 50); G.fit(); });
      if (window.visualViewport) {
        visualViewport.addEventListener("resize", G.fit);
      }
      G.buildTrack();
      if (G.keepPropsOffRoad) G.keepPropsOffRoad(G.track);
      G.initRenderer();
      G.field = G.makeField();
      if (G.rebuildKartMeshes) G.rebuildKartMeshes();
      if (G.setCamMode) G.setCamMode("studio");
      G.bindInput();
      last = performance.now();
      lastFrameEnd = last;
      requestAnimationFrame(loop);
      /* Some WebViews and headless Chrome stall rAF. Tick slowly so the
         game stays alive after a tab resume without pinning the CPU. */
      if (!G._loopWatch) {
        G._loopWatch = setInterval(function () {
          if (!looping && performance.now() - lastFrameEnd > 250) loop(performance.now());
        }, 250);
      }
    }
    if ((G._texReady || 0) >= (G._texNeed || 0)) start();
    else {
      const t0 = performance.now();
      const iv = setInterval(function () {
        if ((G._texReady || 0) >= (G._texNeed || 0) || performance.now() - t0 > 2000) {
          clearInterval(iv);
          start();
        }
      }, 20);
    }
  };

  let looping = false, lastFrameEnd = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    if (looping) return;
    looping = true;
    try {
      const now = ts || performance.now();
      let dt = (now - last) / 1000;
      last = now;
      if (dt > 0.05) dt = 0.05;
      if (dt < 0) dt = 0;
      time += dt;
      G.input.beginFrame();
      step(dt);
      if (G.updateWorld) G.updateWorld(dt, time, G.field, phase);
      if (G.renderFrame) G.renderFrame(phase, G.field, race, time);
    } finally {
      lastFrameEnd = performance.now();
      looping = false;
    }
  }

  function step(dt) {
    if (G.input.pressed("crt") && phase === "title") {
      G.crtOn = !G.crtOn;
    }
    if (G.input.pressed("quality")) {
      G.setQuality(G.quality === "high" ? "low" : "high");
    }
    if (G.input.pressed("style")) {
      if (G.toggleStyle) G.toggleStyle();
    }
    if (G.input.pressed("tilt")) {
      G.tiltSteer = !G.tiltSteer;
      if (G.tiltSteer && G.requestTilt) G.requestTilt();
      else { G._tiltLeft = false; G._tiltRight = false; }
    }
    if (phase === "title") {
      if (G.touchHelp && G.showTouch) return;
      if (G.input.pressed("start") || G.input.pressed("item")) {
        if (G.cupPick) G.startCup();
        startCountdown();
      }
      if (!G._trackArm) G._trackArm = 0;
      if (time > G._trackArm) {
        if (G.input.down("left")) { if (G.cycleTrack) G.cycleTrack(-1); G._trackArm = time + 0.28; }
        else if (G.input.down("right")) { if (G.cycleTrack) G.cycleTrack(1); G._trackArm = time + 0.28; }
      }
      return;
    }
    if (phase === "finish") {
      if (G.touchHelp && G.showTouch) return;
      if (G.input.pressed("start") || G.input.pressed("item")) {
        if (G.cup) {
          if (G.cup.idx + 1 < G.cup.order.length) {
            G.cup.idx++;
            G.selectTrack(G.cup.order[G.cup.idx]);
            G.resetRace(G.field);
            startCountdown();
          } else {
            G.cup = null;
            G.selectTrack("grandprix");
            G.resetRace(G.field);
            phase = "title";
            race.phase = "title";
            if (G.setCamMode) G.setCamMode("studio");
          }
          return;
        }
        G.resetRace(G.field);
        startCountdown();
      }
      G.updateField(G.field, dt, false);
      return;
    }
    if (phase === "countdown") {
      countT -= dt;
      race.count = Math.ceil(countT);
      if (countT <= 0) {
        phase = "race";
        race.phase = "race";
        race.timer = 0;
        G.audio.beep("go");
        G.audio.setMode("race");
      } else if (Math.ceil(countT) !== countN) {
        countN = Math.ceil(countT);
        if (countN > 0) G.audio.beep(String(countN));
      }
      G.updateField(G.field, dt, false);
      return;
    }
    if (phase === "race") {
      race.timer += dt;
      G.updateField(G.field, dt, true);
      const p = G.field.player;
      G.audio.engine(Math.abs(p.speed), p.drifting, p.boostT > 0);
      const allDone = G.field.karts.every((k) => k.finished);
      const playerDone = p.finished;
      if (playerDone) {
        race._endT = (race._endT || 0) + dt;
        if (race._endT > 1.6 || allDone) {
          phase = "finish";
          race.phase = "finish";
          G.field.karts.forEach((k) => { if (!k.finished) k.finishTime = race.timer + 5; });
          if (G.cup) G.scoreCup(G.field);
          G.audio.finish();
          G.audio.setMode("title");
          G.audio.engine(0, false, false);
        }
      }
    }
  }

  function startCountdown() {
    if (G.dismissTouchHelp) G.dismissTouchHelp();
    G.audio.unlock();
    G.audio.beep("start");
    G.audio.setMode("title");
    phase = "countdown";
    race.phase = "countdown";
    race.timer = 0;
    race._endT = 0;
    countT = 3.2;
    countN = 3;
    G.audio.beep("3");
    if (G.thawCam) G.thawCam();
    if (G.setCamMode) G.setCamMode("chase");
    if (G.updateWorld) G.updateWorld(0.016, time, G.field, phase);
  }

  /* Grand Prix: every track in catalog order, points per finishing place. */
  G.CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
  G.startCup = function () {
    const order = (G.TRACK_CATALOG || []).map(function (t) { return t.id; });
    G.cup = { order: order, idx: 0, pts: {}, last: {} };
    G.selectTrack(order[0]);
    G.resetRace(G.field);
    return G.cup;
  };
  G.scoreCup = function (field) {
    const cup = G.cup;
    if (!cup || cup.scored === cup.idx) return;
    cup.scored = cup.idx;
    cup.last = {};
    field.karts.forEach(function (k) {
      const p = G.CUP_POINTS[(k.place || 8) - 1] || 0;
      cup.last[k.id] = p;
      cup.pts[k.id] = (cup.pts[k.id] || 0) + p;
    });
  };

  G.debug = {
    get phase() { return phase; },
    setPhase(p) { phase = p; race.phase = p; },
    startCountdown,
    startRaceNow() {
      G.audio.unlock();
      phase = "race";
      race.phase = "race";
      race.timer = 0;
      if (G.thawCam) G.thawCam();
      if (G.setCamMode) G.setCamMode("chase");
      G.audio.setMode("race");
    },
    showroom() {
      phase = "title";
      race.phase = "title";
      if (G.thawCam) G.thawCam();
      if (G.setCamMode) G.setCamMode("showroom");
    },
    lineup() {
      phase = "title";
      race.phase = "title";
      if (G.layoutLineup) G.layoutLineup();
    },
    giveItem(name) { G.giveItem(G.field.player, name); },
    orbitDataURL() { return G.debugOrbitDataURL ? G.debugOrbitDataURL() : ""; },
    frameScenery() { if (G.frameScenery) G.frameScenery(); },
    frameCompare(which) { if (G.frameCompare) G.frameCompare(which); },
    frameArtCompare() { if (G.frameArtCompare) G.frameArtCompare(); },
    frameRear() { if (G.frameRear) G.frameRear(); },
    frameStyle2Compare() { if (G.frameStyle2Compare) G.frameStyle2Compare(); },
    frameRearCompare() { if (G.frameRearCompare) G.frameRearCompare(); },
    frameGraffiti() { if (G.frameGraffiti) G.frameGraffiti(); },
    frameGraveyardWide() { if (G.frameGraveyardWide) G.frameGraveyardWide(); },
    selectTrack(id) { return G.selectTrack ? G.selectTrack(id) : null; },
    cycleTrack(d) { return G.cycleTrack ? G.cycleTrack(d) : null; },
    restoreAfterCompare() { if (G.restoreAfterCompare) G.restoreAfterCompare(); },


    pump() {
      loop(performance.now());
    },
    tick(seconds, drive) {
      const dt = 1 / 60;
      let left = Math.max(0, seconds || 0);
      if (drive) G._debugAccel = true;
      while (left > 0) {
        const step = left > dt ? dt : left;
        if (phase === "race") {
          race.timer += step;
          G.updateField(G.field, step, true);
        } else {
          G.updateField(G.field, step, false);
        }
        if (G.updateWorld) G.updateWorld(step, race.timer, G.field, phase);
        left -= step;
      }
      if (drive) G._debugAccel = false;
    },
    frameSmash() {
      const d = G.track && G.track.dealership;
      if (!d || !G.freezeCam) return;
      const lx = 18, lz = 52, ly = 13;
      const ca = Math.cos(d.ang), sa = Math.sin(d.ang);
      const cx = d.x + lx * ca + lz * sa;
      const cz = d.y + -lx * sa + lz * ca;
      G.freezeCam([cx, ly, cz], [d.x, 7, d.y]);
      G.ohYeahT = Math.max(G.ohYeahT || 0, 0.95);
      const fx = d.x + 22 * sa, fz = d.y + 22 * ca;
      if (G.spawnShards) G.spawnShards(fx, 6, fz, 50);
      if (G.spawnDust) G.spawnDust(fx, 4, fz, 16);
    },
    frameShortcutEntrance() {
      const T = G.track, d = T && T.dealership, sc = T && T.shortcut;
      if (!d || !G.freezeCam) return;
      const p = G.field && G.field.player;
      if (p && sc) {
        p.x = 618; p.y = 1148; p.alt = 0; p.vz = 0;
        p.ang = Math.PI / 2; p.speed = 0; p.vx = 0; p.vy = 0;
        if (G.poseKart && G.kartMeshes) {
          const m = G.kartMeshes.get(p.id);
          if (m) G.poseKart(m, p);
        }
      }
      /* From the main-road shoulder, looking down the marked branch at the showroom. */
      G.freezeCam([548, 22, 1096], [d.x, 5, d.y + 8]);
    },
    frameShortcutJump() {
      const sc = G.track && G.track.shortcut;
      if (!sc || !G.freezeCam) return;
      const lake = sc.lake;
      const p = G.field && G.field.player;
      G._autoDrive = null;
      G._debugAccel = false;
      if (G.field) {
        G.field.karts.forEach(function (k) {
          if (k.isPlayer) return;
          k.x = 80; k.y = 80; k.speed = 0;
          if (G.kartMeshes && G.kartMeshes.get(k.id)) G.kartMeshes.get(k.id).visible = false;
        });
      }
      if (p) {
        p.x = lake.x + 2;
        p.y = lake.y + 6;
        p.alt = 14;
        p.vz = 6;
        p.ang = Math.PI / 2;
        p.speed = 0; p.vx = 0; p.vy = 0;
        p._onShortcutJump = true;
        if (G.poseKart && G.kartMeshes) {
          const m = G.kartMeshes.get(p.id);
          if (m) { m.visible = true; G.poseKart(m, p); }
        }
      }
      /* Low 3/4 side view: truck large, lake under it, landing road beyond. */
      G.freezeCam([lake.x + 62, 11, lake.y + 88], [p ? p.x : lake.x, 10, p ? p.y : lake.y]);
    },
    warpToDealership() {
      const d = G.track && G.track.dealership;
      const p = G.field && G.field.player;
      if (!d || !p) return null;
      const standoff = 34;
      p.x = d.x + Math.sin(d.ang) * standoff;
      p.y = d.y + Math.cos(d.ang) * standoff;
      p.ang = Math.atan2(-Math.cos(d.ang), -Math.sin(d.ang));
      p.speed = 220;
      p.vx = Math.cos(p.ang) * p.speed;
      p.vy = Math.sin(p.ang) * p.speed;
      p.spinT = 0; p.spinImmuneT = 0;
      if (G.thawCam) G.thawCam();
      if (G.setCamMode) G.setCamMode("chase");
      if (G.snapChaseCam) G.snapChaseCam();
      return { x: p.x, y: p.y, ang: p.ang, dx: d.x, dy: d.y };
    },
    get camMode() { return G.getCamMode && G.getCamMode(); },
    race,
    screenshotReady() { return phase === "race" && race.timer > 0.2; },
  };

  window.TOASTYKART = G;
})(window.TK = window.TK || {});

window.addEventListener("load", () => {
  try { window.TK.boot(); }
  catch (e) { console.error(e); }
});
