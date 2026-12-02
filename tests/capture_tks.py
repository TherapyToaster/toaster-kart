#!/usr/bin/env python3
"""TKS overhaul plates: title, showroom truck, chase shots on every track in the catalog.
Usage: TKS_TAG=before|after python3 tests/capture_tks.py [track ids...]"""
import os, sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
TAG = os.environ.get("TKS_TAG", "before")
QUERY = os.environ.get("TKS_QUERY", "")
OUT = ROOT / "review" / "tks"
OUT.mkdir(parents=True, exist_ok=True)
ARGS = ["--allow-file-access-from-files", "--ignore-gpu-blocklist", "--enable-webgl",
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]

def pump(page, n=2):
    page.evaluate("""(n) => { const G = window.TOASTYKART; for (let i = 0; i < n; i++) G.debug.pump(); }""", n)
    page.wait_for_timeout(40)

_CDP = {}
def shot(page, name):
    import base64
    path = OUT / f"{TAG}-{name}.png"
    cdp = _CDP.get("s") or page.context.new_cdp_session(page)
    _CDP["s"] = cdp
    data = cdp.send("Page.captureScreenshot", {"format": "png", "fromSurface": True})
    path.write_bytes(base64.b64decode(data["data"]))
    print("wrote", path.relative_to(ROOT), flush=True)

def race_at(page, tid, frac, drive=0.8, rivals=True):
    return page.evaluate("""([tid, frac, drive, rivals]) => {
      const G = window.TOASTYKART;
      G.selectTrack(tid); G.resetRace(G.field); G.debug.startRaceNow();
      const T = G.track, p = G.field.player;
      const s = frac * T.total, pt = T.pointAt(s);
      p.x = pt.x; p.y = pt.y; p.ang = Math.atan2(pt.dy, pt.dx);
      p.speed = 170; p.vx = Math.cos(p.ang) * 170; p.vy = Math.sin(p.ang) * 170;
      p.nextCheck = Math.floor(frac * (T.checks.length));
      G.field.karts.forEach((k, i) => {
        if (k === p) return;
        const q = T.pointAt(s + 60 + i * 34);
        const lane = (i % 2 ? 1 : -1) * 18;
        k.x = q.x - q.dy * lane; k.y = q.y + q.dx * lane; k.ang = Math.atan2(q.dy, q.dx);
        k.speed = 150; k.vx = Math.cos(k.ang) * 150; k.vy = Math.sin(k.ang) * 150;
        const m = G.kartMeshes && G.kartMeshes.get(k.id); if (m) m.visible = rivals;
      });
      if (G.snapChaseCam) G.snapChaseCam();
      G.debug.tick(drive, true);
      return { id: T.id, x: p.x, y: p.y, onRoad: T.onRoad(p.x, p.y) };
    }""", [tid, frac, drive, rivals])

def main():
    only = sys.argv[1:]
    with sync_playwright() as p:
        kw = dict(args=ARGS)
        if os.path.exists("/usr/local/bin/box-chrome"):
            kw["executable_path"] = "/usr/local/bin/box-chrome"
        b = p.chromium.launch(**kw)
        page = b.new_page(viewport={"width": 1280, "height": 720})
        page.set_default_timeout(240000)
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        page.goto((ROOT / "index.html").resolve().as_uri() + QUERY, wait_until="load")
        page.wait_for_timeout(3000)
        cat = page.evaluate("() => window.TOASTYKART.TRACK_CATALOG.map(t => t.id)")
        print("catalog", cat, flush=True)
        if not only or "title" in only:
            pump(page, 3); shot(page, "title")
            page.evaluate("() => window.TOASTYKART.debug.showroom()"); pump(page, 3); shot(page, "showroom")
        for tid in cat:
            if only and tid not in only:
                continue
            for i, frac in enumerate([float(x) for x in os.environ.get('TKS_FRACS','0.03,0.45').split(',')]):
                info = race_at(page, tid, frac)
                pump(page, 3)
                shot(page, f"{tid}-chase{i+1}")
                print(" ", info, flush=True)
        print("errors", errs[:8])
        b.close()

main()
