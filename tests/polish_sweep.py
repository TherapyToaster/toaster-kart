#!/usr/bin/env python3
"""Polish sweep: static scan for props on the road, then a full AI race per track
with per-kart stuck / fall / NaN / off-map monitors, then a blind full-throttle
crash run (can the player recover?). Usage: polish_sweep.py [scan|race|crash] [track ids]
Writes JSON lines to stdout; shots go to /var/tmp/toaster-kart-review/polish/."""
import os, sys, json, base64
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path("/var/tmp/toaster-kart-review/polish"); OUT.mkdir(parents=True, exist_ok=True)
ARGS = ["--allow-file-access-from-files", "--ignore-gpu-blocklist", "--enable-webgl",
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]

SCAN = """(tid) => {
  const G = window.TOASTYKART, T0 = window.THREE;
  G.selectTrack(tid);
  const T = G.track, half = (T.roadW || 88) * 0.5, out = [];
  const root = G._worldRoot; if (!root) return { err: "no world root" };
  root.updateMatrixWorld(true);
  const box = new T0.Box3();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.userData.trackRibbon || o.userData.realOnly) return;
    if (!o.visible) return;
    let v = o, hidden = false; while (v) { if (v.visible === false) { hidden = true; break; } v = v.parent; }
    if (hidden) return;
    box.setFromObject(o);
    if (!isFinite(box.min.x) || box.isEmpty()) return;
    const sx = box.max.x - box.min.x, sz = box.max.z - box.min.z, h = box.max.y - box.min.y;
    if (sx > 90 || sz > 90 || sx < 0.4 || sz < 0.4) return;           /* huge decor / hairlines */
    if (box.min.y > 3.5 || box.max.y < 1.2) return;                    /* overhead or flat decals */
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
    if (cx < 0 || cz < 0 || cx > T.size || cz > T.size) return;
    const s = T.nearestS(cx, cz), p = T.pointAt(s);
    const d = Math.hypot(cx - p.x, cz - p.y);
    const reach = Math.max(sx, sz) / 2;
    if (d - reach < half - 2.5) {
      let n = o, name = ""; while (n && !name) { name = n.name || (n.userData && (n.userData.kind || n.userData.tag)) || ""; n = n.parent; }
      out.push({ x: Math.round(cx), z: Math.round(cz), d: +d.toFixed(1), reach: +reach.toFixed(1), h: +h.toFixed(1), y0: +box.min.y.toFixed(1), name: String(name).slice(0, 24), s: Math.round(s) });
    }
  });
  const sp = (T.props || []).filter((p) => {
    if (/ramp|sign/.test(p.kind)) return false;
    const s = T.nearestS(p.x, p.y), q = T.pointAt(s);
    return Math.hypot(p.x - q.x, p.y - q.y) < half;
  }).map((p) => ({ kind: p.kind, x: Math.round(p.x), y: Math.round(p.y) }));
  return { id: tid, half, n: out.length, meshes: out.slice(0, 40), propsOnRoad: sp.slice(0, 20) };
}"""

RACE = """([tid, maxT]) => {
  const G = window.TOASTYKART;
  G.selectTrack(tid); G.resetRace(G.field); G.debug.startRaceNow();
  const T = G.track, p = G.field.player;
  G._playerAI = true; p._wantSC = false;
  const karts = G.field.karts;
  const rec = karts.map((k) => ({ id: k.id, lx: k.x, ly: k.y, still: 0, maxStill: 0, stillAt: null, minAlt: 1e9, nan: false, off: 0, n: 0, out: 0, spin: 0 }));
  let t = 0, lastLap = 0; const lapT = [], events = [];
  while (t < maxT && !p.finished) {
    G.debug.tick(0.25, false); t += 0.25;
    karts.forEach((k, i) => {
      const r = rec[i];
      if (!isFinite(k.x) || !isFinite(k.y) || !isFinite(k.speed)) r.nan = true;
      if (k.finished) return;
      r.n++;
      const moved = Math.hypot(k.x - r.lx, k.y - r.ly);
      r.lx = k.x; r.ly = k.y;
      if (moved < 1.5 && !(k.spinT > 0)) { r.still += 0.25; if (r.still > r.maxStill) { r.maxStill = r.still; r.stillAt = { x: Math.round(k.x), y: Math.round(k.y), t: +t.toFixed(1), s: Math.round(T.nearestS(k.x, k.y)) }; } } else r.still = 0;
      if ((k.alt || 0) < r.minAlt) r.minAlt = k.alt || 0;
      if (!T.onRoad(k.x, k.y) && (k.alt || 0) < 1) r.off++;
      if (k.x < -20 || k.y < -20 || k.x > T.size + 20 || k.y > T.size + 20) r.out++;
      if (k.spinT > 0) r.spin++;
    });
    if (p.laps !== lastLap) { lapT.push(+t.toFixed(1)); lastLap = p.laps; }
  }
  G._playerAI = false;
  const bad = rec.filter((r) => r.nan || r.maxStill > 3 || r.minAlt < -3 || r.out > 0).map((r) => ({ id: r.id, nan: r.nan, maxStill: r.maxStill, stillAt: r.stillAt, minAlt: +r.minAlt.toFixed(1), out: r.out }));
  return { tid, finished: p.finished, laps: p.laps, t, place: p.place, lapT, bad,
           karts: rec.map((r) => ({ id: r.id, off: +(r.off / Math.max(1, r.n)).toFixed(2), spin: r.spin, maxStill: r.maxStill })),
           finishedKarts: karts.filter((k) => k.finished).length };
}"""

CRASH = """([tid]) => {
  const G = window.TOASTYKART;
  G.selectTrack(tid); G.resetRace(G.field); G.debug.startRaceNow();
  const T = G.track, p = G.field.player, st = T.pointAt(0), keys = G.input.keys;
  p.x = st.x; p.y = st.y; p.ang = Math.atan2(st.dy, st.dx);
  const res = { tid, legs: [] };
  /* leg 1: floor it with no steering for 25 s; leg 2: hard left; leg 3: hard right; then reverse out */
  const legs = [["straight", 25, 0], ["left", 12, -1], ["right", 12, 1]];
  for (const [name, secs, dir] of legs) {
    keys.accel = true; keys.left = dir < 0; keys.right = dir > 0; keys.brake = false;
    let moved = 0, lx = p.x, ly = p.y, minAlt = 1e9, bad = false;
    for (let t = 0; t < secs; t += 0.25) {
      G.debug.tick(0.25, false);
      moved += Math.hypot(p.x - lx, p.y - ly); lx = p.x; ly = p.y;
      minAlt = Math.min(minAlt, p.alt || 0);
      if (!isFinite(p.x) || !isFinite(p.y)) bad = true;
    }
    res.legs.push({ name, moved: Math.round(moved), x: Math.round(p.x), y: Math.round(p.y), speed: Math.round(p.speed), minAlt: +minAlt.toFixed(1), onRoad: T.onRoad(p.x, p.y), bad });
  }
  /* recovery: release steering, brake/reverse 3 s, then full throttle straight for 4 s must move >40 units */
  keys.accel = false; keys.left = keys.right = false; keys.brake = true;
  G.debug.tick(3, false);
  keys.brake = false; keys.accel = true;
  const x0 = p.x, y0 = p.y;
  G.debug.tick(4, false);
  keys.accel = false;
  res.recover = { moved: Math.round(Math.hypot(p.x - x0, p.y - y0)), speed: Math.round(p.speed) };
  return res;
}"""

def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "scan"
    only = sys.argv[2:]
    errs = []
    with sync_playwright() as p:
        kw = dict(args=ARGS)
        if os.path.exists("/usr/local/bin/box-chrome"):
            kw["executable_path"] = "/usr/local/bin/box-chrome"
        b = p.chromium.launch(**kw)
        page = b.new_page(viewport={"width": 640, "height": 360})
        page.set_default_timeout(420000)
        page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None)
        page.goto((ROOT / "index.html").resolve().as_uri(), wait_until="load")
        page.wait_for_function("() => window.TOASTYKART && window.TOASTYKART.ready")
        cat = [t for t in page.evaluate("() => window.TOASTYKART.TRACK_CATALOG.map(t => t.id)") if not only or t in only]
        for tid in cat:
            if mode == "scan":
                print("SCAN", json.dumps(page.evaluate(SCAN, tid)), flush=True)
            elif mode == "race":
                print("RACE", json.dumps(page.evaluate(RACE, [tid, 420])), flush=True)
            elif mode == "crash":
                print("CRASH", json.dumps(page.evaluate(CRASH, [tid])), flush=True)
        print("ERRORS", json.dumps(errs[:12]))
        b.close()

main()
