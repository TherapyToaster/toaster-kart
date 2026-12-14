#!/usr/bin/env python3
"""Polish shots. Usage: polish_shots.py spec.json  (list of {name, tid, cam:[x,y,z], tgt:[x,y,z], tod?, w?, h?})
or  polish_shots.py ui   (title cards, toggles, finish + Grand Prix screens, showroom)
Shots go to /var/tmp/toaster-kart-review/polish/."""
import os, sys, json, base64
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path("/var/tmp/toaster-kart-review/polish"); OUT.mkdir(parents=True, exist_ok=True)
ARGS = ["--allow-file-access-from-files", "--ignore-gpu-blocklist", "--enable-webgl",
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]

def main():
    arg = sys.argv[1]
    errs = []
    with sync_playwright() as p:
        kw = dict(args=ARGS)
        if os.path.exists("/usr/local/bin/box-chrome"):
            kw["executable_path"] = "/usr/local/bin/box-chrome"
        b = p.chromium.launch(**kw)
        page = b.new_page(viewport={"width": 960, "height": 540})
        page.set_default_timeout(420000)
        page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        page.goto((ROOT / "index.html").resolve().as_uri(), wait_until="load")
        page.wait_for_function("() => window.TOASTYKART && window.TOASTYKART.ready")
        cdp = page.context.new_cdp_session(page)
        def pump(n=3):
            page.evaluate("(n) => { const G = window.TOASTYKART; for (let i = 0; i < n; i++) G.debug.pump(); }", n)
            page.wait_for_timeout(60)
        def shot(name):
            d = cdp.send("Page.captureScreenshot", {"format": "png", "fromSurface": True})
            f = OUT / (name + ".png"); f.write_bytes(base64.b64decode(d["data"])); print("wrote", f, flush=True)
        if arg == "ui":
            exec(open(Path(__file__).with_name("polish_ui_steps.py")).read(), {"page": page, "pump": pump, "shot": shot, "json": json})
        else:
            for s in json.loads(Path(arg).read_text()):
                page.evaluate("""(s) => { const G = window.TOASTYKART; G.selectTrack(s.tid); G.resetRace(G.field);
                  if (s.tod) G.setTimeOfDay(s.tod); G.debug.startRaceNow();
                  G._hideHud = true; G.freezeCam(s.cam, s.tgt); }""", s)
                pump(4); shot(s["name"])
        print("ERRORS", json.dumps(errs[:10]))
        b.close()
main()
