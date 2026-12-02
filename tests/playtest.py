#!/usr/bin/env python3
"""Headless Chrome playtest: WebGL boot, race, items/drift, screenshots."""
import json
import os
import sys
import base64
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
SHOT_TITLE = ROOT / "shot-title.png"
SHOT_RACE = ROOT / "shot-race.png"
SHOT_TRUCK = ROOT / "shot-truck.png"
SHOT_RIVALS = ROOT / "shot-rivals.png"
SHOT_SMASH = ROOT / "shot-smash.png"
SHOT_ORBIT = ROOT / "truck-orbit.png"
SHOT_SCENERY = ROOT / "shot-scenery.png"
SHOT_COMPARE = ROOT / "compare.png"
SHOT_ART = ROOT / "compare-art.png"
SHOT_REAR = ROOT / "shot-rear.png"
SHOT_GRAVEYARD = ROOT / "shot-graveyard.png"
SHOT_GRAVEYARD_WIDE = ROOT / "shot-graveyard-wide.png"
SHOT_SHORTCUT_ENTER = ROOT / "shot-shortcut-enter.png"
SHOT_SHORTCUT_JUMP = ROOT / "shot-shortcut-jump.png"

from playwright.sync_api import sync_playwright

errors = []
logs = []

CHROME_ARGS = [
    "--allow-file-access-from-files",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
]

def main():
    url = INDEX.resolve().as_uri()
    with sync_playwright() as p:
        launch = dict(args=CHROME_ARGS)
        if os.path.exists("/usr/local/bin/box-chrome"):
            launch["executable_path"] = "/usr/local/bin/box-chrome"
        browser = p.chromium.launch(**launch)
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        page.set_default_timeout(180000)
        _cdp = page.context.new_cdp_session(page)
        def cdp_shot(path):
            data = _cdp.send("Page.captureScreenshot", {"format": "png", "fromSurface": True})
            Path(path).write_bytes(base64.b64decode(data["data"]))
        page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") or errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}\n{getattr(e, 'stack', '')}"))
        page.goto(url, wait_until="load")
        page.wait_for_timeout(2800)
        ready = page.evaluate("() => !!(window.TOASTYKART && window.TOASTYKART.ready && window.THREE)")
        if not ready:
            errors.append("game did not boot (TOASTYKART/THREE not ready)")
            print("ready failed")
        else:
            print("boot ok")

        # Title
        cdp_shot((SHOT_TITLE))
        print("wrote", SHOT_TITLE)

        # Steering: from the start line, ArrowLeft must move the truck
        # screen-left of the chase camera (and ArrowRight screen-right).
        steer = page.evaluate("""() => {
          const G = window.TOASTYKART;
          function probe(side) {
            if (G.selectTrack) G.selectTrack("suburb");
            G.resetRace(G.field);
            G.debug.startRaceNow();
            if (G.thawCam) G.thawCam();
            if (G.setCamMode) G.setCamMode("chase");
            const T = G.track, p = G.field.player;
            const start = T.pointAt(0);
            p.x = start.x; p.y = start.y;
            p.ang = Math.atan2(start.dy, start.dx);
            p.speed = 180;
            p.vx = Math.cos(p.ang) * 180;
            p.vy = Math.sin(p.ang) * 180;
            p.steer = 0; p.drifting = false; p.driftDir = 0; p.spinT = 0;
            G.field.karts.forEach(function (k) {
              if (k === p) return;
              k.x = p.x - Math.cos(p.ang) * 400;
              k.y = p.y - Math.sin(p.ang) * 400;
              k.speed = 0; k.vx = 0; k.vy = 0;
            });
            if (G.snapChaseCam) G.snapChaseCam();
            if (G.updateWorld) G.updateWorld(0.016, 0, G.field, "race");
            const ang0 = p.ang, x0 = p.x, y0 = p.y;
            const hx = Math.cos(ang0), hy = Math.sin(ang0);
            /* Chase cam looks along heading. Three.js Y-up lookAt right-vector in XZ is (-hy, hx). */
            const rx = -hy, ry = hx;
            const keys = G.input.keys;
            keys.accel = true;
            keys.left = (side === "left");
            keys.right = (side === "right");
            G.debug.tick(1.0, false);
            keys.accel = keys.left = keys.right = false;
            const dx = p.x - x0, dy = p.y - y0;
            const dAng = G.angWrap(p.ang - ang0);
            return {
              side: side,
              heading0: ang0,
              heading1: p.ang,
              dAng: dAng,
              lateral: dx * rx + dy * ry,
              ahead: dx * hx + dy * hy,
            };
          }
          const left = probe("left");
          const right = probe("right");
          G.resetRace(G.field);
          if (G.debug && G.debug.showroom) G.debug.showroom();
          return { left: left, right: right };
        }""")
        print("steer", steer)
        left = steer.get("left") or {}
        right = steer.get("right") or {}
        print(
            "steer numbers: left dAng={:.3f} lateral={:.2f} ahead={:.2f}; "
            "right dAng={:.3f} lateral={:.2f} ahead={:.2f}".format(
                left.get("dAng", 0), left.get("lateral", 0), left.get("ahead", 0),
                right.get("dAng", 0), right.get("lateral", 0), right.get("ahead", 0),
            )
        )
        if left.get("lateral", 0) >= -8:
            errors.append(f"ArrowLeft did not move screen-left relative to the chase camera: {left}")
        if right.get("lateral", 0) <= 8:
            errors.append(f"ArrowRight did not move screen-right relative to the chase camera: {right}")
        if left.get("dAng", 0) >= 0:
            errors.append(f"ArrowLeft should decrease heading (clockwise / screen-left): {left}")
        if right.get("dAng", 0) <= 0:
            errors.append(f"ArrowRight should increase heading (CCW / screen-right): {right}")
        if left.get("ahead", 0) < 20 or right.get("ahead", 0) < 20:
            errors.append(f"steer probe did not move forward: {steer}")

        # Close 3/4 of Coty's truck
        page.evaluate("() => window.TOASTYKART.debug.showroom()")
        page.wait_for_timeout(400)
        cdp_shot((SHOT_TRUCK))
        print("wrote", SHOT_TRUCK)

        # 8-angle watertight-body contact sheet
        data = page.evaluate("() => window.TOASTYKART.debug.orbitDataURL()")
        if data and data.startswith("data:image"):
            SHOT_ORBIT.write_bytes(base64.b64decode(data.split(",", 1)[1]))
            print("wrote", SHOT_ORBIT, SHOT_ORBIT.stat().st_size)
        else:
            errors.append("orbit sheet was empty")
        page.evaluate("() => window.TOASTYKART.debug.showroom()")
        page.wait_for_timeout(200)

        # Lineup of the field
        page.evaluate("() => window.TOASTYKART.debug.lineup()")
        page.wait_for_timeout(400)
        cdp_shot((SHOT_RIVALS))
        print("wrote", SHOT_RIVALS)

        # Wide scenery: palms, birds, distant coast / skyline
        page.evaluate("() => window.TOASTYKART.debug.frameScenery()")
        page.wait_for_timeout(250)
        cdp_shot((SHOT_SCENERY))
        print("wrote", SHOT_SCENERY)

        # Reset to a fresh race (lineup moved karts)
        page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.resetRace(G.field);
          G.debug.startRaceNow();
          G.debug.tick(2.6, true);
          const T = G.track, p = G.field.player;
          const s = T.nearestS(p.x, p.y);
          const pt = T.pointAt(s);
          p.x = pt.x; p.y = pt.y;
          p.ang = Math.atan2(pt.dy, pt.dx);
          p.speed = Math.max(p.speed, 160);
          if (G.snapChaseCam) G.snapChaseCam();
        }""")
        page.keyboard.down("ArrowUp")
        page.wait_for_timeout(350)
        moved_ok = page.evaluate("""() => {
          const p = window.TOASTYKART.field.player;
          return { speed: p.speed, onRoad: window.TOASTYKART.track.onRoad(p.x, p.y), place: p.place, n: window.TOASTYKART.field.karts.length };
        }""")
        print("pre-shot", moved_ok)

        info = page.evaluate("""() => {
          const G = window.TOASTYKART;
          const ks = G.field.karts.map(k => ({id:k.id,x:k.x,y:k.y,speed:k.speed,place:k.place,laps:k.laps}));
          const p = G.field.player;
          return {
            phase: G.debug.phase,
            timer: G.race.timer,
            playerSpeed: p.speed,
            moved: Math.hypot(p.x - G.track.pointAt(0).x, p.y - G.track.pointAt(0).y),
            rockets: G.field.projectiles.length,
            slicks: G.field.slicks.length,
            boostT: p.boostT,
            karts: ks,
          };
        }""")
        print("state", info)
        if info["phase"] != "race":
            errors.append(f"expected race phase, got {info['phase']}")
        if info["playerSpeed"] < 20 and info["moved"] < 30:
            errors.append(f"player did not seem to move: speed={info['playerSpeed']} moved={info['moved']}")
        if len(info["karts"]) < 7:
            errors.append(f"expected 7 racers, got {len(info['karts'])}")
        cdp_shot((SHOT_RACE))
        print("wrote", SHOT_RACE)

        rocket_now = page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.debug.giveItem('rocket');
          G.usePlayerItem();
          return G.field.projectiles.length;
        }""")
        print("rocket immediately", rocket_now)
        if rocket_now < 1:
            errors.append("Toast Rocket did not spawn")
        page.wait_for_timeout(200)
        page.evaluate("() => { window.TOASTYKART.debug.giveItem('butter'); window.TOASTYKART.usePlayerItem(); }")
        page.wait_for_timeout(80)
        page.evaluate("() => { window.TOASTYKART.debug.giveItem('lightbar'); window.TOASTYKART.usePlayerItem(); }")
        page.keyboard.down("ArrowLeft")
        page.keyboard.down("Shift")
        page.wait_for_timeout(400)
        page.keyboard.up("Shift")
        page.keyboard.up("ArrowLeft")
        page.wait_for_timeout(200)
        after = page.evaluate("""() => {
          const G = window.TOASTYKART, p = G.field.player;
          return { rockets: G.field.projectiles.length, slicks: G.field.slicks.length,
                   boostT: p.boostT, boostKind: p.boostKind, speed: p.speed };
        }""")
        print("items/drift", after)
        if after["slicks"] < 1:
            errors.append("Butter Blaster did not drop a slick")
        if after["boostT"] <= 0:
            errors.append("expected an active boost from lightbar or drift turbo")
        page.keyboard.up("ArrowUp")

        # Dealership smash: restore typ map, warp in, drive through, capture OH YEAH
        page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.resetRace(G.field);
          G.debug.startRaceNow();
          G.debug.warpToDealership();
        }""")
        page.keyboard.down("ArrowUp")
        # Run several frames so smash + shards + HUD pop land
        smashed = None
        for _ in range(8):
            page.wait_for_timeout(280)
            smashed = page.evaluate("""() => {
              const G = window.TOASTYKART;
              const glasses = (G.dealershipGroup && G.dealershipGroup.userData.glasses) || [];
              const hidden = glasses.filter(g => !g.visible).length;
              return {
                ohYeahT: G.ohYeahT || 0,
                hidden,
                shortcut: !!(G.track.dealership && G.track.dealership.shortcutOn),
                nGlass: glasses.length,
              };
            }""")
            if smashed["ohYeahT"] > 0 and smashed["hidden"] > 0:
                break
        print("smash", smashed)
        if not smashed or smashed["hidden"] < 1:
            errors.append(f"dealership glass did not break: {smashed}")
        if not smashed or smashed["ohYeahT"] <= 0:
            errors.append(f"OH YEAH pop did not trigger: {smashed}")
        if not smashed or not smashed["shortcut"]:
            errors.append(f"shortcut typ map did not open: {smashed}")
        page.evaluate("() => window.TOASTYKART.debug.frameSmash()")
        page.wait_for_timeout(200)
        cdp_shot((SHOT_SMASH))
        print("wrote", SHOT_SMASH)

        # resetRace must restore the typ map / glass
        restored = page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.resetRace(G.field);
          const glasses = (G.dealershipGroup && G.dealershipGroup.userData.glasses) || [];
          const hidden = glasses.filter(g => !g.visible).length;
          return {
            shortcut: !!(G.track.dealership && G.track.dealership.shortcutOn),
            hidden,
          };
        }""")
        print("restore", restored)

        # Puddle / Butter Blaster: exactly one spin, control back within 1.2s
        puddle = page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.selectTrack("suburb");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          const p = G.field.player;
          G.field.karts.forEach(function (k) {
            if (k === p) return;
            k.x = 40; k.y = 40; k.speed = 0; k.vx = 0; k.vy = 0;
          });
          p.spinT = 0; p.spinImmuneT = 0; p.spinCount = 0; p.alt = 0; p.vz = 0;
          p.speed = 140;
          p.vx = Math.cos(p.ang) * 140;
          p.vy = Math.sin(p.ang) * 140;
          G.field.slicks = [{ x: p.x, y: p.y, life: 8, age: 1, owner: null }];
          const dt = 1 / 60;
          let first = -1, back = -1;
          for (let i = 0; i < 240; i++) {
            G.updateField(G.field, dt, true);
            const t = (i + 1) * dt;
            if (p.spinCount > 0 && first < 0) first = t;
            if (first >= 0 && p.spinT <= 0 && back < 0) back = t;
          }
          return {
            spinCount: p.spinCount,
            first, back,
            controlIn: (first >= 0 && back >= 0) ? (back - first + 1 / 60) : -1,
            spinT: p.spinT,
            slicks: G.field.slicks.length,
          };
        }""")
        print("puddle", puddle)
        if puddle["spinCount"] != 1:
            errors.append(f"puddle should spin exactly once, got {puddle}")
        if puddle["controlIn"] < 0 or puddle["controlIn"] > 1.2:
            errors.append(f"control was not back within 1.2s after puddle spin: {puddle}")

        # gfx/physics pass: 3-tier drift boost + wall glance (vs dead stop)
        phys = page.evaluate("""() => {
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
          const drift = { tiers, held, boostT: p.boostT, kind: p.boostKind };
          keys.accel = false;

          G.selectTrack("surfcity"); G.resetRace(G.field); G.debug.startRaceNow();
          const Tw = G.track, walls = Tw.walls || [];
          let wall = null;
          function offset(w, sign) {
            const ca = Math.cos(w.ang), sa = Math.sin(w.ang);
            const d = (w.hd || 2) + 8;
            return { x: w.x - sa * d * sign, y: w.y + ca * d * sign, ang: w.ang + 0.35 * sign };
          }
          for (let i = 0; i < walls.length && !wall; i++) {
            const w = walls[i];
            for (const sign of [1, -1]) {
              const o = offset(w, sign);
              if (Tw.onRoad && !Tw.onRoad(o.x, o.y)) continue;
              const k = G.field.player;
              k.x = o.x; k.y = o.y; k.alt = (Tw.heightAt ? Tw.heightAt(o.x, o.y) : (w.y0 || 0));
              k.vz = 0; k.jumpId = -1; k._prevGround = k.alt;
              k.ang = o.ang; k.speed = 180; k.vx = Math.cos(o.ang)*180; k.vy = Math.sin(o.ang)*180;
              G.debug.tick(0.25, false);
              wall = { speed: k.speed, keep: k.speed / 180, onRoad: !!(Tw.onRoad && Tw.onRoad(k.x, k.y)) };
              break;
            }
          }
          return { drift, wall };
        }""")
        print("phys", phys)
        dtiers = {t.get("tier") for t in (phys.get("drift") or {}).get("tiers") or []}
        if not {1, 2, 3}.issubset(dtiers):
            errors.append(f"expected 3 drift tiers (mini/super/ultra), got {phys.get('drift')}")
        kind = (phys.get("drift") or {}).get("kind")
        if kind not in ("mini", "super", "ultra"):
            errors.append(f"drift release should grant mini/super/ultra boost, got {phys.get('drift')}")
        if ((phys.get("drift") or {}).get("boostT") or 0) < 0.4:
            errors.append(f"drift boost too short: {phys.get('drift')}")
        wall = phys.get("wall") or {}
        if (wall.get("keep") or 0) < 0.7:
            errors.append(f"wall should glance instead of a dead stop: {wall}")

        # Shortcut: drive the side road, lap still counts, time save vs the hook
        shortcut = page.evaluate("""() => {
          const G = window.TOASTYKART;
          const dt = 1 / 60;
          function parkAI() {
            G.field.karts.forEach(function (k) {
              if (k.isPlayer) return;
              k.x = 80; k.y = 80; k.speed = 0; k.vx = 0; k.vy = 0;
            });
          }
          function placeAt(s, speed, nextCheck) {
            const T = G.track, p = G.field.player, pt = T.pointAt(s);
            p.x = pt.x; p.y = pt.y;
            p.ang = Math.atan2(pt.dy, pt.dx);
            p.speed = speed; p.vx = Math.cos(p.ang) * speed; p.vy = Math.sin(p.ang) * speed;
            p.alt = 0; p.vz = 0; p.jumpId = -1; p.spinT = 0; p.spinImmuneT = 0;
            p.laps = 0; p.nextCheck = nextCheck; p.finished = false;
          }
          function driveUntil(pred, waypoints, maxT, speed) {
            const p = G.field.player;
            G._autoDrive = { pts: waypoints, i: 0, accel: true };
            if (speed) { p.speed = speed; p.vx = Math.cos(p.ang) * speed; p.vy = Math.sin(p.ang) * speed; }
            let t = 0;
            for (let i = 0; i < Math.ceil(maxT / dt); i++) {
              G.updateField(G.field, dt, true);
              t += dt;
              if (pred(p, t)) break;
            }
            G._autoDrive = null;
            return t;
          }

          G.selectTrack("suburb");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          const T = G.track, sc = T.shortcut, p = G.field.player;
          if (!sc) return { ok: false, reason: "no shortcut on track" };
          const typSide = T.typeAt(sc.waypoints[1].x, sc.waypoints[1].y);
          const typWater = T.typeAt(sc.lake.x, sc.lake.y);
          const typLand = T.typeAt(sc.landing.x, sc.landing.y);
          const typMain = T.typeAt(sc.entry.x, sc.entry.y);

          function arrived(pl) {
            if ((pl.alt || 0) > 0.12) return false;
            if (G.dist(pl.x, pl.y, sc.landing.x, sc.landing.y) < 70) return true;
            return pl.y > 1460 && pl.x > 560 && pl.x < 720 && !(T.isWater && T.isWater(pl.x, pl.y));
          }
          /* Main-hook time: a ghost glued to the racing line, slowed by curvature
             (auto-steer through the tight chicane is too noisy for a fair clock). */
          function timeMainLine() {
            let s = sc.s0, speed = 190, t = 0;
            const end = sc.s1;
            let need = end - s; if (need < 0) need += T.total;
            let travelled = 0;
            for (let i = 0; i < 20 * 60; i++) {
              const pt = T.pointAt(s);
              const ahead = T.pointAt(s + 36);
              const turn = Math.abs(G.angWrap(Math.atan2(ahead.dy, ahead.dx) - Math.atan2(pt.dy, pt.dx)));
              const cap = turn > 0.2 ? 130 : (turn > 0.1 ? 160 : 200);
              if (speed < cap) speed = Math.min(cap, speed + 55 * dt);
              else speed = Math.max(cap, speed - 80 * dt);
              s += speed * dt;
              travelled += speed * dt;
              t += dt;
              if (travelled >= need) break;
            }
            return t;
          }
          const mainT = timeMainLine();

          G.resetRace(G.field);
          G.debug.startRaceNow();
          parkAI();
          const p2 = G.field.player;
          const ent = T.pointAt(sc.s0);
          p2.x = ent.x; p2.y = ent.y;
          p2.ang = Math.atan2(sc.waypoints[1].y - ent.y, sc.waypoints[1].x - ent.x);
          p2.speed = 210; p2.vx = Math.cos(p2.ang) * 210; p2.vy = Math.sin(p2.ang) * 210;
          p2.alt = 0; p2.vz = 0; p2.jumpId = -1; p2.spinT = 0; p2.laps = 0; p2.nextCheck = 11; p2.finished = false;
          const scPts = (sc.waypoints || []).map(function (w) { return { x: w.x, y: w.y, r: 32 }; });
          const cutT = driveUntil(function (pl) { return arrived(pl); }, scPts, 12, 210);
          /* Let the jump fully settle so skip-check / SHORTCUT! can fire. */
          for (let i = 0; i < 45; i++) {
            G.updateField(G.field, dt, true);
            if ((p2.alt || 0) <= 0 && (G.shortcutT || 0) > 0) break;
          }

          const afterLand = {
            laps: p2.laps, nextCheck: p2.nextCheck,
            shortcutT: G.shortcutT || 0, shortcutOn: !!(T.dealership && T.dealership.shortcutOn),
            smashed: !!(T.dealership && T.dealership.smashed),
            x: p2.x, y: p2.y, alt: p2.alt,
          };
          /* Cross the start/finish from behind, heading down the straight. */
          const start = T.pointAt(0);
          const approach = { x: start.x - start.dx * 70, y: start.y - start.dy * 70, r: 28 };
          const past = { x: start.x + start.dx * 90, y: start.y + start.dy * 90, r: 30 };
          /* Place just west of the line on the home straight so the gate can fire. */
          p2.x = approach.x; p2.y = approach.y;
          p2.ang = Math.atan2(start.dy, start.dx);
          p2.speed = 180; p2.vx = Math.cos(p2.ang) * 180; p2.vy = Math.sin(p2.ang) * 180;
          p2.alt = 0; p2.vz = 0; p2._alongStart = -80;
          driveUntil(function (pl) { return pl.laps >= 1; }, [past], 6, 180);

          return {
            typSide, typWater, typLand, typMain,
            TYPE: T.TYPE,
            mainT, cutT, saved: mainT - cutT,
            laps: p2.laps, nextCheck: p2.nextCheck,
            afterLand,
            reachedLand: afterLand.alt <= 0 && (afterLand.shortcutT > 0 || afterLand.nextCheck % 12 === 0),
          };
        }""")
        print("shortcut", shortcut)
        if not shortcut or shortcut.get("typSide") != shortcut.get("TYPE", {}).get("ROAD", 1):
            # typSide should be ROAD (1)
            typ = (shortcut or {}).get("TYPE") or {}
            if not shortcut or shortcut.get("typSide") not in (typ.get("ROAD"), 1):
                errors.append(f"side road typ is not ROAD: {shortcut}")
        typ = (shortcut or {}).get("TYPE") or {}
        if shortcut and shortcut.get("typWater") != typ.get("WATER", 5):
            errors.append(f"lake typ is not WATER: {shortcut}")
        if shortcut and shortcut.get("typLand") not in (typ.get("ROAD"), 1):
            errors.append(f"landing typ is not ROAD: {shortcut}")
        if not shortcut or not shortcut.get("reachedLand"):
            errors.append(f"shortcut drive did not land: {shortcut}")
        after = (shortcut or {}).get("afterLand") or {}
        if after.get("laps", 0) >= 1:
            errors.append(f"shortcut lap completed on touchdown; it should only count at the start line: {shortcut}")
        if not shortcut or shortcut.get("laps", 0) < 1:
            errors.append(f"shortcut lap did not count after crossing start: {shortcut}")
        if not shortcut or shortcut.get("saved", 0) <= 0.15:
            errors.append(f"shortcut did not save time vs the main hook: {shortcut}")

        # Entrance + mid-jump screenshots
        page.keyboard.up("ArrowUp")
        page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.selectTrack("suburb");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          const T = G.track, p = G.field.player, sc = T.shortcut;
          if (sc) {
            p.x = sc.entry.x; p.y = sc.entry.y;
            p.ang = Math.atan2(sc.waypoints[1].y - sc.entry.y, sc.waypoints[1].x - sc.entry.x);
            p.speed = 160;
          }
          G.debug.frameShortcutEntrance();
        }""")
        page.wait_for_timeout(180)
        cdp_shot((SHOT_SHORTCUT_ENTER))
        print("wrote", SHOT_SHORTCUT_ENTER)
        page.evaluate("() => window.TOASTYKART.debug.frameShortcutJump()")
        page.wait_for_timeout(180)
        cdp_shot((SHOT_SHORTCUT_JUMP))
        print("wrote", SHOT_SHORTCUT_JUMP)
        page.evaluate("""() => {
          const G = window.TOASTYKART;
          if (G.thawCam) G.thawCam();
          G.resetRace(G.field);
        }""")

        # Side-by-side compare: each ref photo next to a matching in-game angle
        from PIL import Image, ImageDraw, ImageFont
        shots = []
        labels = [("front34", ROOT / "ref" / "crash-dealership.jpg", "Front 3/4"),
                  ("rear", ROOT / "ref" / "coty-truck-rear.jpg", "Rear"),
                  ("night", ROOT / "ref" / "coty-truck-night.jpg", "Night front")]
        page.evaluate("() => { const G = window.TOASTYKART; G.resetRace(G.field); G.debug.showroom(); }")
        page.wait_for_timeout(200)
        tmp = ROOT / "test-results"
        tmp.mkdir(exist_ok=True)
        for key, refp, title in labels:
            page.evaluate(f"() => window.TOASTYKART.debug.frameCompare({key!r})")
            page.wait_for_timeout(180)
            dest = tmp / f"compare-{key}.png"
            cdp_shot((dest))
            shots.append((title, refp, dest))
        page.evaluate("() => window.TOASTYKART.debug.restoreAfterCompare()")
        # composite 3 rows, ref | in-game, 640x360 each cell
        cw, ch = 640, 360
        canvas = Image.new("RGB", (cw * 2 + 24, ch * 3 + 48 + 24), (12, 10, 16))
        draw = ImageDraw.Draw(canvas)
        try:
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18)
        except Exception:
            font = ImageFont.load_default()
        for i, (title, refp, dest) in enumerate(shots):
            y = 36 + i * (ch + 8)
            ref = Image.open(refp).convert("RGB")
            game = Image.open(dest).convert("RGB")
            # cover-fit
            def fit(im, w, h):
                sc = max(w / im.width, h / im.height)
                im = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.Resampling.LANCZOS)
                x = (im.width - w) // 2
                y0 = (im.height - h) // 2
                return im.crop((x, y0, x + w, y0 + h))
            canvas.paste(fit(ref, cw, ch), (8, y))
            canvas.paste(fit(game, cw, ch), (16 + cw, y))
            draw.text((12, y + 6), f"REF  {title}", fill=(255, 212, 0), font=font)
            draw.text((16 + cw + 8, y + 6), f"IN-GAME  {title}", fill=(255, 212, 0), font=font)
        canvas.save(SHOT_COMPARE, "PNG")
        print("wrote", SHOT_COMPARE, SHOT_COMPARE.stat().st_size)

        # Art reference vs in-game front-left 3/4 (lounge skeleton on the hood)
        page.evaluate("() => { const G = window.TOASTYKART; G.resetRace(G.field); G.debug.showroom(); G.debug.frameArtCompare(); }")
        page.wait_for_timeout(220)
        art_game = tmp / "compare-art-game.png"
        cdp_shot((art_game))
        art_ref = ROOT / "ref" / "model-ref.png"
        art_canvas = Image.new("RGB", (cw * 2 + 24, ch + 48), (12, 10, 16))
        ad = ImageDraw.Draw(art_canvas)
        refim = Image.open(art_ref).convert("RGB")
        # Focus the tall illustration on the truck
        rw, rh = refim.size
        refim = refim.crop((int(rw * 0.02), int(rh * 0.30), int(rw * 0.98), int(rh * 0.70)))
        gameim = Image.open(art_game).convert("RGB")
        def contain(im, w, h, bg=(40, 28, 58)):
            sc = min(w / im.width, h / im.height)
            im = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.Resampling.LANCZOS)
            canvas = Image.new("RGB", (w, h), bg)
            canvas.paste(im, ((w - im.width) // 2, (h - im.height) // 2))
            return canvas
        art_canvas.paste(contain(refim, cw, ch), (8, 36))
        art_canvas.paste(contain(gameim, cw, ch, (30, 22, 48)), (16 + cw, 36))
        ad.text((12, 10), "REF  illustration", fill=(255, 212, 0), font=font)
        ad.text((16 + cw + 8, 10), "IN-GAME  front-right 3/4", fill=(255, 212, 0), font=font)
        art_canvas.save(SHOT_ART, "PNG")
        print("wrote", SHOT_ART, SHOT_ART.stat().st_size)

        page.evaluate("() => window.TOASTYKART.debug.frameRear()")
        page.wait_for_timeout(180)
        cdp_shot((SHOT_REAR))
        print("wrote", SHOT_REAR)
        page.evaluate("() => window.TOASTYKART.debug.restoreAfterCompare()")
        if restored["shortcut"]:
            errors.append("resetRace did not restore the shortcut typ map")
        if restored["hidden"] > 0:
            errors.append("resetRace did not restore dealership glass")

        # Skullz Graveyard: selectable second track, race + wide scenery
        gy = page.evaluate("""() => {
          const G = window.TOASTYKART;
          G.selectTrack("graveyard");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          const T = G.track;
          const kinds = {};
          (T.props || []).forEach((p) => { kinds[p.kind] = (kinds[p.kind] || 0) + 1; });
          const start = T.pointAt(0);
          return {
            id: T.id, theme: T.theme, name: T.displayName,
            items: (T.items || []).length,
            jumps: (T.jumps || []).length,
            tombstones: kinds.tombstone || 0,
            crypt: kinds.crypt || 0,
            onRoad: T.onRoad(start.x, start.y),
            karts: G.field.karts.length,
          };
        }""")
        print("graveyard", gy)
        if gy["id"] != "graveyard":
            errors.append(f"selectTrack did not load Skullz Graveyard: {gy}")
        if gy["items"] < 4:
            errors.append(f"graveyard is missing item boxes: {gy}")
        if gy["jumps"] < 2:
            errors.append(f"graveyard is missing jumps: {gy}")
        if gy["tombstones"] < 20 or gy["crypt"] < 1:
            errors.append(f"graveyard scenery is thin: {gy}")
        if not gy["onRoad"]:
            errors.append("graveyard start is not on the road")
        if gy["karts"] != 7:
            errors.append(f"graveyard field is short: {gy}")
        page.evaluate("""() => {
          const G = window.TOASTYKART, T = G.track, p = G.field.player;
          const s = T.nearestS(p.x, p.y);
          const pt = T.pointAt(s);
          p.x = pt.x; p.y = pt.y;
          p.ang = Math.atan2(pt.dy, pt.dx);
          p.speed = Math.max(p.speed, 170);
          /* spread rivals ahead on the racing line so the shot is a race, not a pile-up */
          G.field.karts.forEach(function (k, i) {
            if (k === p) return;
            const a = T.pointAt((s + 70 + i * 50) % T.total);
            k.x = a.x; k.y = a.y;
            k.ang = Math.atan2(a.dy, a.dx);
            k.speed = 140;
          });
          G.ohYeahT = 0;
          G.shakeT = 0;
          if (G.snapChaseCam) G.snapChaseCam();
        }""")
        page.keyboard.down("ArrowUp")
        page.wait_for_timeout(900)
        page.evaluate("() => { const G = window.TOASTYKART; G.ohYeahT = 0; G.shakeT = 0; }")
        page.wait_for_timeout(60)
        cdp_shot((SHOT_GRAVEYARD))
        print("wrote", SHOT_GRAVEYARD)
        page.evaluate("() => window.TOASTYKART.debug.frameGraveyardWide()")
        page.wait_for_timeout(200)
        cdp_shot((SHOT_GRAVEYARD_WIDE))
        print("wrote", SHOT_GRAVEYARD_WIDE)
        page.evaluate("() => { const G = window.TOASTYKART; G.selectTrack('suburb'); G.resetRace(G.field); }")

        # Toaster Tide Run: full auto lap, no fall-through, shortcut saves time, no false lap
        tide = page.evaluate("""() => {
          const G = window.TOASTYKART;
          const dt = 1 / 60;
          if (!G.selectTrack) return { ok: false, reason: "no selectTrack" };
          const cat = (G.TRACK_CATALOG || []).map(function (t) { return t.id; });
          G.selectTrack("surfcity");
          G.resetRace(G.field);
          G.debug.startRaceNow();
          const T = G.track, p = G.field.player;
          if (!T || T.id !== "surfcity") return { ok: false, reason: "track not loaded", id: T && T.id, catalog: cat };
          const start = T.pointAt(0);
          function parkAI() {
            G.field.karts.forEach(function (k) {
              if (k === p) return;
              k.x = 80; k.y = 80; k.speed = 0; k.vx = 0; k.vy = 0; k.alt = 0;
            });
          }
          function placeAt(s, speed, nextCheck) {
            const pt = T.pointAt(((s % T.total) + T.total) % T.total);
            p.x = pt.x; p.y = pt.y;
            p.ang = Math.atan2(pt.dy, pt.dx);
            p.speed = speed;
            p.vx = Math.cos(p.ang) * speed; p.vy = Math.sin(p.ang) * speed;
            p.alt = T.heightAt ? T.heightAt(p.x, p.y) : 0;
            p.vz = 0; p.jumpId = -1; p.spinT = 0; p.spinImmuneT = 0;
            p.laps = 0; p.nextCheck = nextCheck; p.finished = false;
            p._onShortcutJump = false;
            p.s = T.nearestS(p.x, p.y);
            if (G.shortcutT) G.shortcutT = 0;
          }
          function pathPts(fromS, toS, step, r) {
            const pts = [];
            let s = fromS;
            const end = toS < fromS ? toS + T.total : toS;
            for (; s <= end; s += step) {
              const pt = T.pointAt(s);
              pts.push({ x: pt.x, y: pt.y, r: r || 36 });
            }
            return pts;
          }
          parkAI();
          placeAt(0, 190, 1);
          const loopPts = pathPts(0, T.total + 80, 70, 40);
          G._autoDrive = { pts: loopPts, i: 0, accel: true };
          let t = 0, minDeck = 99, fell = 0, maxAlt = 0, waterHits = 0, medianCross = 0;
          let lastLane = null;
          for (let i = 0; i < Math.ceil(55 / dt); i++) {
            G.updateField(G.field, dt, true);
            t += dt;
            const g = T.heightAt ? T.heightAt(p.x, p.y) : 0;
            maxAlt = Math.max(maxAlt, p.alt || 0);
            if (T.onRoad(p.x, p.y) && g > 4) {
              const gap = g - (p.alt || 0);
              if (gap > minDeck) {}
              minDeck = Math.min(minDeck, (p.alt || 0) - g);
              if (gap > 4) fell++;
            }
            if (T.isWater && T.isWater(p.x, p.y) && (p.alt || 0) < 1) waterHits++;
            if (p.laps >= 1) break;
          }
          G._autoDrive = null;
          const lapOk = p.laps >= 1;
          const lapTime = t;

          /* Shortcut vs hairpin: start just before entry, same nextCheck. */
          const sc = T.shortcut;
          let saved = 0, scLanded = false, falseLap = false, typBoard = -1, typWater = -1, typLand = -1;
          if (sc && sc.entry && sc.landing) {
            typBoard = T.typeAt(sc.waypoints[1].x, sc.waypoints[1].y);
            typWater = T.typeAt(sc.lake.x, sc.lake.y);
            typLand = T.typeAt(sc.landing.x, sc.landing.y);
            const entryS = T.nearestS(sc.entry.x, sc.entry.y);
            /* Main-route time: entry -> around island hairpin -> landing s */
            parkAI();
            placeAt(entryS - 40, 200, 3);
            const mainPts = pathPts(entryS - 40, sc.landing.s + 30, 50, 36);
            G._autoDrive = { pts: mainPts, i: 0, accel: true };
            let tMain = 0;
            for (let i = 0; i < Math.ceil(20 / dt); i++) {
              G.updateField(G.field, dt, true);
              tMain += dt;
              if (G.dist(p.x, p.y, sc.landing.x, sc.landing.y) < 40 && (p.alt || 0) <= (T.heightAt ? T.heightAt(p.x, p.y) : 0) + 1.2) break;
            }
            G._autoDrive = null;

            parkAI();
            placeAt(entryS - 40, 200, 3);
            const laps0 = p.laps, nc0 = p.nextCheck;
            const scPts = (sc.waypoints || []).map(function (w) { return { x: w.x, y: w.y, r: 32 }; });
            scPts.push({ x: sc.landing.x, y: sc.landing.y, r: 36 });
            G._autoDrive = { pts: scPts, i: 0, accel: true };
            let tSc = 0, afterLand = null;
            for (let i = 0; i < Math.ceil(16 / dt); i++) {
              G.updateField(G.field, dt, true);
              tSc += dt;
              if ((p._onShortcutJump || (G.shortcutT || 0) > 0 || G.dist(p.x, p.y, sc.landing.x, sc.landing.y) < 42) && (p.alt || 0) <= (T.heightAt ? T.heightAt(p.x, p.y) : 0) + 0.6) {
                afterLand = { laps: p.laps, nextCheck: p.nextCheck, alt: p.alt, shortcutT: G.shortcutT || 0 };
                if ((G.shortcutT || 0) > 0 || G.dist(p.x, p.y, sc.landing.x, sc.landing.y) < 42) break;
              }
            }
            G._autoDrive = null;
            scLanded = !!(afterLand);
            falseLap = !!(afterLand && afterLand.laps > laps0);
            saved = tMain - tSc;
            /* Finish the lap on the official line after the shortcut landing. */
            if (afterLand) {
              const rest = pathPts(sc.landing.s, T.total + 40, 70, 40);
              G._autoDrive = { pts: rest, i: 0, accel: true };
              for (let i = 0; i < Math.ceil(30 / dt); i++) {
                G.updateField(G.field, dt, true);
                if (p.laps >= 1) break;
              }
              G._autoDrive = null;
            }
          }

          return {
            ok: true,
            catalog: cat,
            id: T.id, name: T.displayName, items: (T.items || []).length,
            walls: (T.walls || []).length,
            hasHeight: typeof T.heightAt === "function",
            startOnRoad: T.onRoad(start.x, start.y),
            startAlt: T.heightAt(start.x, start.y),
            crestH: T.heightAt((T.crestOut || start).x, (T.crestOut || start).y),
            lapOk: lapOk, lapTime: lapTime, minDeck: minDeck, fell: fell,
            maxAlt: maxAlt, waterHits: waterHits, laps: p.laps, nextCheck: p.nextCheck,
            typBoard: typBoard, typWater: typWater, typLand: typLand, TYPE: T.TYPE,
            scLanded: scLanded, falseLap: falseLap, saved: saved, postLaps: p.laps,
          };
        }""")
        print("tide", tide)
        if not tide or not tide.get("ok"):
            errors.append(f"Tide Run failed to load: {tide}")
        else:
            if tide.get("id") != "surfcity":
                errors.append(f"selectTrack did not load Tide Run: {tide}")
            if "surfcity" not in (tide.get("catalog") or []):
                errors.append(f"TRACK_CATALOG missing surfcity: {tide.get('catalog')}")
            if tide.get("items", 0) < 6:
                errors.append(f"Tide Run is missing item boxes: {tide}")
            if not tide.get("startOnRoad"):
                errors.append("Tide Run start is not on the road")
            if not tide.get("hasHeight"):
                errors.append("Tide Run has no heightAt")
            if (tide.get("crestH") or 0) < 8:
                errors.append(f"Tide Run crest is too low: {tide.get('crestH')}")
            if (tide.get("walls") or 0) < 8:
                errors.append(f"Tide Run median walls missing: {tide}")
            if not tide.get("lapOk"):
                errors.append(f"Tide Run auto lap did not complete: {tide}")
            if (tide.get("fell") or 0) > 8:
                errors.append(f"kart fell through the Tide Run bridge: {tide}")
            typ = tide.get("TYPE") or {}
            if tide.get("typBoard") not in (typ.get("ROAD"), 1):
                errors.append(f"shortcut boardwalk typ is not ROAD: {tide}")
            if tide.get("typWater") not in (typ.get("WATER"), 5):
                errors.append(f"shortcut marsh typ is not WATER: {tide}")
            if tide.get("typLand") not in (typ.get("ROAD"), 1):
                errors.append(f"shortcut landing typ is not ROAD: {tide}")
            if tide.get("falseLap"):
                errors.append(f"shortcut counted a lap on touchdown: {tide}")
            if not tide.get("scLanded"):
                errors.append(f"shortcut drive did not land: {tide}")
            if (tide.get("saved") or 0) <= 0.15:
                errors.append(f"shortcut did not save time vs the hairpin: {tide}")
            if (tide.get("postLaps") or 0) < 1:
                errors.append(f"shortcut lap did not count after crossing start: {tide}")

        page.evaluate("() => { const G = window.TOASTYKART; G.selectTrack('suburb'); G.resetRace(G.field); }")

        page.keyboard.up("ArrowUp")
        browser.close()

    before_path = ROOT / "review" / "gfx5-metrics-before.json"
    if before_path.exists():
        try:
            before = json.loads(before_path.read_text())
            print("metrics before vs this run (steer/phys printed above; baseline file):")
            bsteer = before.get("steer") or {}
            print("  baseline steer L/R dAng", (bsteer.get("left") or {}).get("dAng"), (bsteer.get("right") or {}).get("dAng"),
                  "drift", before.get("drift"), "wall", (before.get("extra") or {}).get("wall"))
        except Exception as e:
            print("could not read baseline metrics", e)

    print("console lines:", len(logs))
    for line in logs:
        print(" ", line)
    if errors:
        print("FAIL errors:")
        for e in errors:
            print(" ", e)
        sys.exit(1)
    print("PASS")

if __name__ == "__main__":
    main()
