#!/usr/bin/env python3
"""Mobile/touch control checks: real TouchEvents, multi-touch, chrome, audio."""
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"

from playwright.sync_api import sync_playwright
try:
    sys.stdout.reconfigure(line_buffering=True)
except Exception:
    pass

CHROME_ARGS = [
    "--allow-file-access-from-files",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
]

errors = []


def launch_page(p, w, h, dpr=1):
    launch = dict(args=CHROME_ARGS)
    if os.path.exists("/usr/local/bin/box-chrome"):
        launch["executable_path"] = "/usr/local/bin/box-chrome"
    browser = p.chromium.launch(**launch)
    context = browser.new_context(
        viewport={"width": w, "height": h},
        has_touch=True,
        is_mobile=True,
        device_scale_factor=dpr,
    )
    page = context.new_page()
    page.add_init_script("try { localStorage.removeItem('tt-kart-touch-help'); } catch (e) {}")
    page.goto(INDEX.resolve().as_uri(), wait_until="load")
    page.wait_for_timeout(1600)
    ready = page.evaluate("() => !!(window.TOASTYKART && window.TOASTYKART.ready && window.THREE)")
    if not ready:
        errors.append(f"game did not boot at {w}x{h}")
    pump(page, 1)
    return browser, page


def chrome_ok(page, label):
    info = page.evaluate("""() => {
      const vp = document.querySelector('meta[name=viewport]');
      const cs = getComputedStyle(document.body);
      const wrap = document.getElementById('wrap');
      const wcs = wrap ? getComputedStyle(wrap) : null;
      const G = window.TOASTYKART;
      return {
        viewport: vp ? vp.getAttribute('content') : '',
        touchAction: cs.touchAction,
        userSelect: cs.userSelect,
        callout: cs.webkitTouchCallout || cs.getPropertyValue('-webkit-touch-callout'),
        wrapAction: wcs ? wcs.touchAction : '',
        showTouch: !!G.showTouch,
        touchHelp: !!G.touchHelp,
        audio: !!(G.audio && G.audio.ready && G.audio.ready()),
        phase: G.debug && G.debug.phase,
      };
    }""")
    print(label, "chrome", info)
    if "user-scalable=no" not in (info["viewport"] or ""):
        errors.append(f"{label}: viewport missing user-scalable=no")
    if info["touchAction"] != "none":
        errors.append(f"{label}: body touch-action is {info['touchAction']!r}")
    if info["userSelect"] not in ("none", "None"):
        errors.append(f"{label}: user-select is {info['userSelect']!r}")
    css = page.evaluate("() => (document.querySelector('style')||{}).textContent || ''")
    if str(info["callout"]).lower() not in ("none", "") or "-webkit-touch-callout:none" not in css.replace(" ", "").replace("\n",""):
        if "-webkit-touch-callout:none" not in css.replace(" ", ""):
            errors.append(f"{label}: -webkit-touch-callout is {info['callout']!r} and missing from CSS")
    if not info["showTouch"]:
        errors.append(f"{label}: showTouch should be true on a touch device")
    return info


def pump(page, n=2):
    page.evaluate("""(n) => {
      const G = window.TOASTYKART;
      for (let i = 0; i < n; i++) {
        if (G.debug && G.debug.pump) G.debug.pump();
        else if (G.renderFrame) G.renderFrame(G.debug.phase, G.field, G.race, 0);
      }
    }""", n)
    page.wait_for_timeout(16)


def buttons(page):
    return page.evaluate("""() => (window.TOASTYKART.touchButtons || []).map(b => ({
      id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, label: b.label, trackId: b.trackId || null
    }))""")


def tap_css(page, x, y):
    page.evaluate(
        """([x, y]) => {
          const hud = document.getElementById('hud');
          const r = hud.getBoundingClientRect();
          const cx = r.left + x, cy = r.top + y;
          const t = new Touch({
            identifier: 99, target: hud, clientX: cx, clientY: cy,
            pageX: cx, pageY: cy, screenX: cx, screenY: cy, radiusX: 12, radiusY: 12, force: 1
          });
          const opts = { bubbles: true, cancelable: true, touches: [t], targetTouches: [t], changedTouches: [t] };
          hud.dispatchEvent(new TouchEvent('touchstart', opts));
          hud.dispatchEvent(new TouchEvent('touchend', {
            bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [t]
          }));
        }""",
        [x, y],
    )
    page.wait_for_timeout(80)


def hold_ids(page, ids, ms):
    page.evaluate(
        """(ids) => {
          const G = window.TOASTYKART;
          const hud = document.getElementById('hud');
          const r = hud.getBoundingClientRect();
          const touches = ids.map((id, i) => {
            const b = (G.touchButtons || []).find(btn => btn.id === id);
            if (!b) throw new Error('missing button ' + id);
            const cx = r.left + b.x + b.w / 2, cy = r.top + b.y + b.h / 2;
            return new Touch({
              identifier: i + 1, target: hud, clientX: cx, clientY: cy,
              pageX: cx, pageY: cy, screenX: cx, screenY: cy, radiusX: 12, radiusY: 12, force: 1
            });
          });
          window.__tkTouches = touches;
          hud.dispatchEvent(new TouchEvent('touchstart', {
            bubbles: true, cancelable: true,
            touches, targetTouches: touches, changedTouches: touches
          }));
        }""",
        ids,
    )
    page.evaluate("""(ms) => {
      const G = window.TOASTYKART;
      if (G.debug && G.debug.tick) G.debug.tick(ms / 1000, false);
      else if (G.renderFrame) G.renderFrame(G.debug.phase, G.field, G.race, 0);
    }""", ms)
    page.wait_for_timeout(30)
    state = page.evaluate("""() => {
      const G = window.TOASTYKART;
      const p = G.field.player;
      return {
        speed: p.speed, ang: p.ang,
        accel: G.input.down('accel'), left: G.input.down('left'), right: G.input.down('right'),
        drift: G.input.down('drift'), brake: G.input.down('brake'),
      };
    }""")
    page.evaluate("""() => {
      const hud = document.getElementById('hud');
      const touches = window.__tkTouches || [];
      hud.dispatchEvent(new TouchEvent('touchend', {
        bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: touches
      }));
      window.__tkTouches = null;
    }""")
    return state


def check_min_size(btns, label, required=("start", "left", "right", "accel", "brake", "drift", "item", "tilt", "track", "crt", "helpok")):
    seen = {}
    for b in btns:
        if b["id"] in required or b["id"] in ("track", "helpok", "start"):
            seen.setdefault(b["id"], []).append(b)
            if b["id"] == "helpok" and b["w"] > 300:
                continue  # full-screen dismiss target
            if b["w"] < 44 or b["h"] < 44:
                errors.append(f"{label}: {b['id']} is {b['w']:.1f}x{b['h']:.1f}, need >= 44")
    return seen


def main():
    url = INDEX.resolve().as_uri()
    print("testing", url)
    with sync_playwright() as p:
        # Portrait: help, chrome, menu tap, sizes
        browser, page = launch_page(p, 390, 844, 1)
        info = chrome_ok(page, "14-portrait")
        if not info.get("touchHelp"):
            errors.append("14-portrait: how-to-play overlay should appear on first visit")
        btns = buttons(page)
        check_min_size(btns, "14-portrait-help")
        print("14-portrait help buttons", [(b["id"], round(b["w"]), round(b["h"])) for b in btns])
        # dismiss how-to
        page.touchscreen.tap(195, 422)
        page.wait_for_timeout(80)
        pump(page, 1)
        after = page.evaluate("""() => ({
          help: !!window.TOASTYKART.touchHelp,
          audio: !!(window.TOASTYKART.audio && window.TOASTYKART.audio.ready && window.TOASTYKART.audio.ready()),
          phase: window.TOASTYKART.debug.phase,
        })""")
        print("after help tap", after)
        if after["help"]:
            errors.append("14-portrait: how-to overlay did not dismiss")
        if not after["audio"]:
            errors.append("14-portrait: audio did not unlock on first tap")
        if after["phase"] != "title":
            errors.append(f"14-portrait: first help tap should not start the race, phase={after['phase']}")

        btns = buttons(page)
        print("14-portrait title buttons", [(b["id"], round(b["w"]), round(b["h"]), b.get("label")) for b in btns])
        check_min_size(btns, "14-portrait-title")
        ids = {b["id"] for b in btns}
        for need in ("start", "track", "crt"):
            if need not in ids:
                errors.append(f"14-portrait: missing title button {need}")

        # Tap Tide Run / Surf City if present, else first non-selected track
        tracks = [b for b in btns if b["id"] == "track"]
        pick = None
        for b in tracks:
            if b.get("trackId") == "surfcity":
                pick = b
                break
        if not pick and tracks:
            pick = tracks[-1]
        if pick:
            tap_css(page, pick["x"] + pick["w"] / 2, pick["y"] + pick["h"] / 2)
            page.wait_for_timeout(80)
            pump(page, 1)
            tid = page.evaluate("() => window.TOASTYKART.trackId")
            print("selected track", tid, "wanted", pick.get("trackId"))
            if pick.get("trackId") and tid != pick["trackId"]:
                errors.append(f"14-portrait: track tap did not select {pick['trackId']} (got {tid})")

        start = next((b for b in buttons(page) if b["id"] == "start"), None)
        if not start:
            errors.append("14-portrait: no PRESS START button after dismiss")
        else:
            tap_css(page, start["x"] + start["w"] / 2, start["y"] + start["h"] / 2)
            page.wait_for_timeout(80)
            pump(page, 1)
            phase = page.evaluate("() => window.TOASTYKART.debug.phase")
            print("after start tap", phase)
            if phase not in ("countdown", "race"):
                errors.append(f"14-portrait: PRESS START left phase={phase}")
        browser.close()

        # Landscape + SE portrait: race controls, accel, multi-touch
        for label, w, h, dpr in (("se-landscape", 667, 375, 1), ("14-landscape", 844, 390, 1), ("se-portrait", 375, 667, 1)):
            browser, page = launch_page(p, w, h, dpr)
            chrome_ok(page, label)
            # skip help via API so we can jump into a race cleanly
            page.evaluate("() => { if (window.TOASTYKART.dismissTouchHelp) window.TOASTYKART.dismissTouchHelp(); }")
            pump(page, 1)
            btns = buttons(page)
            print(label, "title", [(b["id"], round(b["w"]), round(b["h"])) for b in btns])
            check_min_size(btns, label + "-title")

            page.evaluate("""() => {
              const G = window.TOASTYKART;
              if (G.dismissTouchHelp) G.dismissTouchHelp();
              G.resetRace(G.field);
              G.debug.startRaceNow();
            }""")
            page.wait_for_timeout(200)
            pump(page, 1)  # render once so the race layout is on G.touchButtons even when the box is slow
            btns = buttons(page)
            print(label, "race", [(b["id"], round(b["w"]), round(b["h"])) for b in btns])
            check_min_size(btns, label + "-race")
            ids = {b["id"] for b in btns}
            for need in ("left", "right", "accel", "brake", "drift", "item", "tilt"):
                if need not in ids:
                    errors.append(f"{label}: missing race button {need}")

            # Hold GAS with a real TouchEvent — truck must accelerate
            before = page.evaluate("() => window.TOASTYKART.field.player.speed")
            st = hold_ids(page, ["accel"], 500)
            print(label, "gas", before, "->", st)
            if not st["accel"]:
                errors.append(f"{label}: accel touch was not held (input.down accel false)")
            if st["speed"] <= before + 20:
                errors.append(f"{label}: GAS did not accelerate (speed {before:.1f} -> {st['speed']:.1f})")

            # Multi-touch: GAS + LEFT (+ DRIFT) must steer while accelerating
            page.evaluate("""() => {
              const G = window.TOASTYKART;
              const p = G.field.player;
              p.speed = 160; p.steer = 0; p.drifting = false; p.spinT = 0;
            }""")
            ang0 = page.evaluate("() => window.TOASTYKART.field.player.ang")
            st = hold_ids(page, ["accel", "left", "drift"], 500)
            ang1 = st["ang"]
            dang = (ang1 - ang0 + 3.14159) % 6.28318 - 3.14159
            print(label, "multitouch dang", dang, st)
            if not (st["accel"] and st["left"] and st["drift"]):
                errors.append(f"{label}: multi-touch did not hold accel+left+drift together ({st})")
            if dang >= -0.15:
                errors.append(f"{label}: steering+gas+drift did not turn left (dAng={dang:.3f})")
            browser.close()

    if errors:
        print("TOUCH FAIL")
        for e in errors:
            print(" -", e)
        return 1
    print("TOUCH PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
