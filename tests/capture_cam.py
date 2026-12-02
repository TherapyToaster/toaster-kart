#!/usr/bin/env python3
"""Before/after chase-camera plates for the Mario-Kart-style zoom-out."""
import os, sys, functools
print = functools.partial(print, flush=True)
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "review"
OUT.mkdir(exist_ok=True)

CHROME_ARGS = [
    "--allow-file-access-from-files",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
]

SETUP = """() => {
  const G = window.TOASTYKART;
  if (G.thawCam) G.thawCam();
  if (G.setCamMode) G.setCamMode("chase");
  G.ohYeahT = 0; G.shakeT = 0; G.shortcutT = 0;
  const hud = document.getElementById("hud");
  if (hud) { hud.style.display = ""; hud.style.visibility = ""; }
}"""

def eval_setup(page, track, s, speed=160, rivals=True, extra=""):
    return page.evaluate("""(opts) => {
      const G = window.TOASTYKART, T = G.track, p = G.field.player;
      G.selectTrack(opts.track);
      G.resetRace(G.field);
      G.debug.startRaceNow();
      if (G.thawCam) G.thawCam();
      if (G.setCamMode) G.setCamMode("chase");
      const pt = T.pointAt(opts.s % T.total);
      p.x = pt.x; p.y = pt.y;
      p.ang = Math.atan2(pt.dy, pt.dx);
      p.speed = opts.speed;
      p.vx = Math.cos(p.ang) * opts.speed;
      p.vy = Math.sin(p.ang) * opts.speed;
      p.boostT = 0; p.spinT = 0; p.alt = 0; p.vz = 0;
      p.drifting = false; p.steer = 0;
      if (opts.rivals) {
        let n = 0;
        G.field.karts.forEach(function (k) {
          if (k === p) return;
          n += 1;
          const a = T.pointAt((opts.s + 90 + n * 40) % T.total);
          const len = Math.hypot(a.dx, a.dy) || 1;
          const side = (n % 2 === 0 ? 1 : -1) * (6 + (n % 3) * 3);
          k.x = a.x - (a.dy / len) * side;
          k.y = a.y + (a.dx / len) * side;
          k.ang = Math.atan2(a.dy, a.dx);
          k.speed = 130;
          k.visible = true;
        });
      }
      G.ohYeahT = 0; G.shakeT = 0;
      if (G.snapChaseCam) G.snapChaseCam();
      const hud = document.getElementById("hud");
      if (hud) { hud.style.display = ""; hud.style.visibility = ""; }
      return { total: T.total, ang: p.ang, hasWalls: !!(T.walls && T.walls.length), nRoofs: (T.roofs || []).length };
    }""", {"track": track, "s": s, "speed": speed, "rivals": rivals})

def shot(page, name):
    page.evaluate("""() => {
      const G = window.TOASTYKART;
      G.ohYeahT = 0; G.shakeT = 0;
      if (G.field && G.field.player) { G.field.player.boostT = 0; }
    }""")
    page.wait_for_timeout(50)
    dest = OUT / name
    page.screenshot(path=str(dest), full_page=False)
    print("wrote", dest, dest.stat().st_size)
    return dest

def main():
    tag = sys.argv[1] if len(sys.argv) > 1 else "before"
    url = (ROOT / "index.html").resolve().as_uri()
    with sync_playwright() as p:
        launch = dict(args=CHROME_ARGS)
        if os.path.exists("/usr/local/bin/box-chrome"):
            launch["executable_path"] = "/usr/local/bin/box-chrome"
        browser = p.chromium.launch(**launch)
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        logs = []
        page.on("pageerror", lambda e: logs.append(str(e)))
        page.goto(url, wait_until="load")
        page.wait_for_timeout(3000)
        ready = page.evaluate("() => !!(window.TOASTYKART && window.TOASTYKART.ready)")
        print("boot", ready, "tag", tag)
        if not ready:
            raise SystemExit("game did not boot")

        # --- Monday Errands, mid-straight chase ---
        info = eval_setup(page, "suburb", 80, 160, True)
        print("errands", info)
        page.keyboard.down("ArrowUp")
        page.wait_for_timeout(400)
        page.evaluate("() => { const G = window.TOASTYKART; if (G.snapChaseCam) G.snapChaseCam(); G.ohYeahT=0; G.shakeT=0; }")
        page.wait_for_timeout(80)
        shot(page, f"cam-{tag}-errands.png")
        page.keyboard.up("ArrowUp")

        # --- Monday Errands, mid-drift ---
        eval_setup(page, "suburb", 200, 165, True)
        page.keyboard.down("ArrowUp")
        page.keyboard.down("ArrowLeft")
        page.keyboard.down("Space")
        page.wait_for_timeout(750)
        page.evaluate("() => { const G = window.TOASTYKART; G.ohYeahT=0; G.shakeT=0; }")
        page.wait_for_timeout(60)
        drift = page.evaluate("""() => {
          const p = window.TOASTYKART.field.player;
          return { drifting: p.drifting, driftTime: p.driftTime, steer: p.steer, ang: p.ang, speed: p.speed };
        }""")
        print("errands-drift", drift)
        shot(page, f"cam-{tag}-errands-drift.png")
        page.keyboard.up("Space")
        page.keyboard.up("ArrowLeft")
        page.keyboard.up("ArrowUp")

        # --- Monday Errands, underpass ---
        up = page.evaluate("""() => {
          const G = window.TOASTYKART, T = G.track, p = G.field.player;
          G.selectTrack("suburb");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          if (G.thawCam) G.thawCam();
          if (G.setCamMode) G.setCamMode("chase");
          let s = T.total * 0.18;
          if (T.roofs && T.roofs.length) {
            const r = T.roofs[0];
            s = T.nearestS(r.x, r.y);
          } else if (T.walls && T.walls.length) {
            const w = T.walls.find(w => (w.h || 0) >= 14.5) || T.walls[0];
            s = T.nearestS(w.x, w.y);
          }
          const pt = T.pointAt(s);
          p.x = pt.x; p.y = pt.y;
          p.ang = Math.atan2(pt.dy, pt.dx);
          p.speed = 150;
          p.vx = Math.cos(p.ang) * 150;
          p.vy = Math.sin(p.ang) * 150;
          p.boostT = 0; p.alt = 0;
          G.ohYeahT = 0; G.shakeT = 0;
          if (G.snapChaseCam) G.snapChaseCam();
          return { s: s, roofs: (T.roofs||[]).length, walls: (T.walls||[]).length };
        }""")
        print("underpass", up)
        page.wait_for_timeout(200)
        page.evaluate("() => { const G = window.TOASTYKART; if (G.snapChaseCam) G.snapChaseCam(); }")
        page.wait_for_timeout(80)
        shot(page, f"cam-{tag}-errands-underpass.png")

        # --- Monday Errands, lake jump (chase cam, mid-air) ---
        jmp = page.evaluate("""() => {
          const G = window.TOASTYKART, T = G.track, p = G.field.player;
          G.selectTrack("suburb");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          if (G.thawCam) G.thawCam();
          if (G.setCamMode) G.setCamMode("chase");
          const sc = T.shortcut;
          if (!sc || !sc.lake) return { ok: false };
          const lake = sc.lake;
          const ramp = sc.ramp || lake;
          const ang = Math.atan2((sc.landing ? sc.landing.y : lake.y + 40) - lake.y,
                                 (sc.landing ? sc.landing.x : lake.x) - lake.x);
          p.x = lake.x; p.y = lake.y;
          p.ang = ang;
          p.alt = 16; p.vz = 5;
          p.speed = 170;
          p.vx = Math.cos(ang) * 170;
          p.vy = Math.sin(ang) * 170;
          p.boostT = 0; p.spinT = 0;
          p._onShortcutJump = true;
          G.ohYeahT = 0; G.shakeT = 0; G.shortcutT = 0;
          if (G.snapChaseCam) G.snapChaseCam();
          return { ok: true, alt: p.alt, ang: p.ang, lake: [lake.x, lake.y] };
        }""")
        print("jump", jmp)
        page.wait_for_timeout(120)
        page.evaluate("() => { const G = window.TOASTYKART; if (G.snapChaseCam) G.snapChaseCam(); }")
        page.wait_for_timeout(50)
        shot(page, f"cam-{tag}-errands-jump.png")

        # --- Skullz Graveyard, mid-race ---
        info = eval_setup(page, "graveyard", 60, 155, True)
        print("graveyard", info)
        page.keyboard.down("ArrowUp")
        page.wait_for_timeout(400)
        page.evaluate("() => { const G = window.TOASTYKART; if (G.snapChaseCam) G.snapChaseCam(); G.ohYeahT=0; G.shakeT=0; }")
        page.wait_for_timeout(80)
        shot(page, f"cam-{tag}-graveyard.png")
        page.keyboard.up("ArrowUp")

        # --- Skullz Graveyard, mid-drift ---
        eval_setup(page, "graveyard", 180, 165, True)
        page.keyboard.down("ArrowUp")
        page.keyboard.down("ArrowRight")
        page.keyboard.down("Space")
        page.wait_for_timeout(750)
        page.evaluate("() => { const G = window.TOASTYKART; G.ohYeahT=0; G.shakeT=0; }")
        page.wait_for_timeout(60)
        drift = page.evaluate("""() => {
          const p = window.TOASTYKART.field.player;
          return { drifting: p.drifting, driftTime: p.driftTime, speed: p.speed };
        }""")
        print("graveyard-drift", drift)
        shot(page, f"cam-{tag}-graveyard-drift.png")
        page.keyboard.up("Space")
        page.keyboard.up("ArrowRight")
        page.keyboard.up("ArrowUp")

        if logs:
            print("logs", logs[-8:])
        browser.close()

if __name__ == "__main__":
    main()
