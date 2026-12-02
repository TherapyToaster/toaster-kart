#!/usr/bin/env python3
"""Baseline / after plates and physics metrics for the gfx+physics pass."""
import json, os, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TAG = os.environ.get("GFX5_TAG", "before")
OUT = ROOT / "review"
OUT.mkdir(exist_ok=True)
METRICS = OUT / f"gfx5-metrics-{TAG}.json"

from playwright.sync_api import sync_playwright

CHROME_ARGS = [
    "--allow-file-access-from-files",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
]

def launch(p):
    launch = dict(args=CHROME_ARGS)
    if os.path.exists("/usr/local/bin/box-chrome"):
        launch["executable_path"] = "/usr/local/bin/box-chrome"
    browser = p.chromium.launch(**launch)
    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
    page.set_default_timeout(180000)
    page.set_default_navigation_timeout(180000)
    page.goto((ROOT / "index.html").resolve().as_uri(), wait_until="load")
    page.wait_for_timeout(2200)
    ready = page.evaluate("() => !!(window.TOASTYKART && window.TOASTYKART.ready && window.THREE)")
    if not ready:
        raise SystemExit("game did not boot")
    print("boot ok")
    return browser, page

def pump(page, n=2):
    page.evaluate("""(n) => {
      const G = window.TOASTYKART;
      for (let i = 0; i < n; i++) {
        if (G.debug && G.debug.pump) G.debug.pump();
        else if (G.renderFrame) G.renderFrame(G.debug.phase, G.field, G.race, 0);
      }
    }""", n)
    page.wait_for_timeout(30)

def shot(page, name):
    path = OUT / f"gfx5-{TAG}-{name}.png"
    page.screenshot(path=str(path), full_page=False, timeout=120000)
    print("wrote", path.name, path.stat().st_size)
    return str(path)

def hide(page, on=True):
    page.evaluate("""(on) => {
      const G = window.TOASTYKART;
      G._hideHud = !!on;
      if (on && G.field && G.field.karts) {
        G.field.karts.forEach((k) => {
          if (k.isPlayer) return;
          const m = G.kartMeshes && G.kartMeshes.get(k.id);
          if (m) m.visible = false;
        });
      }
    }""", on)
    pump(page, 1)

def main():
    metrics = {"tag": TAG, "when": time.strftime("%Y-%m-%d %H:%M:%S")}
    with sync_playwright() as p:
        browser, page = launch(p)

        # --- physics (same probes as playtest, plus extras) ---
        metrics["steer"] = page.evaluate("""() => {
          const G = window.TOASTYKART;
          function probe(side) {
            if (G.selectTrack) G.selectTrack("suburb");
            G.resetRace(G.field);
            G.debug.startRaceNow();
            const T = G.track, p = G.field.player;
            const start = T.pointAt(0);
            p.x = start.x; p.y = start.y;
            p.ang = Math.atan2(start.dy, start.dx);
            p.speed = 180;
            p.vx = Math.cos(p.ang) * 180; p.vy = Math.sin(p.ang) * 180;
            p.steer = 0; p.drifting = false; p.spinT = 0;
            G.field.karts.forEach((k) => { if (k !== p) { k.x = p.x - 400; k.speed = 0; k.vx = 0; k.vy = 0; } });
            if (G.snapChaseCam) G.snapChaseCam();
            const ang0 = p.ang, x0 = p.x, y0 = p.y;
            const hx = Math.cos(ang0), hy = Math.sin(ang0);
            const rx = -hy, ry = hx;
            const keys = G.input.keys;
            keys.accel = true;
            keys.left = (side === "left");
            keys.right = (side === "right");
            G.debug.tick(1.0, false);
            keys.accel = keys.left = keys.right = false;
            const dx = p.x - x0, dy = p.y - y0;
            return { dAng: G.angWrap(p.ang - ang0), lateral: dx * rx + dy * ry, ahead: dx * hx + dy * hy, speed: p.speed };
          }
          return { left: probe("left"), right: probe("right") };
        }""")
        print("steer", metrics["steer"])

        metrics["accel"] = page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.selectTrack("suburb"); G.resetRace(G.field); G.debug.startRaceNow();
          const p = G.field.player, T = G.track, start = T.pointAt(0);
          p.x = start.x; p.y = start.y; p.ang = Math.atan2(start.dy, start.dx);
          p.speed = 0; p.vx = 0; p.vy = 0; p.boostT = 0;
          const keys = G.input.keys; keys.accel = true;
          let t0 = 0, t100 = null, t180 = null;
          for (let i = 0; i < 240; i++) {
            G.debug.tick(1/60, false);
            t0 += 1/60;
            if (t100 == null && p.speed >= 100) t100 = t0;
            if (t180 == null && p.speed >= 180) { t180 = t0; break; }
          }
          keys.accel = false;
          return { t100, t180, endSpeed: p.speed };
        }""")
        print("accel", metrics["accel"])

        metrics["drift"] = page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.selectTrack("suburb"); G.resetRace(G.field); G.debug.startRaceNow();
          const p = G.field.player, T = G.track, start = T.pointAt(0);
          p.x = start.x; p.y = start.y; p.ang = Math.atan2(start.dy, start.dx);
          p.speed = 200; p.vx = Math.cos(p.ang)*200; p.vy = Math.sin(p.ang)*200;
          const keys = G.input.keys;
          keys.accel = true; keys.left = true; keys.drift = true;
          const tiers = [];
          let last = 0;
          for (let i = 0; i < 180; i++) {
            G.debug.tick(1/60, false);
            if (p.driftTier !== last) { tiers.push({ t: (i+1)/60, tier: p.driftTier }); last = p.driftTier; }
          }
          const held = p.driftTier;
          keys.drift = false; keys.left = false;
          G.debug.tick(1/60, false);
          const boostT = p.boostT, kind = p.boostKind;
          keys.accel = false;
          return { tiers, held, boostT, kind };
        }""")
        print("drift", metrics["drift"])

        metrics["air"] = page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.selectTrack("suburb"); G.resetRace(G.field); G.debug.startRaceNow();
          const p = G.field.player, T = G.track;
          const j = (T.jumps || []).find(x => x.byPos) || (T.jumps || [])[0];
          if (!j) return { ok: false };
          const x = j.x != null ? j.x : T.pointAt(j.s).x;
          const y = j.y != null ? j.y : T.pointAt(j.s).y;
          const pt = T.pointAt(j.s || 0);
          p.x = x; p.y = y;
          p.ang = Math.atan2(pt.dy || 0, pt.dx || 1);
          p.speed = 200; p.vx = Math.cos(p.ang)*200; p.vy = Math.sin(p.ang)*200;
          p.alt = (T.heightAt ? T.heightAt(p.x,p.y) : 0); p.vz = 0; p.jumpId = -1;
          const keys = G.input.keys; keys.accel = true;
          let maxAlt = p.alt, airT = 0, landed = false, vzLand = 0, boostOnLand = 0;
          for (let i = 0; i < 240; i++) {
            const prevJ = p.jumpId;
            G.debug.tick(1/60, false);
            if (p.alt > maxAlt) maxAlt = p.alt;
            if (p.jumpId >= 0 || p.alt > (T.heightAt ? T.heightAt(p.x,p.y) : 0) + 0.4) airT += 1/60;
            if (prevJ >= 0 && p.jumpId < 0 && !landed) {
              landed = true; vzLand = p.vz; boostOnLand = p.boostT; break;
            }
          }
          keys.accel = false;
          return { ok: true, maxAlt, airT, landed, vzLand, boostOnLand, jumpId: p.jumpId };
        }""")
        print("air", metrics["air"])

        metrics["bump"] = page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.selectTrack("suburb"); G.resetRace(G.field); G.debug.startRaceNow();
          const p = G.field.player, r = G.field.karts.find(k => k.id === "fat") || G.field.karts[0];
          const T = G.track, start = T.pointAt(40);
          const ang = Math.atan2(start.dy, start.dx);
          p.x = start.x; p.y = start.y; p.ang = ang;
          p.speed = 180; p.vx = Math.cos(ang)*180; p.vy = Math.sin(ang)*180;
          r.x = start.x + Math.cos(ang)*16; r.y = start.y + Math.sin(ang)*16;
          r.ang = ang; r.speed = 40; r.vx = Math.cos(ang)*40; r.vy = Math.sin(ang)*40;
          const p0 = p.speed, r0 = r.speed;
          G.debug.tick(0.2, false);
          return { p0, r0, p1: p.speed, r1: r.speed, dP: p.speed - p0, dR: r.speed - r0, dist: Math.hypot(p.x-r.x,p.y-r.y) };
        }""")
        print("bump", metrics["bump"])

        # reuse playtest-like puddle / shortcuts / tide lap quickly
        metrics["extra"] = page.evaluate("""() => {
          const G = window.TOASTYKART;
          const out = {};
          /* puddle */
          G.selectTrack("suburb"); G.resetRace(G.field); G.debug.startRaceNow();
          const p = G.field.player;
          G.field.slicks.push({ x: p.x + Math.cos(p.ang)*20, y: p.y + Math.sin(p.ang)*20, life: 2, age: 1, owner: null });
          p.spinImmuneT = 0; p.spinT = 0; p.spinCount = 0; p.speed = 140;
          let t = 0, back = null;
          for (let i = 0; i < 180; i++) {
            G.debug.tick(1/60, false); t += 1/60;
            if (p.spinCount >= 1 && p.spinT <= 0 && back == null) { back = t; break; }
          }
          out.puddleBack = back; out.spinCount = p.spinCount;

          /* wall glance if walls exist */
          G.selectTrack("surfcity"); G.resetRace(G.field); G.debug.startRaceNow();
          const Tw = G.track, walls = Tw.walls || [];
          function offset(w, sign) {
            const d = (w.hd || 2) + 8;
            const sa = Math.sin(w.ang), ca = Math.cos(w.ang);
            return { x: w.x - sa * d * sign, y: w.y + ca * d * sign, ang: w.ang + 0.35 * sign };
          }
          for (let i = 0; i < walls.length; i++) {
            const w = walls[i];
            for (const sign of [1, -1]) {
              const o = offset(w, sign);
              if (Tw.onRoad && !Tw.onRoad(o.x, o.y)) continue;
              const k = G.field.player;
              k.x = o.x; k.y = o.y; k.alt = (Tw.heightAt ? Tw.heightAt(o.x, o.y) : (w.y0 || 0));
              k.vz = 0; k.jumpId = -1; k._prevGround = k.alt;
              k.ang = o.ang; k.speed = 180; k.vx = Math.cos(o.ang)*180; k.vy = Math.sin(o.ang)*180;
              G.debug.tick(0.25, false);
              out.wall = { speed: k.speed, keep: k.speed / 180, onRoad: !!(Tw.onRoad && Tw.onRoad(k.x, k.y)) };
              i = walls.length;
              break;
            }
          }
          return out;
        }""")
        print("extra", metrics["extra"])

        # --- stills ---
        def title(track, name):
            page.evaluate("""(id) => {
              const G = window.TOASTYKART;
              if (G.thawCam) G.thawCam();
              G.selectTrack(id);
              G.resetRace(G.field);
              if (G.debug && G.debug.showroom) {}
              if (G.setCamMode) G.setCamMode("studio");
              G._hideHud = false;
            }""", track)
            pump(page, 3)
            shot(page, name)

        title("suburb", "errands-title")
        title("graveyard", "graveyard-title")
        title("surfcity", "tide-title")

        hide(page, True)
        page.evaluate("() => { const G=TOASTYKART; G.selectTrack('suburb'); G.resetRace(G.field); if (G.frameScenery) G.frameScenery(); G._hideHud = true; }")
        pump(page, 2); shot(page, "errands-scenery")

        page.evaluate("() => { const G=TOASTYKART; if (G.frameGraffiti) G.frameGraffiti(); G._hideHud = true; }")
        pump(page, 2); shot(page, "errands-graffiti")

        page.evaluate("""() => {
          const G=TOASTYKART; G.selectTrack('suburb'); G.resetRace(G.field);
          G.debug.startRaceNow(); G.setCamMode('chase');
          const T=G.track, p=G.field.player, s=T.pointAt(T.total*0.08);
          p.x=s.x; p.y=s.y; p.ang=Math.atan2(s.dy,s.dx); p.speed=0; p.vx=0; p.vy=0;
          p.alt=T.heightAt?T.heightAt(p.x,p.y):0;
          G.field.karts.forEach((k)=>{ if(k!==p){ const m=G.kartMeshes&&G.kartMeshes.get(k.id); if(m)m.visible=false; }});
          G._hideHud=true; if(G.snapChaseCam) G.snapChaseCam();
        }""")
        pump(page, 2); shot(page, "errands-chase")

        page.evaluate("() => { const G=TOASTYKART; G.selectTrack('graveyard'); G.resetRace(G.field); if (G.frameGraveyardWide) G.frameGraveyardWide(); G._hideHud=true; }")
        pump(page, 2); shot(page, "graveyard-wide")

        page.evaluate("""() => {
          const G=TOASTYKART; G.selectTrack('graveyard'); G.resetRace(G.field);
          G.debug.startRaceNow(); G.setCamMode('chase');
          const T=G.track, p=G.field.player, s=T.pointAt(T.total*0.12);
          p.x=s.x; p.y=s.y; p.ang=Math.atan2(s.dy,s.dx); p.speed=0;
          p.alt=T.heightAt?T.heightAt(p.x,p.y):0;
          G.field.karts.forEach((k)=>{ if(k!==p){ const m=G.kartMeshes&&G.kartMeshes.get(k.id); if(m)m.visible=false; }});
          G._hideHud=true; if(G.snapChaseCam) G.snapChaseCam();
        }""")
        pump(page, 2); shot(page, "graveyard-chase")

        for which in ("climb", "crest", "island", "mainland", "shortcut", "wide"):
            page.evaluate("""(which) => {
              const G=TOASTYKART;
              if (G.frameTide) G.frameTide(which);
              G._hideHud = true;
            }""", which)
            pump(page, 2)
            shot(page, "tide-" + which)

        # descent: 18% along the path after crest
        page.evaluate("""() => {
          const G=TOASTYKART;
          if (G.frameTide) G.frameTide("crest");
          const T=G.track, p=G.field.player, s=T.pointAt(T.total*0.20);
          p.x=s.x; p.y=s.y; p.ang=Math.atan2(s.dy,s.dx); p.speed=0;
          p.alt=T.heightAt?T.heightAt(p.x,p.y):0;
          G._hideHud=true; if(G.snapChaseCam) G.snapChaseCam();
        }""")
        pump(page, 2); shot(page, "tide-descent")


        # --- action plates (after pass): drift sparks, boost, airtime, bump ---
        if TAG == "after" or os.environ.get("GFX5_ACTION"):
            def action(name, js, pumps=8, hud=True):
                page.evaluate(js)
                pump(page, pumps)
                if hud:
                    page.evaluate("() => { TOASTYKART._hideHud = false; }")
                    pump(page, 1)
                shot(page, name)

            action("action-drift", """() => {
              const G=TOASTYKART;
              G.selectTrack('suburb'); G.resetRace(G.field); G.debug.startRaceNow();
              G.setCamMode('chase');
              const T=G.track, p=G.field.player, s=T.pointAt(T.total*0.06);
              p.x=s.x; p.y=s.y; p.ang=Math.atan2(s.dy,s.dx);
              p.speed=170; p.vx=Math.cos(p.ang)*170; p.vy=Math.sin(p.ang)*170;
              p.alt=T.heightAt?T.heightAt(p.x,p.y):0; p.vz=0;
              p.drifting=true; p.driftDir=1; p.driftTime=1.05; p.driftTier=3; p._driftBlend=1;
              const keys=G.input.keys; keys.accel=true; keys.drift=true; keys.right=true;
              G.field.karts.forEach((k)=>{ if(k!==p){ k.x=p.x-500; k.speed=0; }});
              G._hideHud=false; if(G.snapChaseCam) G.snapChaseCam();
              for (let i=0;i<18;i++) G.debug.tick(1/60, false);
            }""", 4)

            action("action-boost", """() => {
              const G=TOASTYKART;
              G.selectTrack('suburb'); G.resetRace(G.field); G.debug.startRaceNow();
              G.setCamMode('chase');
              const T=G.track, p=G.field.player, s=T.pointAt(T.total*0.05);
              p.x=s.x; p.y=s.y; p.ang=Math.atan2(s.dy,s.dx);
              p.speed=210; p.vx=Math.cos(p.ang)*210; p.vy=Math.sin(p.ang)*210;
              p.alt=T.heightAt?T.heightAt(p.x,p.y):0;
              p.boostT=1.1; p.boostKind='ultra'; p.drifting=false;
              const keys=G.input.keys; keys.accel=true;
              G.field.karts.forEach((k)=>{ if(k!==p){ k.x=p.x-500; k.speed=0; }});
              G._hideHud=false; if(G.snapChaseCam) G.snapChaseCam();
              for (let i=0;i<10;i++) G.debug.tick(1/60, false);
            }""", 3)

            action("action-airtime", """() => {
              const G=TOASTYKART;
              G.selectTrack('suburb'); G.resetRace(G.field); G.debug.startRaceNow();
              G.setCamMode('chase');
              const T=G.track, p=G.field.player;
              const j=(T.jumps&&T.jumps[0]) ? T.jumps[0] : T.pointAt(T.total*0.22);
              const s=T.pointAt(j.s != null ? j.s : T.total*0.22);
              p.x=s.x; p.y=s.y; p.ang=Math.atan2(s.dy,s.dx);
              p.speed=190; p.vx=Math.cos(p.ang)*190; p.vy=Math.sin(p.ang)*190;
              p.jumpId=0; p.vz=j.launch||34; p.alt=(T.heightAt?T.heightAt(p.x,p.y):0)+10;
              G.field.karts.forEach((k)=>{ if(k!==p){ k.x=p.x-500; k.speed=0; }});
              G._hideHud=false; if(G.snapChaseCam) G.snapChaseCam();
              for (let i=0;i<12;i++) G.debug.tick(1/60, false);
            }""", 3)

            action("action-bump", """() => {
              const G=TOASTYKART;
              G.selectTrack('suburb'); G.resetRace(G.field); G.debug.startRaceNow();
              G.setCamMode('chase');
              const T=G.track, p=G.field.player, s=T.pointAt(T.total*0.07);
              p.x=s.x; p.y=s.y; p.ang=Math.atan2(s.dy,s.dx);
              p.speed=160; p.vx=Math.cos(p.ang)*160; p.vy=Math.sin(p.ang)*160;
              p.alt=T.heightAt?T.heightAt(p.x,p.y):0;
              const rival=G.field.karts.find(k=>!k.isPlayer) || G.field.karts[1];
              const ca=Math.cos(p.ang), sa=Math.sin(p.ang);
              rival.x=p.x+ca*16; rival.y=p.y+sa*16;
              rival.ang=p.ang; rival.speed=40; rival.vx=ca*40; rival.vy=sa*40;
              rival.alt=p.alt;
              G.field.karts.forEach((k)=>{ if(k!==p && k!==rival){ k.x=p.x-600; k.speed=0; }});
              G._hideHud=false; if(G.snapChaseCam) G.snapChaseCam();
              for (let i=0;i<8;i++) G.debug.tick(1/60, false);
            }""", 3)

            action("action-lightbar", """() => {
              const G=TOASTYKART;
              G.selectTrack('suburb'); G.resetRace(G.field); G.debug.startRaceNow();
              G.setCamMode('chase');
              const T=G.track, p=G.field.player, s=T.pointAt(T.total*0.05);
              p.x=s.x; p.y=s.y; p.ang=Math.atan2(s.dy,s.dx);
              p.speed=200; p.vx=Math.cos(p.ang)*200; p.vy=Math.sin(p.ang)*200;
              p.alt=T.heightAt?T.heightAt(p.x,p.y):0;
              p.boostT=1.0; p.boostKind='lightbar';
              G.field.karts.forEach((k)=>{ if(k!==p){ k.x=p.x-500; k.speed=0; }});
              G._hideHud=false; if(G.snapChaseCam) G.snapChaseCam();
              for (let i=0;i<8;i++) G.debug.tick(1/60, false);
            }""", 3)

        METRICS.write_text(json.dumps(metrics, indent=2))
        print("metrics", METRICS)
        browser.close()
    print("CAPTURE OK", TAG)

if __name__ == "__main__":
    sys.exit(main() or 0)
