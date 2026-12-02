#!/usr/bin/env python3
"""TKS2 review plates: showroom, rival lineup + standings, Town x2, Prize Floor x2 (truck on lane), night.
Usage: python3 tests/capture_tks2.py [names...]  -> review/tks2/*.png"""
import os, sys, base64
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "review" / "tks2"
OUT.mkdir(parents=True, exist_ok=True)
QUERY = os.environ.get("TKS_QUERY", "")
PREFIX = os.environ.get("TKS_PREFIX", "")
ARGS = ["--allow-file-access-from-files", "--ignore-gpu-blocklist", "--enable-webgl",
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
_CDP = {}

def pump(page, n=3):
    page.evaluate("(n) => { const G = window.TOASTYKART; for (let i = 0; i < n; i++) G.debug.pump(); }", n)
    page.wait_for_timeout(40)

def shot(page, name):
    cdp = _CDP.get("s") or page.context.new_cdp_session(page)
    _CDP["s"] = cdp
    data = cdp.send("Page.captureScreenshot", {"format": "png", "fromSurface": True})
    path = OUT / f"{PREFIX}{name}.png"
    path.write_bytes(base64.b64decode(data["data"]))
    print("wrote", path.relative_to(ROOT), flush=True)

RACE_AT = """([tid, frac, drive, tod]) => {
  const G = window.TOASTYKART;
  G.selectTrack(tid); G.resetRace(G.field); G.debug.startRaceNow();
  if (tod && G.setTimeOfDay) G.setTimeOfDay(tod);
  const T = G.track, p = G.field.player;
  const s = frac * T.total, pt = T.pointAt(s);
  p.x = pt.x; p.y = pt.y; p.ang = Math.atan2(pt.dy, pt.dx);
  p.speed = 150; p.vx = Math.cos(p.ang) * 150; p.vy = Math.sin(p.ang) * 150;
  p.nextCheck = Math.floor(frac * T.checks.length);
  G.field.karts.forEach((k, i) => {
    if (k === p) return;
    const q = T.pointAt(s + 70 + i * 36), lane = (i % 2 ? 1 : -1) * 16;
    k.x = q.x - q.dy * lane; k.y = q.y + q.dx * lane; k.ang = Math.atan2(q.dy, q.dx);
    k.speed = 140; k.vx = Math.cos(k.ang) * 140; k.vy = Math.sin(k.ang) * 140;
    k.nextCheck = p.nextCheck;
  });
  /* the racing AI steers the player so the truck stays on the lane */
  G._playerAI = true;
  if (G.snapChaseCam) G.snapChaseCam();
  for (let t = 0; t < drive; t += 0.1) { p.item = null; G.debug.tick(0.1, false); }
  p.item = null;
  G._playerAI = false;
  if (G.snapChaseCam) G.snapChaseCam();
  return { id: T.id, x: Math.round(p.x), y: Math.round(p.y), onRoad: T.onRoad(p.x, p.y), tod: G.timeOfDay };
}"""

def main():
    only = sys.argv[1:]
    want = lambda n: not only or n in only
    with sync_playwright() as p:
        kw = dict(args=ARGS)
        if os.path.exists("/usr/local/bin/box-chrome"):
            kw["executable_path"] = "/usr/local/bin/box-chrome"
        b = p.chromium.launch(**kw)
        page = b.new_page(viewport={"width": 1280, "height": 720})
        page.set_default_timeout(600000)
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        page.goto((ROOT / "index.html").resolve().as_uri() + QUERY, wait_until="load")
        page.wait_for_function("() => window.TOASTYKART && window.TOASTYKART.ready", timeout=600000)
        page.wait_for_timeout(1500)
        if want("showroom"):
            page.evaluate("() => window.TOASTYKART.debug.showroom()"); pump(page, 4); shot(page, "showroom")
        if want("lineup"):
            page.evaluate("() => { const G = window.TOASTYKART; G.selectTrack('suburb'); G.resetRace(G.field); G.debug.lineup(); if (G.setCamMode) G.setCamMode('lineup'); }")
            pump(page, 4); shot(page, "rivals-lineup")
        if want("standings"):
            names = page.evaluate("""() => { const G = window.TOASTYKART;
              G.selectTrack('town'); G.resetRace(G.field); G.debug.startRaceNow();
              const order = ['crumbcruiser', 'player', 'jamhaulerR', 'trig', 'jamhaulerB', 'blankey', 'fat'];
              G.field.karts.forEach(k => { const id = k.isPlayer ? 'player' : k.id; k.place = order.indexOf(id) + 1; k.finished = true; });
              G.debug.setPhase('finish');
              return G.field.karts.map(k => k.name); }""")
            print("names", names)
            pump(page, 4); shot(page, "standings")
        plan = [("town-1", "town", 0.03, None), ("town-2", "town", 0.66, None),
                ("prizefloor-1", "prizefloor", 0.06, None), ("prizefloor-2", "prizefloor", 0.52, None),
                ("night-suburb", "suburb", 0.06, "night")]
        for name, tid, frac, tod in plan:
            if not want(name):
                continue
            info = page.evaluate(RACE_AT, [tid, frac, 1.2, tod])
            pump(page, 4); shot(page, name)
            print(" ", name, info, flush=True)
            if tod:
                page.evaluate("() => { const G = window.TOASTYKART; G.setTimeOfDay('day'); }")
        print("errors", errs[:8])
        b.close()

main()
