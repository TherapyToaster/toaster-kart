#!/usr/bin/env python3
"""Cartoon/cel overhaul review plates -> review/<prefix>-*.png"""
import os, sys, json, functools
from pathlib import Path
from playwright.sync_api import sync_playwright
print = functools.partial(print, flush=True)

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "review"
OUT.mkdir(exist_ok=True)
ARGS = ["--allow-file-access-from-files", "--ignore-gpu-blocklist", "--enable-webgl",
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]

PLACE = """(o) => {
  const G = window.TOASTYKART;
  G.selectTrack(o.track); G.resetRace(G.field); G.debug.startRaceNow();
  if (G.thawCam) G.thawCam(); if (G.setCamMode) G.setCamMode("chase");
  const T = G.track, p = G.field.player;
  let s = o.s;
  if (o.roof && T.roofs && T.roofs[0]) s = T.nearestS(T.roofs[0].x, T.roofs[0].y) - 10;
  const pt = T.pointAt(((s % T.total) + T.total) % T.total);
  p.x = pt.x; p.y = pt.y; p.ang = Math.atan2(pt.dy, pt.dx);
  p.speed = o.speed; p.vx = Math.cos(p.ang) * o.speed; p.vy = Math.sin(p.ang) * o.speed;
  p.alt = 0; p.vz = 0; p.boostT = 0; p.spinT = 0;
  let n = 0;
  G.field.karts.forEach(function (k) {
    if (k === p) return; n += 1;
    if (!o.rivals) { k.x = 60; k.y = 60; k.speed = 0; const m = G.kartMeshes && G.kartMeshes.get(k.id); if (m) m.visible = false; return; }
    const a = T.pointAt((s + 70 + n * 34) % T.total);
    const len = Math.hypot(a.dx, a.dy) || 1;
    const side = (n % 2 ? -1 : 1) * (6 + (n % 3) * 4);
    k.x = a.x - (a.dy / len) * side; k.y = a.y + (a.dx / len) * side;
    k.ang = Math.atan2(a.dy, a.dx); k.speed = 120;
  });
  G.ohYeahT = 0; G.shakeT = 0;
  if (G.snapChaseCam) G.snapChaseCam();
  return { s: s };
}"""

def main():
    prefix = sys.argv[1] if len(sys.argv) > 1 else "toon"
    only = set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None
    url = (ROOT / "index.html").resolve().as_uri()
    with sync_playwright() as pw:
        launch = dict(args=ARGS)
        if os.path.exists("/usr/local/bin/box-chrome"):
            launch["executable_path"] = "/usr/local/bin/box-chrome"
        b = pw.chromium.launch(**launch)
        page = b.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.goto(url, wait_until="load")
        page.wait_for_timeout(3500)
        print("boot", page.evaluate("() => !!(window.TOASTYKART && window.TOASTYKART.ready)"))

        def want(n): return only is None or n in only
        def snap(n):
            page.evaluate("() => { const G = window.TOASTYKART; G.ohYeahT = 0; G.shakeT = 0; G.glitchT = 0; }")
            page.wait_for_timeout(120)
            d = OUT / f"{prefix}-{n}.png"
            page.screenshot(path=str(d))
            print("wrote", d)

        if want("title"):
            page.wait_for_timeout(300)
            snap("title")
        if want("errands"):
            page.evaluate(PLACE, {"track": "suburb", "s": 80, "speed": 150, "rivals": True})
            page.evaluate("() => { window.TOASTYKART.debug.tick(0.3, true); window.TOASTYKART.snapChaseCam(); }")
            snap("errands")
        if want("drift"):
            page.evaluate(PLACE, {"track": "suburb", "s": 1480, "speed": 170, "rivals": False})
            page.keyboard.down("ArrowUp"); page.keyboard.down("ArrowLeft"); page.keyboard.down("Space")
            print("drift", page.evaluate("() => { const G = window.TOASTYKART; G.debug.tick(1.0, true); const p = G.field.player; return { d: p.drifting, t: p.driftTime, tier: p.driftTier }; }"))
            snap("drift")
            page.keyboard.up("Space"); page.keyboard.up("ArrowLeft"); page.keyboard.up("ArrowUp")
        if want("underpass"):
            page.evaluate(PLACE, {"track": "suburb", "s": 0, "speed": 90, "rivals": False, "roof": True})
            page.evaluate("() => { window.TOASTYKART.debug.tick(0.05, false); window.TOASTYKART.snapChaseCam(); }")
            snap("underpass")
        # day -> sunset cycle, driven by real race progress (laps + checkpoint fraction)
        for name, lap, frac in (("errands-day", 0, 0.08), ("errands-mid", 1, 0.12), ("errands-sunset", 2, 0.30)):
            if not want(name): continue
            page.evaluate(PLACE, {"track": "suburb", "s": 80, "speed": 150, "rivals": True})
            info = page.evaluate("""(o) => {
              const G = window.TOASTYKART, T = G.track, p = G.field.player, n = T.checks.length;
              const idx = Math.max(1, Math.round(o.frac * n));
              const c = T.checks[idx], s = T.nearestS(c.x, c.y) + 40;
              const pt = T.pointAt(s % T.total);
              p.x = pt.x; p.y = pt.y; p.ang = Math.atan2(pt.dy, pt.dx);
              p.vx = Math.cos(p.ang) * 150; p.vy = Math.sin(p.ang) * 150; p.speed = 150;
              p.laps = o.lap; p.nextCheck = o.lap * n + idx + 1;
              let j = 0;
              G.field.karts.forEach((k) => { if (k === p) return; j += 1;
                const a = T.pointAt((s + 60 + j * 30) % T.total), L = Math.hypot(a.dx, a.dy) || 1, side = (j % 2 ? -1 : 1) * (6 + (j % 3) * 4);
                k.x = a.x - (a.dy / L) * side; k.y = a.y + (a.dx / L) * side; k.ang = Math.atan2(a.dy, a.dx); k.speed = 120;
                k.laps = o.lap; k.nextCheck = p.nextCheck; });
              G._skySnap = true;
              G.debug.tick(0.4, true);
              G.snapChaseCam();
              G.celSkyTick(G.field, "race");
              return { laps: p.laps, nextCheck: p.nextCheck, n: n };
            }""", {"lap": lap, "frac": frac})
            page.wait_for_timeout(250)
            print(name, info, "skyT", page.evaluate("() => +window.TOASTYKART._skyT.toFixed(3)"))
            snap(name)
            page.evaluate("() => { window.TOASTYKART._skySnap = false; }")
        if want("graveyard"):
            page.evaluate(PLACE, {"track": "graveyard", "s": 60, "speed": 150, "rivals": True})
            page.evaluate("() => { window.TOASTYKART.debug.tick(0.3, true); window.TOASTYKART.snapChaseCam(); }")
            snap("graveyard")
        for name, yaw, dist, hgt in (("truck-rear34", 2.45, 34, 9.5), ("truck-front34", 0.75, 34, 8.5)):
            if not want(name): continue
            page.evaluate(PLACE, {"track": "suburb", "s": 240, "speed": 0, "rivals": False})
            page.evaluate("""(o) => {
              const G = window.TOASTYKART, p = G.field.player;
              p.speed = 0; p.vx = 0; p.vy = 0;
              G.debug.tick(0.05, false);
              const a = p.ang + o.yaw;
              G.freezeCam([p.x + Math.cos(a) * o.dist, o.h, p.y + Math.sin(a) * o.dist], [p.x, 4.2, p.y]);
              G._hideHud = true;
            }""", {"yaw": yaw, "dist": dist, "h": hgt})
            snap(name)
            page.evaluate("() => { const G = window.TOASTYKART; G._hideHud = false; if (G.thawCam) G.thawCam(); }")
        if errs: print("ERRS", errs[:6])
        b.close()

if __name__ == "__main__":
    main()
