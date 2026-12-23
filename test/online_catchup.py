# Two phones on one computer: plays a whole online game between two pages through a stand-in for Firebase.
# Checks: a very long log line never pushes the right-hand buttons off a sideways phone (VW=891 VH=411); moves made while one phone's screen was off, or while it was offline for 46 s, are applied at once with one 'Caught up' note.
# python3 test/online_two_phones.py [seed] [app folder]
import json, random, subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT = sys.argv[2] if len(sys.argv) > 2 else '.'
data = json.load(open(f'{ROOT}/data/cards.json'))
C = {c['id']: c for c in data['cards']}
def build(legends, seed):
    r = random.Random(seed); lim = {}
    for l in legends: c = C[l]; lim[c['c']] = lim.get(c['c'], 0) + (c['ram'] or 0)
    pool = [c for c in data['cards'] if c['t'] != 'Legend' and c.get('cost') is not None and (c['ram'] or 0) <= lim.get(c['c'], 0) and not c.get('leg') and (c['c'] in lim or c['c'] not in ('Red', 'Blue', 'Green', 'Yellow'))]
    r.shuffle(pool); main = {}; n = 0
    for c in pool:
        k = min(3, 40 - n)
        if k <= 0: break
        main[c['id']] = k; n += k
    assert n == 40, n
    return {'legends': legends, 'main': main}
dA = build(['v-corporate-exile', 'judy-a-lvarez-braindance-maestro', 'muamar-reyes-el-capita-n'], 1)
dB = build(['adam-smasher-ender-of-legends', 'goro-takemura-hands-unclean', 'saburo-arasaka-stubborn-patriarch'], 2)
decks = {'dA': {'id': 'dA', 'game': 'cyberpunk', 'name': 'Blue Yellow test', **dA, 'updated': 1}, 'dB': {'id': 'dB', 'game': 'cyberpunk', 'name': 'Red Green test', **dB, 'updated': 1}}
state = {'coll': {}, 'decks': decks, 'settings': {'images': False, 'game': 'cyberpunk'}, 'session': []}
FAKE = """
(() => {
  const uid = new URLSearchParams(location.search).get('u') || 'X';
  const subs = new Set();
  const read = () => JSON.parse(localStorage.getItem('fakefs') || '{}');
  const notify = () => { if (window.__fakePause) return; subs.forEach(f => f()); };
  window.__fakeResume = () => { window.__fakePause = false; notify(); };
  const write = d => { localStorage.setItem('fakefs', JSON.stringify(d)); setTimeout(notify, 0); };
  addEventListener('storage', e => { if (e.key === 'fakefs') notify(); });
  window.__onlineFake = { uid: () => uid, name: () => 'Player ' + uid,
    create: async (id, data) => { const d = read(); d[id] = { doc: data, acts: {} }; write(d); },
    update: async (id, p) => { const d = read(); const old = d[id].doc.uids; Object.assign(d[id].doc, p); if (p.uids) d[id].srv = { uids: old, until: Date.now() + 700 }; write(d); },
    deleteGame: async id => { const d = read(); delete d[id]; write(d); },
    // Page B gets every deck's cards in reverse key order, like Firestore did on a real phone (20 Dec 2026 bug).
    watchGame: (id, cb) => { const f = () => { const d = read()[id]?.doc ?? null; if (d && uid === 'B') d.decks = d.decks.map(k => ({ ...k, main: Object.fromEntries(Object.entries(k.main).reverse()) })); cb(d); }; subs.add(f); f(); return () => subs.delete(f); },
    watchActions: (id, cb, err) => {
      const g = read()[id], srv = g?.srv && Date.now() < g.srv.until ? g.srv.uids : g?.doc?.uids;
      if (!srv || !srv.includes(uid)) { window.__denied = (window.__denied || 0) + 1; setTimeout(() => err && err(new Error('permission-denied')), 30); return () => {}; } const f = () => { const a = read()[id]?.acts || {}; cb(Object.keys(a).sort().map(k => ({ id: k, ...a[k] }))); }; subs.add(f); f(); return () => subs.delete(f); },
    push: async (id, n, data) => { const d = read(); const k = String(n).padStart(6, '0'); if (d[id].acts[k]) throw new Error('exists'); d[id].acts[k] = data; write(d); } };
})();
"""
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8810', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
errors = []; R = random.Random(int(sys.argv[1]) if len(sys.argv) > 1 else 7)
SHOTS = {}
CHECK = {}
def act(pg):
    pg.bring_to_front()
    try: return act1(pg)
    except Exception as e:
        if 'Timeout' in str(e):
            global LASTERR; LASTERR = str(e)
            return 'race'
        raise
def center(loc):
    b = loc.bounding_box(); return (b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
def drag(pg, src, dst_xy):
    x, y = center(src); pg.mouse.move(x, y); pg.mouse.down()
    for k in range(1, 9): pg.mouse.move(x + (dst_xy[0] - x) * k / 8, y + (dst_xy[1] - y) * k / 8)
    pg.mouse.up()
def act1(pg):
    if pg.locator('.ol-over').count(): return 'over'
    if pg.locator('.ol-spot').count():
        SHOTS['spot'] = SHOTS.get('spot', 0) + 1
        if SHOTS['spot'] <= 4: pg.wait_for_timeout(700); pg.screenshot(path=f"/tmp/ol-spot-{SHOTS['spot']}.png")
        if pg.locator('.ol-spot').count(): pg.locator('.ol-spot').first.click(timeout=3000)
        return 'spot'
    dbg = pg.evaluate("globalThis.__olDebug ? { ask: globalThis.__olDebug.ask && { type: __olDebug.ask.type, min: __olDebug.ask.min, max: __olDebug.ask.max, n: (__olDebug.ask.from || []).length }, board: __olDebug.boardPick } : null")
    ask = dbg and dbg['ask']
    if pg.locator('.ol-dock').count() and ask:
        tag = ask['type'] + ('-board' if dbg.get('board') else '')
        if tag not in SHOTS: SHOTS[tag] = 1; pg.wait_for_timeout(400); pg.screenshot(path=f"/tmp/ol-dock-{tag}.png")
        if ask['type'] == 'pick':
            cands = pg.locator('.ol-board .pickable, .ol-dock .ol-dcard, .ol-dock-btns.chips .btn')
            n = cands.count(); k = R.randint(ask['min'], min(ask['max'], n)) if n else 0
            one = ask['min'] == 1 and ask['max'] == 1
            for i in R.sample(range(n), k): cands.nth(i).click(timeout=4000)
            conf = pg.locator('.ol-dock-btns:not(.chips) .btn.primary')
            if pg.locator('.ol-dock').count() and conf.count() and conf.first.is_enabled(): conf.first.click(timeout=4000)
            return 'pick'
        btns = pg.locator('.ol-dock .ol-dock-btns .btn:not([disabled]), .ol-dock .ol-nums .btn')
        btns.nth(R.randrange(btns.count())).click(timeout=4000); return 'opt'
    if pg.locator('.ol-sheet').count(): pg.locator('.ol-sheet [aria-label=Close]').first.click(timeout=3000); return 'close'
    if not ask or ask['type'] != 'main': return 'wait'
    end = pg.locator('.ol-end:not([disabled])')
    plays = pg.locator('.ol-hcard.playable'); atks = pg.locator('.ol-field.mine .ol-slot.can-attack'); acts = pg.locator('.ol-slot.can-act')
    r = R.random()
    if not CHECK.get('long') and pg.locator('.ol-bar').count():
        long = 'Yorinobu Arasaka — Steel Dragon, Viktor Vektor — Drop Your Illusions, La Llorona — Ghost of the Past, Industrial Assembly go to the bottom of the deck.'
        pg.evaluate(f"__olG().log({long!r})")
        pg.locator('.ol-bar [aria-label="Game menu"]').click(); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        if pg.locator('.sheet-bg, .ol-sheet').count(): pg.mouse.click(5, 5); pg.wait_for_timeout(300)
        geo = pg.evaluate('''(() => { const b = document.querySelector('.ol-bar').getBoundingClientRect(), e = document.querySelector('.ol-end')?.getBoundingClientRect(), m = document.querySelector('.ol-mid').getBoundingClientRect();
          return { vw: innerWidth, barRight: Math.round(b.right), endRight: e && Math.round(e.right), midRight: Math.round(m.right), log: document.querySelector('.ol-log')?.innerText.slice(0, 40) }; })()''')
        CHECK['long'] = geo; pg.screenshot(path='/tmp/long-log.png'); return 'long'
    # away tests: B's screen off (hidden) while A plays, then B's connection drops for a while (visible)
    for mode in ('hidden', 'offline'):
        if pg is A and not CHECK.get(mode) and (dbg.get('ask') or {}).get('type') == 'main' and CHECK.get('long') and (mode == 'hidden' or CHECK.get('hidden')) and A.locator('.ol-hcard.playable').count() >= 2:
            CHECK[mode] = 'started'
            if mode == 'hidden':
                Bp.evaluate("Object.defineProperty(document, 'hidden', { get: () => !!window.__hid, configurable: true }); Object.defineProperty(document, 'visibilityState', { get: () => window.__hid ? 'hidden' : 'visible', configurable: true }); window.__hid = true; document.dispatchEvent(new Event('visibilitychange'))")
            Bp.evaluate('window.__fakePause = true')
            n0 = A.evaluate("Object.keys(Object.values(JSON.parse(localStorage.fakefs))[0].acts).length")
            for k in range(16):
                ty = A.evaluate('globalThis.__olDebug?.ask?.type') or ''
                if ty == '': break
                while A.locator('.ol-spot').count(): A.locator('.ol-spot').first.click(timeout=3000, force=True); A.wait_for_timeout(100)
                if ty == 'main':
                    pl = A.locator('.ol-hcard.playable')
                    if not pl.count(): break
                    x, y = center(A.locator('.ol-field.mine')); drag(A, pl.first, (x, y))
                else: act1(A)
                A.wait_for_timeout(300 if mode == 'hidden' else 1800)
            n1 = A.evaluate("Object.keys(Object.values(JSON.parse(localStorage.fakefs))[0].acts).length")
            if mode == 'offline': A.wait_for_timeout(46000)   # the moves are now older than 45 s
            Bp.bring_to_front(); Bp.evaluate('window.__fakeResume()'); Bp.wait_for_timeout(400)
            if mode == 'hidden': Bp.evaluate("window.__hid = false; document.dispatchEvent(new Event('visibilitychange'))")
            Bp.wait_for_timeout(700)
            CHECK[mode] = {'moves': n1 - n0, 'same': Bp.evaluate('__olHash()') == A.evaluate('__olHash()'), 'popups': Bp.locator('.ol-spot').count(),
                           'banner': [b for b in Bp.locator('.ol-banner').all_inner_texts() if 'Caught up' in b]}
            Bp.screenshot(path=f'/tmp/away-{mode}.png'); A.bring_to_front(); return mode
    if plays.count() and r < .35:
        tgt = pg.locator('.ol-field.mine'); x, y = center(tgt)
        drag(pg, plays.nth(R.randrange(plays.count())), (x, y)); return 'dragplay'
    if atks.count() and r < .6:
        tgt = pg.locator('.ol-strip.rival .ol-gigs') if R.random() < .6 or not pg.locator('.ol-field.rival .ol-slot').count() else pg.locator('.ol-field.rival .ol-slot').nth(0)
        drag(pg, atks.nth(R.randrange(atks.count())), center(tgt)); return 'dragattack'
    pool = [plays, atks, acts, pg.locator('.ol-hcard')]
    pool = [p for p in pool if p.count()]
    if pool and (r < .85 or not end.count()):
        p = R.choice(pool); p.nth(R.randrange(p.count())).click(timeout=4000)
        b = pg.locator('.ol-sheet .btn.primary')
        if b.count(): b.nth(R.randrange(b.count())).click(timeout=4000); return 'main'
        if pg.locator('.ol-sheet').count(): pg.locator('.ol-sheet [aria-label=Close]').first.click(timeout=3000)
        return 'look'
    if end.count(): end.click(timeout=4000); return 'end'
    return 'wait'
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
        ctx = b.new_context(viewport={'width': int(__import__('os').environ.get('VW', '390')), 'height': int(__import__('os').environ.get('VH', '844'))}, device_scale_factor=1, is_mobile=True, has_touch=True)
        ctx.add_init_script(f"if (!localStorage.getItem('deckscan.v1')) localStorage.setItem('deckscan.v1', {json.dumps(json.dumps(state))});")
        ctx.add_init_script(FAKE)
        A = ctx.new_page(); Bp = ctx.new_page()
        for pg, nm in ((A, 'A'), (Bp, 'B')): pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}')); pg.on('dialog', lambda d: d.accept())
        A.goto('http://127.0.0.1:8810/?u=A#online'); A.wait_for_selector('text=New online game')
        A.get_by_text('New online game').click(timeout=4000); A.get_by_text('Blue Yellow test').click(timeout=4000)
        A.wait_for_selector('.ol-link'); link = A.locator('.ol-link').inner_text().replace('http://127.0.0.1:8810/', 'http://127.0.0.1:8810/?u=B')
        print('link', link)
        Bp.goto(link); Bp.wait_for_selector('text=Pick a deck and join'); Bp.get_by_text('Pick a deck and join').click(timeout=4000); Bp.get_by_text('Red Green test').click(timeout=4000)
        A.wait_for_selector('.ol-board'); Bp.wait_for_selector('.ol-board')
        A.screenshot(path='/tmp/ol-A-start.png'); Bp.screenshot(path='/tmp/ol-B-start.png')
        counts = {}; shot = 0
        def loop():
          for step in range(int(__import__('os').environ.get('STEPS', '700'))):
            moved = False
            for pg in (A, Bp):
                r = act(pg); counts[r] = counts.get(r, 0) + 1
                if r == 'race': print('race', step, LASTERR[-500:], pg.locator('.ol-ask').inner_text()[:300] if pg.locator('.ol-ask').count() else '-', flush=True)
                if r == 'over': return step
                if r != 'wait': moved = True; pg.wait_for_timeout(60)
            if step in (8, 16, 30, 50): A.screenshot(path=f'/tmp/ol-A-{step}.png'); Bp.screenshot(path=f'/tmp/ol-B-{step}.png')
            if not moved: A.wait_for_timeout(150)
        try: print('steps', loop())
        except Exception as e: print('loop err', str(e)[:1200])
        A.screenshot(path='/tmp/ol-A-end.png'); Bp.screenshot(path='/tmp/ol-B-end.png')
        sa = A.locator('.ol-status').inner_text() if A.locator('.ol-status').count() else ''
        sb = Bp.locator('.ol-status').inner_text() if Bp.locator('.ol-status').count() else ''
        print('status A:', sa, '| B:', sb)
        print('over A:', A.locator('.ol-over').inner_text() if A.locator('.ol-over').count() else '-')
        print('warn:', A.locator('.ol-warn').count(), Bp.locator('.ol-warn').count())
        print('counts', counts)
        print('flip moves per change A:', A.evaluate('JSON.stringify(globalThis.__olFlip || [])')[:600])
        print('turns A', A.evaluate("document.querySelector('.ol-status')?.innerText"))
finally:
    srv.kill()
print('checks:', CHECK)
print('errors:', errors[:6])
