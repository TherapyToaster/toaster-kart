#!/usr/bin/env python3
"""TKS track tests: every catalog track boots, steering goes the right way,
the player completes a full race on the racing line, kit tracks complete a
lap through their shortcut, hazards and landmarks exist, and the Grand Prix
advances through every track. Prints TRACKS PASS on success."""
import os, sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ARGS = ["--allow-file-access-from-files", "--ignore-gpu-blocklist", "--enable-webgl",
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
NEW = ["town", "prizefloor"]

STEER = """(tid) => {
  const G = window.TOASTYKART;
  function probe(side) {
    G.selectTrack(tid); G.resetRace(G.field); G.debug.startRaceNow();
    const T = G.track, p = G.field.player, st = T.pointAt(0);
    p.x = st.x; p.y = st.y; p.ang = Math.atan2(st.dy, st.dx);
    p.speed = 180; p.vx = Math.cos(p.ang) * 180; p.vy = Math.sin(p.ang) * 180;
    p.steer = 0; p.drifting = false; p.spinT = 0; p.spinImmuneT = 5;
    G.field.karts.forEach((k) => { if (k !== p) { k.x = p.x - Math.cos(p.ang) * 400; k.y = p.y - Math.sin(p.ang) * 400; k.speed = 0; k.vx = 0; k.vy = 0; } });
    const a0 = p.ang, x0 = p.x, y0 = p.y, hx = Math.cos(a0), hy = Math.sin(a0);
    const keys = G.input.keys;
    keys.accel = true; keys.left = side === "left"; keys.right = side === "right";
    /* 0.4 s: long enough to turn clearly, short enough that the kart is still
       on the start straight (Tide Run starts on a raised causeway whose rail
       would bounce a full-second right turn back onto the road). */
    G.debug.tick(0.4, false);
    keys.accel = keys.left = keys.right = false;
    const dx = p.x - x0, dy = p.y - y0;
    return { dAng: G.angWrap(p.ang - a0), lateral: dx * -hy + dy * hx, ahead: dx * hx + dy * hy };
  }
  return { left: probe("left"), right: probe("right") };
}"""

RACE = """([tid, useShortcut, maxT]) => {
  const G = window.TOASTYKART;
  G.selectTrack(tid); G.resetRace(G.field); G.debug.startRaceNow();
  const T = G.track, p = G.field.player;
  const laps = T.laps || G.race.laps || 3;
  function arm() { p._wantSC = !!useShortcut; p._takeSC = false; p._skipSC = false; p._scI = 0; p._scDone = false; }
  arm();
  G._playerAI = true;
  let t = 0, offRoad = 0, steps = 0, spins = 0, lastLap = 0, lapT = [], tookSC = 0;
  while (t < maxT && !p.finished) {
    G.debug.tick(0.5, false);
    t += 0.5;
    steps++;
    if (!T.onRoad(p.x, p.y) && (p.alt || 0) < 1) offRoad++;
    if (p.spinT > 0) spins++;
    if (p._takeSC && !p._countedSC) { tookSC++; p._countedSC = true; }
    if (p.laps !== lastLap) { lapT.push(+t.toFixed(1)); lastLap = p.laps; arm(); p._countedSC = false; }
  }
  G._playerAI = false;
  const ai = G.field.karts.filter(k => !k.isPlayer).map(k => ({ id: k.id, laps: k.laps, fin: k.finished }));
  return { ai, tid, finished: p.finished, laps: p.laps, need: laps, t, offRoadFrac: +(offRoad / Math.max(1, steps)).toFixed(3),
           lapT, tookSC, spins, place: p.place };
}"""

INFO = """(tid) => {
  const G = window.TOASTYKART;
  G.selectTrack(tid);
  const T = G.track;
  return { id: T.id, theme: T.theme, total: Math.round(T.total), checks: T.checks.length,
    hazards: (T.hazards || []).length, landmarks: (T.landmarks || []).map(l => l.name),
    shortcuts: (T.shortcuts || []).map(s => ({ name: s.name, len: Math.round(s.total), skipped: s.skipped })),
    startOnRoad: T.onRoad(T.pointAt(0).x, T.pointAt(0).y), tod: G.timeOfDay,
    worldChildren: (G._worldRoot && G._worldRoot.children.length) || 0 };
}"""

HAZ = """(tid) => {
  const G = window.TOASTYKART;
  G.selectTrack(tid); G.resetRace(G.field); G.debug.startRaceNow();
  const T = G.track, p = G.field.player;
  const h = (T.hazards || []).find(z => z.kind === "spin" && !z.update) || (T.hazards || []).find(z => z.kind === "spin");
  if (!h) return { ok: false, why: "no spin hazard" };
  p.spinT = 0; p.spinImmuneT = 0; p.shieldT = 0;
  if (h.update) h.update(G.race.timer || 0, 0);
  p.x = h.x; p.y = h.y; p.speed = 120; p.alt = 0;
  T.tickHazards(G.field, 1 / 60);
  return { ok: p.spinT > 0, spinT: p.spinT };
}"""

CUP = """() => {
  const G = window.TOASTYKART;
  G.selectTrack("grandprix");
  const picked = !!G.cupPick;
  const cup = G.startCup();
  const seen = [];
  for (let i = 0; i < cup.order.length; i++) {
    G.selectTrack(cup.order[i]); cup.idx = i;
    seen.push(G.track.id);
    G.field.karts.forEach((k, j) => { k.place = j + 1; });
    G.scoreCup(G.field);
  }
  const pts = Object.assign({}, cup.pts);
  G.cup = null;
  return { picked, order: cup.order, seen, pts, cards: G.titleCards().map(c => c.id) };
}"""

def main():
    only = sys.argv[1:]
    errs, fails = [], []
    with sync_playwright() as p:
        kw = dict(args=ARGS)
        if os.path.exists("/usr/local/bin/box-chrome"):
            kw["executable_path"] = "/usr/local/bin/box-chrome"
        b = p.chromium.launch(**kw)
        page = b.new_page(viewport={"width": 960, "height": 540})
        page.set_default_timeout(600000)
        page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        page.goto((ROOT / "index.html").resolve().as_uri(), wait_until="load")
        page.wait_for_timeout(3000)
        if not page.evaluate("() => !!(window.TOASTYKART && window.TOASTYKART.ready)"):
            print("boot failed"); sys.exit(1)
        cat = page.evaluate("() => window.TOASTYKART.TRACK_CATALOG.map(t => t.id)")
        print("catalog", cat, flush=True)
        for n in NEW:
            if n not in cat: fails.append(f"{n} missing from catalog")
        for tid in cat:
            if only and tid not in only:
                continue
            info = page.evaluate(INFO, tid)
            print("info", json.dumps(info), flush=True)
            if not info["startOnRoad"]: fails.append(f"{tid}: start not on road")
            st = page.evaluate(STEER, tid)
            print("steer", tid, json.dumps(st), flush=True)
            L, R = st["left"], st["right"]
            if not (L["dAng"] < 0 and L["lateral"] < -8): fails.append(f"{tid}: left steer wrong {L}")
            if not (R["dAng"] > 0 and R["lateral"] > 8): fails.append(f"{tid}: right steer wrong {R}")
            if abs(L["dAng"] + R["dAng"]) > 0.25 * max(abs(L["dAng"]), abs(R["dAng"])) or abs(L["lateral"] + R["lateral"]) > 0.35 * max(abs(L["lateral"]), abs(R["lateral"])):
                fails.append(f"{tid}: left/right steering not symmetric L={L} R={R}")
            if L["ahead"] < 20 or R["ahead"] < 20: fails.append(f"{tid}: steer probe did not move forward")
            if tid in NEW:
                if info["hazards"] < 3: fails.append(f"{tid}: expected hazards")
                if len(info["landmarks"]) < 3: fails.append(f"{tid}: expected landmarks")
                if not info["shortcuts"] or not info["shortcuts"][0]["skipped"]: fails.append(f"{tid}: shortcut skips no checks")
                hz = page.evaluate(HAZ, tid)
                print("hazard", tid, hz, flush=True)
                if not hz.get("ok"): fails.append(f"{tid}: spin hazard did not spin {hz}")
                for sc in (False, True):
                    r = page.evaluate(RACE, [tid, sc, 300])
                    print("race", tid, "shortcut" if sc else "line", json.dumps(r), flush=True)
                    if not r["finished"] or r["laps"] < r["need"]:
                        fails.append(f"{tid}: race not completed ({'shortcut' if sc else 'line'}) {r}")
                    if sc and r["tookSC"] < 1:
                        fails.append(f"{tid}: player never took the shortcut")
                    if r["offRoadFrac"] > 0.2:
                        fails.append(f"{tid}: autodrive spent {r['offRoadFrac']:.2f} off road")
        cup = page.evaluate(CUP)
        print("cup", json.dumps(cup), flush=True)
        if not cup["picked"] or cup["seen"] != [c for c in cat] or "grandprix" not in cup["cards"]:
            fails.append(f"grand prix order wrong {cup}")
        b.close()
    errs = [e for e in errs if "GPU stall" not in e and "WebGL" not in e]
    for e in errs[:10]: print("ERR", e[:400])
    for f in fails: print("FAIL", f)
    if errs or fails:
        print("TRACKS FAIL"); sys.exit(1)
    print("TRACKS PASS")

main()
