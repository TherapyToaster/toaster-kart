/* Keyboard + on-screen touch controls */
(function (G) {
  const keys = Object.create(null);
  const map = {
    ArrowUp: "accel", KeyW: "accel",
    ArrowDown: "brake", KeyS: "brake",
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    Space: "drift", ShiftLeft: "drift", ShiftRight: "drift",
    KeyX: "item", KeyE: "item",
    Enter: "start",
    KeyC: "crt",
    KeyQ: "quality",
    KeyV: "style",
  };

  const touch = { accel: false, brake: false, left: false, right: false, drift: false, item: false, start: false, crt: false, quality: false, tilt: false, style: false, helpok: false };
  let itemEdge = false, startEdge = false, crtEdge = false, qualityEdge = false, tiltEdge = false, styleEdge = false;
  const prev = { item: false, start: false, crt: false, quality: false, tilt: false, style: false };
  const queued = { item: false, start: false, crt: false, quality: false, tilt: false, style: false };

  function isTouchDevice() {
    try {
      if ((navigator.maxTouchPoints || 0) > 0 || (navigator.msMaxTouchPoints || 0) > 0) return true;
      if (window.matchMedia && matchMedia("(pointer: coarse)").matches) return true;
    } catch (e) {}
    return false;
  }

  G.showTouch = isTouchDevice();
  G.tiltSteer = false;
  G._tiltLeft = false;
  G._tiltRight = false;
  try { G.touchHelp = isTouchDevice() && localStorage.getItem("tt-kart-touch-help") !== "1"; }
  catch (e) { G.touchHelp = isTouchDevice(); }

  G.dismissTouchHelp = function () {
    G.touchHelp = false;
    try { localStorage.setItem("tt-kart-touch-help", "1"); } catch (e) {}
  };

  G.input = {
    keys, touch,
    down(name) {
      if (name === "left") return !!(keys.left || touch.left || (G.tiltSteer && G._tiltLeft && !touch.right && !keys.right));
      if (name === "right") return !!(keys.right || touch.right || (G.tiltSteer && G._tiltRight && !touch.left && !keys.left));
      return !!(keys[name] || touch[name]);
    },
    pressed(name) {
      if (name === "item") return itemEdge;
      if (name === "start") return startEdge;
      if (name === "crt") return crtEdge;
      if (name === "quality") return qualityEdge;
      if (name === "tilt") return tiltEdge;
      if (name === "style") return styleEdge;
      return false;
    },
    endFrame() {},
    beginFrame() {
      const i = this.down("item"), s = this.down("start"), c = this.down("crt");
      const q = this.down("quality"), t = this.down("tilt"), st = this.down("style");
      itemEdge = queued.item || (i && !prev.item);
      startEdge = queued.start || (s && !prev.start);
      crtEdge = queued.crt || (c && !prev.crt);
      qualityEdge = queued.quality || (q && !prev.quality);
      tiltEdge = queued.tilt || (t && !prev.tilt);
      styleEdge = queued.style || (st && !prev.style);
      queued.item = queued.start = queued.crt = queued.quality = queued.tilt = queued.style = false;
      prev.item = i; prev.start = s; prev.crt = c; prev.quality = q; prev.tilt = t; prev.style = st;
    },
  };

  window.addEventListener("keydown", (e) => {
    const n = map[e.code];
    if (!n) return;
    if (!e.repeat && (n === "item" || n === "start" || n === "crt" || n === "quality" || n === "style")) queued[n] = true;
    keys[n] = true;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    unlockAudio();
  }, { passive: false });
  window.addEventListener("keyup", (e) => {
    const n = map[e.code];
    if (n) keys[n] = false;
  });
  window.addEventListener("blur", () => { for (const k of Object.keys(keys)) keys[k] = false; });

  /* Hit-test canvas buttons. Layout computed in render, stored on G.touchButtons
     in CSS pixels relative to the HUD canvas. */
  G.touchButtons = [];

  function unlockAudio() {
    if (G.audio && G.audio.unlock) G.audio.unlock();
  }

  function evToCss(e, target) {
    const r = target.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function hitBtn(x, y) {
    const btns = G.touchButtons || [];
    for (let i = btns.length - 1; i >= 0; i--) {
      const b = btns[i];
      if (x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h) return b;
    }
    return null;
  }

  function applyHit(st, b) {
    if (!b) return;
    if (b.id === "track") {
      if (b.trackId && G.selectTrack) G.selectTrack(b.trackId);
      return;
    }
    if (b.id === "helpok") {
      G.dismissTouchHelp();
      return;
    }
    st[b.id] = true;
    if (b.id === "item" || b.id === "start" || b.id === "crt" || b.id === "quality" || b.id === "tilt" || b.id === "style") {
      queued[b.id] = true;
    }
    if (b.id === "tilt") {
      /* rising edge is handled in the game tick so iOS can prompt from a user gesture */
      queued.tilt = true;
    }
  }

  function bindPointer() {
    const c = document.getElementById("hud") || document.getElementById("c");
    if (!c) return;
    const pointers = new Map();
    let ignoreUntilUp = false;
    const update = () => {
      const st = { accel: false, brake: false, left: false, right: false, drift: false, item: false, start: false, crt: false, quality: false, tilt: false, style: false, helpok: false };
      pointers.forEach((p) => {
        const b = hitBtn(p.x, p.y);
        if (!b) return;
        if (b.id === "track" || b.id === "helpok") return;
        st[b.id] = true;
      });
      Object.assign(touch, st);
    };

    const onDown = (css, pointerType) => {
      if (pointerType === "touch" || pointerType === "pen") G.showTouch = true;
      unlockAudio();
      if (ignoreUntilUp) return null;
      if (G.touchHelp && G.showTouch) {
        G.dismissTouchHelp();
        ignoreUntilUp = true;
        return null;
      }
      const b = hitBtn(css.x, css.y);
      applyHit({}, b);
      update();
      return b;
    };

    c.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch" || e.pointerType === "pen") G.showTouch = true;
      try { c.setPointerCapture(e.pointerId); } catch (err) {}
      pointers.set(e.pointerId, evToCss(e, c));
      onDown(pointers.get(e.pointerId), e.pointerType);
      e.preventDefault();
    }, { passive: false });
    c.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, evToCss(e, c));
      update();
      e.preventDefault();
    }, { passive: false });
    const up = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) ignoreUntilUp = false;
      update();
      if (e.preventDefault) e.preventDefault();
    };
    c.addEventListener("pointerup", up, { passive: false });
    c.addEventListener("pointercancel", up, { passive: false });

    /* Touch path: iOS + Playwright multi-touch. Ignore when the same touch also
       arrives as a pointer event (Chromium), using identifier as a key prefix. */
    const touchKey = (t) => "t" + t.identifier;
    const onTouch = (e, kind) => {
      G.showTouch = true;
      unlockAudio();
      const used = {};
      if (kind === "start" || kind === "move") {
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          const css = evToCss(t, c);
          pointers.set(touchKey(t), css);
          if (kind === "start") onDown(css, "touch");
          used[touchKey(t)] = true;
        }
      }
      if (kind === "end" || kind === "cancel") {
        for (let i = 0; i < e.changedTouches.length; i++) {
          pointers.delete(touchKey(e.changedTouches[i]));
        }
        if (pointers.size === 0) ignoreUntilUp = false;
      }
      update();
      e.preventDefault();
    };
    c.addEventListener("touchstart", (e) => onTouch(e, "start"), { passive: false });
    c.addEventListener("touchmove", (e) => onTouch(e, "move"), { passive: false });
    c.addEventListener("touchend", (e) => onTouch(e, "end"), { passive: false });
    c.addEventListener("touchcancel", (e) => onTouch(e, "cancel"), { passive: false });
  }

  /* Stop scroll, pinch-zoom, double-tap zoom, and the iOS long-press menu. */
  function block(e) { if (e && e.cancelable) e.preventDefault(); }
  ["touchstart", "touchmove", "touchend", "gesturestart", "gesturechange", "gestureend"].forEach((type) => {
    window.addEventListener(type, (e) => {
      if (type === "touchstart" || type === "touchmove") {
        G.showTouch = true;
        unlockAudio();
      }
      block(e);
    }, { passive: false, capture: true });
  });
  window.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("dblclick", (e) => e.preventDefault());

  G.requestTilt = function () {
    const start = () => {
      window.addEventListener("deviceorientation", onOrient, true);
    };
    try {
      if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        DeviceOrientationEvent.requestPermission().then((s) => {
          if (s === "granted") start();
          else G.tiltSteer = false;
        }).catch(() => { G.tiltSteer = false; });
        return;
      }
    } catch (e) { G.tiltSteer = false; return; }
    start();
  };

  function onOrient(e) {
    if (!G.tiltSteer) { G._tiltLeft = G._tiltRight = false; return; }
    const type = (screen.orientation && screen.orientation.type) || "";
    let axis = 0;
    if (type.indexOf("landscape") >= 0) {
      axis = type.indexOf("secondary") >= 0 ? -(e.beta || 0) : (e.beta || 0);
    } else {
      axis = e.gamma || 0;
    }
    const dead = 8;
    G._tiltLeft = axis < -dead;
    G._tiltRight = axis > dead;
  }

  G.bindInput = bindPointer;
})(window.TK = window.TK || {});
