#!/usr/bin/env python3
"""Stage-1 truck rebuild: studio comparison plates in review/."""
import base64
import os
import sys
from pathlib import Path
from io import BytesIO

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
REVIEW = ROOT / "review"
REF = ROOT / "ref"
REVIEW.mkdir(exist_ok=True)

CHROME_ARGS = [
    "--allow-file-access-from-files",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
]

def font(sz=20):
    try:
        return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", sz)
    except Exception:
        return ImageFont.load_default()

def decode_data_url(url):
    if not url or not url.startswith("data:"):
        raise ValueError("bad data url: " + repr(url)[:80])
    header, b64 = url.split(",", 1)
    return Image.open(BytesIO(base64.b64decode(b64))).convert("RGB")

def contain(im, w, h, bg=(20, 18, 22)):
    sc = min(w / im.width, h / im.height)
    im = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", (w, h), bg)
    canvas.paste(im, ((w - im.width) // 2, (h - im.height) // 2))
    return canvas

def crop_truck_focus(im, box_frac):
    """box_frac = (left, top, right, bottom) as fractions."""
    w, h = im.size
    return im.crop((int(w * box_frac[0]), int(h * box_frac[1]),
                    int(w * box_frac[2]), int(h * box_frac[3])))

def side_by_side(ref_im, game_im, out_path, left_label, right_label, size=(720, 900)):
    cw, ch = size
    canvas = Image.new("RGB", (cw * 2 + 28, ch + 56), (14, 12, 16))
    draw = ImageDraw.Draw(canvas)
    canvas.paste(contain(ref_im, cw, ch, (18, 16, 20)), (8, 44))
    canvas.paste(contain(game_im, cw, ch, (184, 196, 208)), (16 + cw, 44))
    f = font(22)
    draw.text((14, 10), left_label, fill=(255, 212, 0), font=f)
    draw.text((20 + cw, 10), right_label, fill=(255, 212, 0), font=f)
    canvas.save(out_path, "PNG")
    print("wrote", out_path, out_path.stat().st_size)

def render_view(page, view, w, h):
    url = page.evaluate(
        """([v, w, h]) => {
          const G = window.TOASTYKART;
          if (!G || !G.renderTruckStudio) return 'missing';
          try { return G.renderTruckStudio({ view: v, w: w, h: h }); }
          catch (e) { return 'error:' + (e && e.stack ? e.stack : e); }
        }""",
        [view, w, h],
    )
    if not url or url == "missing" or (isinstance(url, str) and url.startswith("error:")):
        raise RuntimeError(f"studio render failed for {view}: {url}")
    return decode_data_url(url)

def main():
    url = INDEX.resolve().as_uri()
    with sync_playwright() as p:
        launch = dict(args=CHROME_ARGS)
        if os.path.exists("/usr/local/bin/box-chrome"):
            launch["executable_path"] = "/usr/local/bin/box-chrome"
        browser = p.chromium.launch(**launch)
        page = browser.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        logs = []
        page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
        page.on("console", lambda m: logs.append(f"console:{m.type}:{m.text}") if m.type in ("error", "warning") else None)
        page.goto(url, wait_until="load")
        page.wait_for_timeout(3200)
        ready = page.evaluate("() => !!(window.TOASTYKART && window.TOASTYKART.ready && window.THREE && window.TOASTYKART.renderTruckStudio && window.TOASTYKART.mats)")
        dims = page.evaluate("""() => {
          const G = window.TOASTYKART;
          try {
            const t = G.buildCyberToaster(G.mats);
            const d = t.userData.truckDims || null;
            const nMesh = {n:0};
            t.traverse(o => { if (o.isMesh) nMesh.n++; });
            return { ready: true, dims: d, meshes: nMesh.n };
          } catch (e) { return { error: String(e && e.stack || e) }; }
        }""")
        print("boot", ready, "dims", dims, "errors", logs[-8:])

        # Title screen with the new truck (must be at boot, studio cam + title HUD)
        page.screenshot(path=str(ROOT / "shot-title.png"), full_page=False)
        print("wrote shot-title.png")
        if not ready:
            print("NOT READY", logs)
            sys.exit(1)
        if isinstance(dims, dict) and dims.get("error"):
            print("BUILD ERROR", dims["error"])
            sys.exit(1)

        # Studio views
        rear = render_view(page, "rear34", 1280, 1600)
        rear.save(REVIEW / "truck-rear34.png", "PNG")
        print("wrote truck-rear34.png", rear.size)

        front = render_view(page, "front34", 1280, 1600)
        front.save(REVIEW / "truck-front34.png", "PNG")
        print("wrote truck-front34.png", front.size)

        side = render_view(page, "side", 1600, 900)
        side.save(REVIEW / "truck-side.png", "PNG")
        print("wrote truck-side.png", side.size)

        tt = render_view(page, "turntable", 1920, 1280)
        tt.save(REVIEW / "truck-turntable.png", "PNG")
        print("wrote truck-turntable.png", tt.size)

        # Comparisons
        ref_rear = Image.open(REF / "coty-truck-rear.jpg").convert("RGB")
        # Crop the photo to the truck (skip most of the sky / palms)
        ref_rear_c = crop_truck_focus(ref_rear, (0.0, 0.28, 1.0, 0.95))
        side_by_side(ref_rear_c, rear, REVIEW / "compare-rear34.png",
                     "REF  Coty's truck, rear 3/4", "IN-ENGINE  same angle",
                     size=(700, 880))

        ref_front = Image.open(REF / "coty-truck-night.jpg").convert("RGB")
        ref_front_c = crop_truck_focus(ref_front, (0.0, 0.18, 0.78, 0.72))
        side_by_side(ref_front_c, front, REVIEW / "compare-front34.png",
                     "REF  Coty's truck, front 3/4 (night)", "IN-ENGINE  daylight, same angle",
                     size=(700, 780))

        ref_side = Image.open(REF / "style2-ref.png").convert("RGB")
        ref_side_c = crop_truck_focus(ref_side, (0.02, 0.36, 0.98, 0.82))
        side_by_side(ref_side_c, side, REVIEW / "compare-side.png",
                     "REF  style2 poster, side profile", "IN-ENGINE  side profile",
                     size=(900, 520))

        # Chase camera, actual in-race view
        page.evaluate("""() => {
          const G = window.TOASTYKART, T = G.track, p = G.field.player;
          G.selectTrack("suburb");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          const start = T.pointAt(0);
          p.x = start.x; p.y = start.y;
          p.ang = Math.atan2(start.dy, start.dx);
          p.speed = 160;
          G.field.karts.forEach(function (k) {
            if (k !== p) k.visible = false;
          });
          if (G.kartMeshes) {
            G.kartMeshes.forEach(function (m, id) { m.visible = (id === "toasty"); });
          }
          G.ohYeahT = 0; G.shakeT = 0;
          if (G.snapChaseCam) G.snapChaseCam();
          const hud = document.getElementById("hud");
          if (hud) hud.style.display = "none";
        }""")
        page.keyboard.down("ArrowUp")
        page.wait_for_timeout(700)
        page.evaluate("() => { const G = window.TOASTYKART; const p = G.field.player; G.ohYeahT = 0; G.shakeT = 0; if (p) { p.boostT = 0; p.boostKind = null; } if (G.snapChaseCam) G.snapChaseCam(); }")
        page.wait_for_timeout(80)
        page.screenshot(path=str(REVIEW / "truck-chase.png"), full_page=False)
        print("wrote truck-chase.png")
        page.keyboard.up("ArrowUp")

        # ---- in-game plates (Stage 4) ----
        # Monday Errands chase mid-race: rivals well ahead (truck is ~32 units
        # long, so slots start past 100 or they sit on the lens).
        page.evaluate("""() => {
          const G = window.TOASTYKART, T = G.track, p = G.field.player;
          G.selectTrack("suburb");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          if (G.thawCam) G.thawCam();
          const hud = document.getElementById("hud");
          if (hud) { hud.style.display = ""; hud.style.visibility = ""; }
          const s0 = 200;
          const start = T.pointAt(s0);
          p.x = start.x; p.y = start.y;
          p.ang = Math.atan2(start.dy, start.dx);
          p.speed = 150;
          p.vx = Math.cos(p.ang) * 150;
          p.vy = Math.sin(p.ang) * 150;
          p.boostT = 0; p.spinT = 0;
          const slots = [
            { d: 110, side: -8 },
            { d: 145, side: 11 },
            { d: 190, side: -4 },
            { d: 240, side: 8 },
            { d: 300, side: -10 },
            { d: 360, side: 3 },
          ];
          let n = 0;
          G.field.karts.forEach(function (k) {
            if (k === p) return;
            const sl = slots[n] || { d: 120 + n * 50, side: 0 };
            n += 1;
            const a = T.pointAt((s0 + sl.d) % T.total);
            const len = Math.hypot(a.dx, a.dy) || 1;
            k.x = a.x - (a.dy / len) * sl.side;
            k.y = a.y + (a.dx / len) * sl.side;
            k.ang = Math.atan2(a.dy, a.dx);
            k.speed = 145;
            k.vx = Math.cos(k.ang) * 145;
            k.vy = Math.sin(k.ang) * 145;
            k.boostT = 0; k.spinT = 0;
            k.visible = true;
          });
          if (G.field.projectiles) G.field.projectiles.length = 0;
          G.ohYeahT = 0; G.shakeT = 0;
          if (G.snapChaseCam) G.snapChaseCam();
        }""")
        page.wait_for_timeout(180)
        page.evaluate("""() => {
          const G = window.TOASTYKART, T = G.track, p = G.field.player;
          G.ohYeahT = 0; G.shakeT = 0;
          if (p) { p.boostT = 0; p.spinT = 0; }
          if (G.field.projectiles) G.field.projectiles.length = 0;
          const s0 = T.nearestS(p.x, p.y);
          const slots = [
            { d: 110, side: -8 },
            { d: 145, side: 11 },
            { d: 190, side: -4 },
            { d: 240, side: 8 },
            { d: 300, side: -10 },
            { d: 360, side: 3 },
          ];
          let n = 0;
          G.field.karts.forEach(function (k) {
            if (k === p) return;
            const sl = slots[n] || { d: 120 + n * 50, side: 0 };
            n += 1;
            const a = T.pointAt((s0 + sl.d) % T.total);
            const len = Math.hypot(a.dx, a.dy) || 1;
            k.x = a.x - (a.dy / len) * sl.side;
            k.y = a.y + (a.dx / len) * sl.side;
            k.ang = Math.atan2(a.dy, a.dx);
            k.speed = 145;
            k.visible = true;
          });
          if (G.snapChaseCam) G.snapChaseCam();
        }""")
        page.wait_for_timeout(50)
        page.screenshot(path=str(ROOT / "shot-race.png"), full_page=False)
        print("wrote shot-race.png")

        # Graffiti wall
        page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.selectTrack("suburb");
          G.resetRace(G.field);
          if (G.debug && G.debug.frameGraffiti) G.debug.frameGraffiti();
          else if (G.frameGraffiti) G.frameGraffiti();
        }""")
        page.wait_for_timeout(300)
        page.screenshot(path=str(ROOT / "shot-graffiti.png"), full_page=False)
        print("wrote shot-graffiti.png")
        page.evaluate("() => { const G = window.TOASTYKART; if (G.debug && G.debug.restoreAfterCompare) G.debug.restoreAfterCompare(); }")

        # Skullz Graveyard
        page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.selectTrack("graveyard");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          const T = G.track, p = G.field.player;
          const start = T.pointAt(0);
          p.x = start.x; p.y = start.y;
          p.ang = Math.atan2(start.dy, start.dx);
          p.speed = 150;
          G.ohYeahT = 0; G.shakeT = 0;
          if (p) { p.boostT = 0; }
          if (G.snapChaseCam) G.snapChaseCam();
          const hud = document.getElementById("hud");
          if (hud) hud.style.display = "";
        }""")
        page.keyboard.down("ArrowUp")
        page.wait_for_timeout(700)
        page.evaluate("() => { const G = window.TOASTYKART; G.ohYeahT = 0; G.shakeT = 0; if (G.field && G.field.player) G.field.player.boostT = 0; if (G.snapChaseCam) G.snapChaseCam(); }")
        page.wait_for_timeout(80)
        page.screenshot(path=str(ROOT / "shot-graveyard.png"), full_page=False)
        print("wrote shot-graveyard.png")
        page.keyboard.up("ArrowUp")

        if logs:
            print("logs (last 20):")
            for L in logs[-20:]:
                print(" ", L)

        page.close()
        browser.close()

if __name__ == "__main__":
    main()
