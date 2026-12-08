#!/usr/bin/env python3
"""TKS3 review plates: showroom, every track from the race camera, a night shot,
and a drift/boost action shot. Clean frames: no item banners, a believable race
clock, truck on the lane (the racing AI steers into position).
Usage: TKS_TAG=before|after python3 tests/capture_tks3.py [names...]  -> review/tks3/"""
import os, sys, base64
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "review" / "tks3"
OUT.mkdir(parents=True, exist_ok=True)
TAG = os.environ.get("TKS_TAG", "after")
QUERY = os.environ.get("TKS_QUERY", "")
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
    path = OUT / f"{TAG}-{name}.png"
    path.write_bytes(base64.b64decode(data["data"]))
    print("wrote", path.relative_to(ROOT), flush=True)

RACE_AT = """([tid, frac, drive, tod, clock]) => {
  const G = window.TOASTYKART;
  if (G.track && G.track._isBoostBak) { G.track.isBoost = G.track._isBoostBak; G.track._isBoostBak = null; }
  G.selectTrack(tid); G.resetRace(G.field); G.debug.startRaceNow();
  if (G.track && G.track._isBoostBak) { G.track.isBoost = G.track._isBoostBak; G.track._isBoostBak = null; }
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
  G._playerAI = true;
  if (G.snapChaseCam) G.snapChaseCam();
  for (let t = 0; t < drive; t += 0.1) { p.item = null; p.boostT = 0; G.debug.tick(0.1, false); }
  G._playerAI = false;
  p.item = null; p.boostT = 0; p.drifting = false; p.driftTime = 0; p.driftTier = 0;
  /* capture only: no boost pads during the settle frames (they pop a BOOST banner) */
  T._isBoostBak = T.isBoost; T.isBoost = () => false;
  if (G.flashT != null) G.flashT = 0;
  G.race.timer = clock;
  if (G.snapChaseCam) G.snapChaseCam();
  return { id: T.id, x: Math.round(p.x), y: Math.round(p.y), onRoad: T.onRoad(p.x, p.y), tod: G.timeOfDay };
}"""

DRIFT = """([tid, frac, clock, lat, hold]) => {
  const G = window.TOASTYKART;
  if (G.track && G.track._isBoostBak) { G.track.isBoost = G.track._isBoostBak; G.track._isBoostBak = null; }
  G.selectTrack(tid); G.resetRace(G.field); G.debug.startRaceNow();
  const T = G.track, p = G.field.player;
  T._isBoostBak = T.isBoost; T.isBoost = () => false;
  const s = frac * T.total, pt = T.pointAt(s);
  p.x = pt.x - pt.dy * lat; p.y = pt.y + pt.dx * lat; p.ang = Math.atan2(pt.dy, pt.dx);
  p.speed = 200; p.vx = Math.cos(p.ang) * 200; p.vy = Math.sin(p.ang) * 200;
  p.nextCheck = Math.floor(frac * T.checks.length);
  G.field.karts.forEach((k, i) => {
    if (k === p) return;
    const q = T.pointAt(s + 120 + i * 40), lane = (i % 2 ? 1 : -1) * 18;
    k.x = q.x - q.dy * lane; k.y = q.y + q.dx * lane; k.ang = Math.atan2(q.dy, q.dx);
    k.speed = 150; k.vx = Math.cos(k.ang) * 150; k.vy = Math.sin(k.ang) * 150;
  });
  if (G.snapChaseCam) G.snapChaseCam();
  const keys = G.input.keys;
  /* hold a left drift long enough for SUPER sparks, then show it mid-drift */
  keys.accel = true; keys.drift = true; keys.left = true;
  for (let t = 0; t < hold; t += 0.05) { p.item = null; G.debug.tick(0.05, false); }
  const tier = p.driftTier, drifting = p.drifting;
  /* keys stay held through the settle frames so the drift is still live in the photo */
  G.race.timer = clock;
  return { tier, drifting, onRoad: T.onRoad(p.x, p.y) };
}"""

PLAN = [
    ("suburb", "suburb", 0.06, None, 41.3),
    ("surfcity", "surfcity", 0.12, None, 52.8),
    ("graveyard", "graveyard", 0.10, None, 38.6),
    ("town", "town", 0.03, None, 44.1),
    ("prizefloor", "prizefloor", 0.06, None, 47.9),
    ("night-suburb", "suburb", 0.06, "night", 63.2),
    ("billboard", "graveyard", 0.112, None, 40.2),
]

def main():
    only = sys.argv[1:]
    want = lambda n: not only or n in only
    with sync_playwright() as p:
        kw = dict(args=ARGS)
        if os.path.exists("/usr/local/bin/box-chrome"):
            kw["executable_path"] = "/usr/local/bin/box-chrome"
        b = p.chromium.launch(**kw)
        page = b.new_page(viewport={"width": 1280, "height": 720})
        page.set_default_timeout(900000)
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        html = Path(os.environ.get("TKS_HTML") or (ROOT / "index.html"))
        page.goto(html.resolve().as_uri() + QUERY, wait_until="load")
        page.wait_for_function("() => window.TOASTYKART && window.TOASTYKART.ready", timeout=900000)
        page.wait_for_timeout(1500)
        if want("showroom"):
            page.evaluate("() => { const G = window.TOASTYKART; G.selectTrack('suburb'); G.debug.showroom(); }")
            pump(page, 4); shot(page, "showroom")
        for name, tid, frac, tod, clock in PLAN:
            if not want(name):
                continue
            info = page.evaluate(RACE_AT, [tid, frac, 1.2, tod, clock])
            pump(page, 4); shot(page, name)
            print(" ", name, info, flush=True)
            if tod:
                page.evaluate("() => window.TOASTYKART.setTimeOfDay('day')")
        if want("drift"):
            print("  drift: setting up", flush=True)
            lat = float(os.environ.get("TKS_DRIFT_LAT", "-18"))
            info = page.evaluate(DRIFT, ["suburb", 0.17, 29.4, lat, 0.8])
            # action plates are HUD-free: the drift meter and boost banner are overlays
            page.evaluate("() => { window.TOASTYKART._hideHud = true; }")
            pump(page, 2); shot(page, "drift")
            print("  drift", info, flush=True)
            info = page.evaluate("""() => { const G = window.TOASTYKART, k = G.input.keys, p = G.field.player;
              k.drift = false; k.left = false;
              for (let t = 0; t < 0.15; t += 0.05) G.debug.tick(0.05, false);
              return { boostT: p.boostT, kind: p.boostKind }; }""")
            pump(page, 2); shot(page, "boost")
            page.evaluate("() => { const G = window.TOASTYKART, k = G.input.keys; k.accel = k.drift = k.left = false; G._hideHud = false; }")
            print("  boost", info, flush=True)
        print("errors", errs[:8])
        b.close()

main()
