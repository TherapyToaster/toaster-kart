#!/usr/bin/env python3
"""Toaster Tide Run review plates -> review/tide-*.png"""
import os, functools
from pathlib import Path
from playwright.sync_api import sync_playwright
print = functools.partial(print, flush=True)

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "review"
OUT.mkdir(exist_ok=True)
ARGS = ["--allow-file-access-from-files", "--ignore-gpu-blocklist", "--enable-webgl",
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]

def main():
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
        print("catalog", page.evaluate("() => (window.TOASTYKART.TRACK_CATALOG || []).map(t => t.id)"))
        if errs:
            print("boot errors", errs)

        def snap(name):
            page.evaluate("() => { const G = window.TOASTYKART; G.ohYeahT = 0; G.shakeT = 0; }")
            page.wait_for_timeout(150)
            d = OUT / f"tide-{name}.png"
            page.screenshot(path=str(d))
            print("wrote", d)

        # Title track picker with Tide Run selected (studio cam, not the close showroom)
        page.evaluate("""() => {
          const G = window.TOASTYKART;
          if (G.selectTrack) G.selectTrack("surfcity");
          if (G.debug && G.debug.showroom) G.debug.showroom();
          if (G.thawCam) G.thawCam();
          if (G.setCamMode) G.setCamMode("studio");
          if (G.setDriverPose) G.setDriverPose("lounge");
        }""")
        page.wait_for_timeout(500)
        snap("title")

        for which in ("climb", "crest", "island", "shortcut", "pier", "mainland"):
            info = page.evaluate("(w) => window.TOASTYKART.frameTide(w)", which)
            print(which, info)
            page.evaluate("() => { const G = window.TOASTYKART; if (G.debug) G.debug.tick(0.15, true); if (G.snapChaseCam && w !== 'pier') G.snapChaseCam(); }".replace("w !==", f"'{which}' !=="))
            snap(which)

        if errs:
            print("errors", errs)
        b.close()

if __name__ == "__main__":
    main()
