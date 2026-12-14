# exec'd by polish_shots.py ui : page, pump, shot are provided
def ev(js, *a): return page.evaluate(js, *a) if a else page.evaluate(js)
pump(4)
cards = ev("() => window.TOASTYKART.titleCards().map(c => c.id)")
print("cards", cards)
shot("ui-title-" + cards[0] if False else "ui-title-first")
for i in range(len(cards) + 1):
    page.keyboard.press("ArrowRight"); page.wait_for_timeout(450); pump(3)
    sel = ev("() => window.TOASTYKART.cupPick ? 'grandprix' : window.TOASTYKART.trackId")
    shot(f"ui-title-card{i+1}-{sel}")
for k, n in (("c", "crt"), ("q", "quality"), ("v", "style")):
    page.keyboard.press(k); page.wait_for_timeout(300); pump(3); shot("ui-title-toggle-" + n)
    page.keyboard.press(k); page.wait_for_timeout(300); pump(2)
ev("() => window.TOASTYKART.debug.showroom()"); pump(4); shot("ui-showroom")
ev("() => window.TOASTYKART.debug.lineup()"); pump(4); shot("ui-lineup")
ev("() => { const G = window.TOASTYKART; G.selectTrack('suburb'); G.debug.setPhase('title'); G.setCamMode('studio'); }"); pump(3)
page.keyboard.press("Enter"); page.wait_for_timeout(200); pump(4)
print("phase after enter", ev("() => window.TOASTYKART.debug.phase"))
shot("ui-countdown")
ev("() => { window.TOASTYKART.debug.startRaceNow(); window.TOASTYKART.debug.tick(6, true); }"); pump(4); shot("ui-race-hud")
ev("() => { const G = window.TOASTYKART; G.debug.giveItem('rocket'); }"); pump(3); shot("ui-race-item")
# finish screens: single race (8 karts) then Grand Prix final
ev("""() => { const G = window.TOASTYKART; G.cup = null; G.field.karts.forEach((k, i) => { k.place = i + 1; k.finishTime = 62 + i * 3.7; k.finished = true; });
        G.debug.setPhase('finish'); }""")
pump(4); shot("ui-finish-single")
ev("""() => { const G = window.TOASTYKART; const cup = G.startCup(); cup.idx = 0; G.field.karts.forEach((k, i) => { k.place = i + 1; k.finished = true; k.finishTime = 70 + i; });
        G.scoreCup(G.field); G.debug.setPhase('finish'); }""")
pump(4); shot("ui-finish-gp-1")
ev("""() => { const G = window.TOASTYKART; const cup = G.cup; cup.idx = cup.order.length - 1; cup.scored = -1;
        G.field.karts.forEach((k, i) => { k.place = ((i + 3) % 8) + 1; }); G.scoreCup(G.field); G.debug.setPhase('finish'); }""")
pump(4); shot("ui-finish-gp-final")
ev("() => { const G = window.TOASTYKART; G.cup = null; G.debug.setPhase('title'); }")
