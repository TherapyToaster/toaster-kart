#!/usr/bin/env python3
"""Capture style2 / graffiti / rear compare plates and measure FPS."""
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"

CHROME_ARGS = [
    "--allow-file-access-from-files",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
]

def fit_cover(im, w, h):
    sc = max(w / im.width, h / im.height)
    im = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.Resampling.LANCZOS)
    x = (im.width - w) // 2
    y = (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))

def contain(im, w, h, bg=(20, 16, 18)):
    sc = min(w / im.width, h / im.height)
    im = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", (w, h), bg)
    canvas.paste(im, ((w - im.width) // 2, (h - im.height) // 2))
    return canvas

def font(sz=18):
    try:
        return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", sz)
    except Exception:
        return ImageFont.load_default()

def side_by_side(ref_path, game_path, out_path, left_label, right_label, ref_crop=None, size=(640, 360)):
    cw, ch = size
    canvas = Image.new("RGB", (cw * 2 + 24, ch + 48), (12, 10, 16))
    draw = ImageDraw.Draw(canvas)
    refim = Image.open(ref_path).convert("RGB")
    if ref_crop:
        rw, rh = refim.size
        refim = refim.crop((int(rw * ref_crop[0]), int(rh * ref_crop[1]), int(rw * ref_crop[2]), int(rh * ref_crop[3])))
    gameim = Image.open(game_path).convert("RGB")
    canvas.paste(contain(refim, cw, ch), (8, 36))
    canvas.paste(contain(gameim, cw, ch, (24, 20, 22)), (16 + cw, 36))
    f = font(18)
    draw.text((12, 10), left_label, fill=(255, 212, 0), font=f)
    draw.text((16 + cw + 8, 10), right_label, fill=(255, 212, 0), font=f)
    canvas.save(out_path, "PNG")
    print("wrote", out_path, out_path.stat().st_size)

def measure_fps(page, quality):
    return page.evaluate(
        """(q) => new Promise((resolve) => {
          const G = window.TOASTYKART;
          if (G.setQuality) G.setQuality(q);
          G.selectTrack("suburb");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          if (G.thawCam) G.thawCam();
          if (G.setCamMode) G.setCamMode("chase");
          const p = G.field.player;
          p.speed = 170;
          let n = 0;
          const orig = G.renderPost || G.renderFrame;
          const hook = function () { n++; return orig.apply(this, arguments); };
          if (G.renderPost) G.renderPost = hook;
          else G.renderFrame = hook;
          const t0 = performance.now();
          setTimeout(() => {
            if (G.renderPost) G.renderPost = orig;
            else G.renderFrame = orig;
            const ms = performance.now() - t0;
            resolve({ quality: G.quality, frames: n, ms, fps: n / (ms / 1000) });
          }, 3000);
        })""",
        quality,
    )

def main():
    url = INDEX.resolve().as_uri()
    with sync_playwright() as p:
        launch = dict(args=CHROME_ARGS)
        if os.path.exists("/usr/local/bin/box-chrome"):
            launch["executable_path"] = "/usr/local/bin/box-chrome"
        browser = p.chromium.launch(**launch)
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        logs = []
        page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
        page.goto(url, wait_until="load")
        page.wait_for_timeout(2800)
        ready = page.evaluate("() => !!(window.TOASTYKART && window.TOASTYKART.ready && window.THREE)")
        print("boot", ready, "errors", logs)

        # Title
        page.screenshot(path=str(ROOT / "shot-title.png"), full_page=False)
        print("wrote shot-title.png")

        # Race, Monday Errands — same staging as official playtest
        page.evaluate("""() => {
          const G = window.TOASTYKART, T = G.track, p = G.field.player;
          G.selectTrack("suburb");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          const start = T.pointAt(0);
          p.x = start.x; p.y = start.y;
          p.ang = Math.atan2(start.dy, start.dx);
          p.speed = 170;
          G.field.karts.forEach(function (k, i) {
            if (k === p) return;
            const a = T.pointAt((70 + i * 50) % T.total);
            k.x = a.x; k.y = a.y;
            k.ang = Math.atan2(a.dy, a.dx);
            k.speed = 140;
          });
          G.ohYeahT = 0; G.shakeT = 0;
          if (G.snapChaseCam) G.snapChaseCam();
        }""")
        page.keyboard.down("ArrowUp")
        page.wait_for_timeout(900)
        page.evaluate("() => { const G = window.TOASTYKART; G.ohYeahT = 0; G.shakeT = 0; }")
        page.wait_for_timeout(60)
        page.screenshot(path=str(ROOT / "shot-race.png"), full_page=False)
        print("wrote shot-race.png")

        # Glitch burst on the same chase view
        page.evaluate("() => { const G = window.TOASTYKART; if (G.pulseGlitch) G.pulseGlitch(1.0, 1.2); }")
        page.wait_for_timeout(80)
        page.screenshot(path=str(ROOT / "shot-glitch.png"), full_page=False)
        print("wrote shot-glitch.png")
        page.keyboard.up("ArrowUp")

        # Graffiti wall
        page.evaluate("() => { const G = window.TOASTYKART; G.selectTrack('suburb'); G.resetRace(G.field); G.debug.frameGraffiti(); }")
        page.wait_for_timeout(280)
        page.screenshot(path=str(ROOT / "shot-graffiti.png"), full_page=False)
        print("wrote shot-graffiti.png")
        page.evaluate("() => window.TOASTYKART.debug.restoreAfterCompare()")

        # Style2 side compare
        page.evaluate("() => { const G = window.TOASTYKART; G.selectTrack('suburb'); G.resetRace(G.field); G.debug.showroom(); G.debug.frameStyle2Compare(); }")
        page.wait_for_timeout(250)
        style_game = ROOT / "_tmp-style2-game.png"
        page.screenshot(path=str(style_game), full_page=False)
        side_by_side(
            ROOT / "ref" / "style2-ref.png",
            style_game,
            ROOT / "compare-style2.png",
            "REF  style2 poster",
            "IN-GAME  side view",
            ref_crop=(0.0, 0.18, 1.0, 0.82),
        )
        page.evaluate("() => window.TOASTYKART.debug.restoreAfterCompare()")

        # Rear compare vs photo
        page.evaluate("() => { const G = window.TOASTYKART; G.selectTrack('suburb'); G.resetRace(G.field); G.debug.frameRearCompare(); }")
        page.wait_for_timeout(250)
        rear_game = ROOT / "_tmp-rear-game.png"
        page.screenshot(path=str(rear_game), full_page=False)
        page.screenshot(path=str(ROOT / "shot-rear.png"), full_page=False)
        side_by_side(
            ROOT / "ref" / "rear-ref.jpg",
            rear_game,
            ROOT / "compare-rear.png",
            "REF  Coty's truck rear",
            "IN-GAME  chase rear",
            ref_crop=(0.08, 0.32, 0.92, 0.88),
        )
        page.evaluate("() => window.TOASTYKART.debug.restoreAfterCompare()")

        # Skullz Graveyard race
        page.evaluate("""() => {
          const G = window.TOASTYKART, T = G.track, p = G.field.player;
          G.selectTrack("graveyard");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          const s = T.nearestS(p.x, p.y);
          const pt = T.pointAt(s);
          p.x = pt.x; p.y = pt.y;
          p.ang = Math.atan2(pt.dy, pt.dx);
          p.speed = Math.max(p.speed, 170);
          G.field.karts.forEach(function (k, i) {
            if (k === p) return;
            const a = T.pointAt((s + 70 + i * 50) % T.total);
            k.x = a.x; k.y = a.y;
            k.ang = Math.atan2(a.dy, a.dx);
            k.speed = 140;
          });
          G.ohYeahT = 0; G.shakeT = 0;
          if (G.snapChaseCam) G.snapChaseCam();
        }""")
        page.keyboard.down("ArrowUp")
        page.wait_for_timeout(900)
        page.evaluate("() => { const G = window.TOASTYKART; G.ohYeahT = 0; G.shakeT = 0; }")
        page.wait_for_timeout(60)
        page.screenshot(path=str(ROOT / "shot-graveyard.png"), full_page=False)
        print("wrote shot-graveyard.png")
        page.keyboard.up("ArrowUp")

        # FPS high then low
        fps_high = measure_fps(page, "high")
        print("fps high", fps_high)
        fps_low = measure_fps(page, "low")
        print("fps low", fps_low)
        (ROOT / "fps-overhaul.json").write_text(__import__("json").dumps({"high": fps_high, "low": fps_low}, indent=2))

        page.close()
        browser.close()

if __name__ == "__main__":
    main()
