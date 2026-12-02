#!/usr/bin/env python3
"""Pass 4 Tide Run plates: even bigger span/roundabouts plus polish.
   Writes review/tide4-*.png. Also prints auto-lap times for every track."""
import os, functools, json
from pathlib import Path
from playwright.sync_api import sync_playwright
print = functools.partial(print, flush=True)

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "review"
OUT.mkdir(exist_ok=True)
ARGS = ["--allow-file-access-from-files", "--ignore-gpu-blocklist", "--enable-webgl",
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]

SETUP = """() => {
  const G = window.TOASTYKART;
  if (G.selectTrack && G.trackId !== "surfcity") G.selectTrack("surfcity");
  G.resetRace(G.field);
  G.debug.startRaceNow();
  if (G.thawCam) G.thawCam();
  if (G.setCamMode) G.setCamMode("chase");
  G.ohYeahT = 0; G.shakeT = 0;
  const T = G.track, p = G.field.player;
  return { id: T && T.id, total: T && T.total, crestH: T && T.crestH,
           startAlt: T && T.heightAt ? T.heightAt(T.pointAt(0).x, T.pointAt(0).y) : 0 };
}"""

PLACE = """(opts) => {
  const G = window.TOASTYKART;
  const T = G.track, p = G.field.player;
  if (!T || !p) return { ok: false };
  function atS(s) { return T.pointAt(((s % T.total) + T.total) % T.total); }
  const pt = opts.x != null ? { x: opts.x, y: opts.y, dx: Math.cos(opts.ang||0), dy: Math.sin(opts.ang||0), s: opts.s||0 } : atS(opts.s);
  p.x = pt.x; p.y = pt.y;
  p.ang = opts.ang != null ? opts.ang : Math.atan2(pt.dy, pt.dx);
  p.speed = opts.speed || 170;
  p.vx = Math.cos(p.ang) * p.speed; p.vy = Math.sin(p.ang) * p.speed;
  p.alt = T.heightAt ? T.heightAt(p.x, p.y) : 0;
  p.vz = 0; p.jumpId = -1; p.spinT = 0; p.boostT = 0;
  p.laps = opts.laps || 0; p.nextCheck = opts.nextCheck || 1; p.finished = false;
  p.s = T.nearestS ? T.nearestS(p.x, p.y, pt.s) : pt.s;
  /* Park most AI; put one rival ahead so it still reads as a race. */
  let rivalPlaced = false;
  G.field.karts.forEach(function (k) {
    if (k === p) return;
    if (!rivalPlaced && opts.rivalS != null) {
      const rp = atS(opts.rivalS);
      k.x = rp.x; k.y = rp.y;
      k.ang = Math.atan2(rp.dy, rp.dx);
      k.speed = 140; k.vx = Math.cos(k.ang) * 140; k.vy = Math.sin(k.ang) * 140;
      k.alt = T.heightAt ? T.heightAt(k.x, k.y) : 0;
      k.vz = 0; k.visible = true;
      const m = G.kartMeshes && G.kartMeshes.get(k.id);
      if (m) m.visible = true;
      rivalPlaced = true;
    } else {
      k.x = 40; k.y = 40; k.speed = 0; k.vx = 0; k.vy = 0; k.alt = 0;
      const m = G.kartMeshes && G.kartMeshes.get(k.id);
      if (m) m.visible = false;
    }
  });
  if (opts.waypoints) {
    G._autoDrive = { pts: opts.waypoints, i: 0, accel: true };
  } else {
    const pts = [];
    const from = pt.s || opts.s || 0;
    for (let s = from; s <= from + 220; s += 50) {
      const q = atS(s);
      pts.push({ x: q.x, y: q.y, r: 40 });
    }
    G._autoDrive = { pts: pts, i: 0, accel: true };
  }
  if (G.snapChaseCam) G.snapChaseCam();
  if (G.updateWorld) G.updateWorld(0.016, G.race ? G.race.timer : 0, G.field, "race");
  return { ok: true, x: p.x, y: p.y, alt: p.alt, s: p.s, cam: G.getCamMode && G.getCamMode() };
}"""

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
        page.wait_for_timeout(4500)
        print("boot", page.evaluate("() => !!(window.TOASTYKART && window.TOASTYKART.ready)"))
        print("catalog", page.evaluate("() => (window.TOASTYKART.TRACK_CATALOG || []).map(t => t.id)"))
        if errs:
            print("boot errors", errs)

        def snap(name):
            page.evaluate("() => { const G = window.TOASTYKART; G.ohYeahT = 0; G.shakeT = 0; }")
            page.wait_for_timeout(120)
            d = OUT / f"tide4-{name}.png"
            page.screenshot(path=str(d))
            print("wrote", d)

        # --- Title picker ---
        page.evaluate("""() => {
          const G = window.TOASTYKART;
          if (G.selectTrack) G.selectTrack("surfcity");
          G.resetRace(G.field);
          if (G.thawCam) G.thawCam();
          if (G.setCamMode) G.setCamMode("studio");
          if (G.setDriverPose) G.setDriverPose("lounge");
          /* Keep the title phase so _studioCam uses the wide hero, not the close showroom. */
          if (G.race) G.race.phase = "title";
        }""")
        page.wait_for_timeout(500)
        snap("title")

        info = page.evaluate(SETUP)
        print("setup", info)

        marks = page.evaluate("""() => {
          const T = window.TOASTYKART.track;
          const total = T.total;
          function at(s) { return T.pointAt(((s % total) + total) % total); }
          function hOf(p) { return T.heightAt ? T.heightAt(p.x, p.y) : 0; }
          let climb = null, crest = null, descent = null, island = null, mainland = null;
          let bestH = -1, bestCrest = null;
          for (let s = 0; s < total * 0.4; s += 8) {
            const p = at(s); const h = hOf(p);
            if (!climb && h >= 28 && h <= 42) climb = { s: s, h: h, x: p.x, y: p.y };
            if (h > bestH) { bestH = h; bestCrest = { s: s, h: h, x: p.x, y: p.y }; }
          }
          crest = bestCrest;
          for (let s = (crest ? crest.s : 0) + 40; s < total * 0.35; s += 8) {
            const p = at(s); const h = hOf(p);
            if (h <= bestH - 8 && h >= 38) { descent = { s: s, h: h, x: p.x, y: p.y }; break; }
          }
          /* Island hairpin: closest to the island RAB on the outbound half. */
          const isl = T.islandRab;
          let bd = 1e15;
          for (let s = total * 0.22; s < total * 0.42; s += 8) {
            const p = at(s);
            const d = Math.hypot(p.x - isl.x, p.y - isl.y);
            if (d < bd) { bd = d; island = { s: s, h: hOf(p), x: p.x, y: p.y, d: d }; }
          }
          const main = T.mainlandRab;
          bd = 1e15;
          for (let s = total * 0.85; s < total; s += 8) {
            const p = at(s);
            const d = Math.hypot(p.x - main.x, p.y - main.y);
            if (d < bd) { bd = d; mainland = { s: s, h: hOf(p), x: p.x, y: p.y, d: d }; }
          }
          const sc = T.shortcut || {};
          const mid = (sc.waypoints && sc.waypoints[1]) || sc.ramp || sc.entry;
          const shortcut = mid ? { x: mid.x, y: mid.y, s: mid.s || 0 } : null;
          const entry = sc.entry || (sc.waypoints && sc.waypoints[0]);
          let scAng = 0, scPts = [];
          if (sc.waypoints) {
            for (let i = 0; i < sc.waypoints.length - 1; i++) {
              const a = sc.waypoints[i];
              scPts.push({ x: a.x, y: a.y, r: 28 });
            }
            if (entry && mid) scAng = Math.atan2(mid.y - entry.y, mid.x - entry.x);
          }
          return { climb, crest, descent, island, mainland, shortcut, scAng, scPts, entry,
                   total, crestH: T.crestH, boosts: T.boosts };
        }""")
        print("marks", json.dumps(marks, indent=2, default=str))

        def chase_shot(name, opts, settle=0.55):
            placed = page.evaluate(PLACE, opts)
            print(name, "placed", placed)
            page.evaluate("(s) => window.TOASTYKART.debug.tick(s, true)", settle)
            # hard-confirm chase cam (never leave a freeze from a prior plate)
            page.evaluate("""() => {
              const G = window.TOASTYKART;
              if (G.thawCam) G.thawCam();
              if (G.setCamMode) G.setCamMode("chase");
            }""")
            snap(name)
            page.evaluate("() => { window.TOASTYKART._autoDrive = null; }")

        if marks.get("climb"):
            chase_shot("climb", {
                "s": marks["climb"]["s"] - 20,
                "speed": 175,
                "rivalS": marks["climb"]["s"] + 110,
                "nextCheck": 1,
            })
        if marks.get("crest"):
            chase_shot("crest", {
                "s": marks["crest"]["s"] - 18,
                "speed": 190,
                "rivalS": marks["crest"]["s"] + 90,
                "nextCheck": 2,
            })
        if marks.get("descent"):
            chase_shot("descent", {
                "s": marks["descent"]["s"] - 16,
                "speed": 185,
                "rivalS": marks["descent"]["s"] + 90,
                "nextCheck": 2,
            })
        if marks.get("island"):
            # Earlier on the curve so the central island disc reads from chase cam.
            chase_shot("island", {
                "s": marks["island"]["s"] - 450 if marks["island"]["s"] > 500 else marks["island"]["s"] - 30,
                "speed": 140,
                "rivalS": marks["island"]["s"] - 350 if marks["island"]["s"] > 500 else marks["island"]["s"] + 80,
                "nextCheck": 4,
            }, settle=0.2)
        if marks.get("shortcut"):
            mid = marks["shortcut"]
            # Start on the mid planks, heading toward the wooden launch — not on the main road entry.
            sc_ang = marks.get("scAng") or 0
            if marks.get("scPts") and len(marks["scPts"]) >= 3:
                pa, pb = marks["scPts"][1], marks["scPts"][2]
                sc_ang = __import__("math").atan2(pb["y"] - pa["y"], pb["x"] - pa["x"])
            mid_pts = (marks.get("scPts") or [])[1:] or None
            chase_shot("shortcut", {
                "x": mid["x"],
                "y": mid["y"],
                "ang": sc_ang,
                "speed": 70,
                "waypoints": mid_pts,
                "nextCheck": 3,
            }, settle=0.18)
        if marks.get("mainland"):
            chase_shot("mainland", {
                "s": marks["mainland"]["s"] - 35,
                "speed": 150,
                "rivalS": marks["mainland"]["s"] + 70,
                "nextCheck": 11,
                "laps": 0,
            }, settle=0.7)

        # Tide Tower + marina from the race camera, at the foot of the climb.
        chase_shot("tower", {
            "s": marks["total"] - 120,
            "speed": 110,
            "rivalS": marks["total"] - 40,
            "nextCheck": 1,
        }, settle=0.35)

        # Wide establishing shot: above the deck so the roadway reads as a bridge.
        wide = page.evaluate("""() => {
          const G = window.TOASTYKART;
          const T = G.track;
          if (G.thawCam) G.thawCam();
          const crestPt = (T.crestOut) || T.pointAt((T.islEnterS || T.total * 0.14) * 0.5);
          if (G.field && G.field.player && crestPt) {
            const p = G.field.player;
            p.x = crestPt.x; p.y = crestPt.y;
            p.ang = Math.atan2(crestPt.dy || 0, crestPt.dx || 1);
            p.alt = T.crestH || 180; p.speed = 0; p.vx = 0; p.vy = 0; p.vz = 0;
            G.field.karts.forEach(function (k) {
              if (k === p) return;
              k.x = 40; k.y = 40; k.alt = 0; k.speed = 0; k.vx = 0; k.vy = 0;
              const m = G.kartMeshes && G.kartMeshes.get(k.id);
              if (m) m.visible = false;
            });
          }
          const mid = crestPt;
          const dx = mid.dx || 0, dy = mid.dy || 1;
          const nlen = Math.hypot(-dy, dx) || 1;
          const nx = -dy / nlen, ny = dx / nlen;
          const crest = T.crestH || 180;
          const dist = 640;
          const camY = crest + 140;
          const lookY = crest - 8;
          if (G.freezeCam) {
            G.freezeCam(
              [mid.x + nx * dist, camY, mid.y + ny * dist],
              [mid.x, lookY, mid.y]
            );
          }
          const cam = G.chaseCam || (G.debug && G.debug.cam);
          const pos = cam && cam.position ? [cam.position.x, cam.position.y, cam.position.z] : null;
          if (G.updateWorld) G.updateWorld(0.016, G.race ? G.race.timer : 1, G.field, "race");
          return { x: mid.x, y: mid.y, crest: crest, camY: camY, dist: dist, pos: pos, nx: nx, ny: ny, frozen: !!G._camFrozen };
        }""")
        print("wide", wide)
        page.wait_for_timeout(200)
        snap("wide")

        # Auto-lap times for every track (same auto-drive method)
        laps = page.evaluate("""() => {
          const G = window.TOASTYKART;
          const dt = 1 / 60;
          const out = {};
          (G.TRACK_CATALOG || []).forEach(function (entry) {
            G.selectTrack(entry.id);
            G.resetRace(G.field);
            G.debug.startRaceNow();
            const T = G.track, p = G.field.player;
            function parkAI() {
              G.field.karts.forEach(function (k) {
                if (k === p) return;
                k.x = 80; k.y = 80; k.speed = 0; k.vx = 0; k.vy = 0; k.alt = 0;
              });
            }
            const start = T.pointAt(0);
            p.x = start.x; p.y = start.y;
            p.ang = Math.atan2(start.dy, start.dx);
            p.speed = 190;
            p.vx = Math.cos(p.ang) * 190; p.vy = Math.sin(p.ang) * 190;
            p.alt = T.heightAt ? T.heightAt(p.x, p.y) : 0;
            p.vz = 0; p.jumpId = -1; p.laps = 0; p.nextCheck = 1; p.finished = false;
            p.s = 0;
            const pts = [];
            for (let s = 0; s <= T.total + 80; s += 70) {
              const q = T.pointAt(s % T.total);
              pts.push({ x: q.x, y: q.y, r: 40 });
            }
            parkAI();
            G._autoDrive = { pts: pts, i: 0, accel: true };
            let t = 0, minDeck = 99, fell = 0, maxAlt = 0;
            for (let i = 0; i < Math.ceil(70 / dt); i++) {
              G.updateField(G.field, dt, true);
              t += dt;
              if (T.heightAt) {
                const g = T.heightAt(p.x, p.y);
                maxAlt = Math.max(maxAlt, p.alt || 0);
                if (T.onRoad(p.x, p.y) && g > 4) {
                  const gap = g - (p.alt || 0);
                  minDeck = Math.min(minDeck, (p.alt || 0) - g);
                  if (gap > 4) fell++;
                }
              }
              if (p.laps >= 1) break;
            }
            G._autoDrive = null;
            out[entry.id] = {
              name: entry.name, total: T.total, lapOk: p.laps >= 1, lapTime: t,
              maxAlt: maxAlt, minDeck: T.heightAt ? minDeck : 0, fell: fell,
              crestH: T.crestH || 0,
            };
          });
          return out;
        }""")
        print("LAP_TIMES", json.dumps(laps, indent=2))

        if errs:
            print("errors", errs)
        b.close()

if __name__ == "__main__":
    main()
