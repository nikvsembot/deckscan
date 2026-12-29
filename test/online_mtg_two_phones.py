# Two devices on one computer play a whole online Magic game by tapping the real screen (stand-in for Firebase; device B
# gets every deck in reverse order, like Firestore once did). python3 test/online_mtg_two_phones.py [seed] [app folder]
# env: VW/VH (A), BW/BH (B), STEPS, UNDO (chance), OFF (B goes to the background for a while)
import json, os, random, subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT = sys.argv[2] if len(sys.argv) > 2 else '.'; SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 1; R = random.Random(SEED); E = os.environ.get
FAKE = """
(() => {
  const uid = new URLSearchParams(location.search).get('u') || 'X';
  const subs = new Set();
  const read = () => JSON.parse(localStorage.getItem('fakefs') || '{}');
  const notify = () => subs.forEach(f => f());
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
    push: async (id, n, data) => { const d = read(); const k = String(n).padStart(6, '0'); if (d[id].acts[k]) throw new Error('exists'); d[id].acts[k] = data; write(d); },
    fresh: async () => { window.__fresh = (window.__fresh || 0) + 1; await new Promise(r => setTimeout(r, 200)); notify(); return true; } };
})();
"""
state = {'coll': {}, 'decks': {}, 'settings': {'images': False, 'game': 'cyberpunk'}}
PORT = 8820 + SEED % 100
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
errors, counts, stuck = [], {}, 0
def click(l): l.click(timeout=2500)
def some(pg, sel): l = pg.locator(sel); return l, l.count()
def act(pg, nm):
    d = pg.evaluate("(() => { const a = globalThis.__olDebug?.ask, g = globalThis.__olG?.(); return { over: g?.winner != null, a: a && { type: a.type, kind: a.kind, min: a.min, max: a.max, n: a.from?.length, own: g.turn } } })()")
    if d['over']: return 'over'
    a = d['a']
    if not a: return 'wait'
    if pg.locator('.mg-shade').count(): click(pg.locator('.mg-shead button[aria-label=Close]').last); return 'close'
    t = a['type']
    if t == 'main':
        u = pg.locator('.mg-tools button[aria-label=Undo]')
        if R.random() < float(E('UNDO', '0')) and u.is_enabled(): click(u); return 'undo'
        r = R.random(); hc, n = some(pg, '.mg-h.can')
        if n and r < .45:   # drag a card up onto the table
            c = hc.nth(R.randrange(n)); bb = c.bounding_box(); f = pg.locator('.mg-field').last.bounding_box()
            pg.mouse.move(bb['x'] + 14, bb['y'] + 20); pg.mouse.down(); [pg.mouse.move(bb['x'] + 14 + (f['x'] + f['width'] / 2 - bb['x']) * k / 6, bb['y'] + 20 + (f['y'] + f['height'] / 2 - bb['y'] - 20) * k / 6) for k in range(1, 7)]; pg.mouse.up(); return 'drag'
        pool = [x for x in (some(pg, '.mg-h.can'), some(pg, '.mg-c.can'), some(pg, '.mg-cc.can')) if x[1]]
        if pool and r < .85:
            l, n = R.choice(pool); click(l.nth(R.randrange(n))); g = pg.locator('.mg-sfoot button.go' if R.random() < .6 else '.mg-sfoot button:not(.red)')
            if g.count(): click(g.nth(R.randrange(g.count()))); return 'sheet'
            click(pg.locator('.mg-shead button[aria-label=Close]')); return 'look'
        b2 = pg.locator('.mg-b2.red'); click(b2 if b2.count() and R.random() < .75 else pg.locator('.mg-next')); return 'button'
    if pg.locator('.mg-panel').count() or pg.locator('.mg-back2').count():
        if R.random() < .04 and pg.locator('.mg-panel').count(): click(pg.locator('.mg-panel .mg-shead > button')); click(pg.locator('.mg-back2')); return 'tuck'
        if t == 'pick':
            c = pg.locator('.mg-panel .mg-gc, .mg-panel .mg-list button'); n = c.count(); k = R.randint(a['min'], min(a['max'], n))
            for i in R.sample(range(n), k): click(c.nth(i))
            g = pg.locator('.mg-panel .mg-sfoot .go')
            if g.count():
                if g.is_enabled(): click(g)
                else: [click(x) for x in pg.locator('.mg-panel .mg-gc.on').all()]; return 'badpick'
            return 'panelpick'
        l = pg.locator('.mg-panel .mg-sfoot button, .mg-panel .mg-list button, .mg-panel .mg-nums button, .mg-panel .mg-opt'); n = l.count()
        l = pg.locator('.mg-panel .go') if t in ('mulligan', 'react') and R.random() < .6 else l; click(l.nth(R.randrange(l.count()))); return t
    if t == 'block':
        b, n = some(pg, '.mg-c.can'); at = pg.locator('.mg-c.tgt')
        if n and R.random() < .7:
            click(b.nth(R.randrange(n)))
            if pg.locator('.mg-c.can.on').count() and at.count() and R.random() < .9: click(at.nth(R.randrange(at.count())))
        g = pg.locator('.mg-next'); click(g if g.is_enabled() else pg.locator('.mg-b2')); return 'block'
    if t == 'pick':
        s = '.mg-c.can, .mg-att.can' if a['kind'] in ('attack', 'pay') else '.mg-c.tgt, .mg-att.tgt, .mg-who.tgt, .mg-h.tgt'; c, n = some(pg, s); one = a['min'] == 1 and a['max'] == 1 and not pg.locator('.mg-h.tgt').count()
        if a['kind'] == 'attack' and R.random() < .5: click(pg.locator('.mg-b2')); click(pg.locator('.mg-next')); return 'attack all'
        k = 1 if one else R.randint(max(a['min'], 1), max(1, min(a['max'], max(n, a['min']))))
        for i in range(k):
            c, n = some(pg, s)
            if not n: break
            free = pg.locator(','.join(x.strip() + ':not(.on)' for x in s.split(','))); fc = free.count(); click(free.nth(R.randrange(fc)) if fc else c.nth(R.randrange(n)))
            if one: return 'pick'
        g = pg.locator('.mg-next'); click(g) if g.is_enabled() else None; return 'pick'
    return 'wait'
def goback(me, other):
    # the menu, "Go back", a move before the other player's last moves; both must stand where that move was made
    for k in range(80):
        for q in (me, other): q.bring_to_front(); q.wait_for_timeout(120)
        if me.locator('.mg-panel').count(): act(me, 'A'); continue
        if me.locator('.mg-shade').count(): click(me.locator('.mg-shead button[aria-label=Close]').last); continue
        click(me.locator('.mg-tools button[aria-label=Menu]')); b = me.get_by_text('Go back to an earlier move')
        if b.count(): break
    me.bring_to_front(); click(b); rows = me.locator('.bk-row'); n = rows.count(); i = min(n - 1, int(E('FAR', '7')))
    if E('SHOT'): me.screenshot(path=f"/tmp/back-{E('SHOT')}-1.png")
    r = rows.nth(i); r.scroll_into_view_if_needed(); txt = r.inner_text().replace('\n', ' '); click(r); me.wait_for_timeout(200); note = me.locator('.bk-sum').inner_text()
    if E('SHOT'): me.screenshot(path=f"/tmp/back-{E('SHOT')}-2.png")
    click(me.locator('.bk-go')); me.wait_for_timeout(500); other.bring_to_front(); other.wait_for_timeout(1200)
    want = other.evaluate("(() => { const a = Object.values(JSON.parse(localStorage.fakefs))[0].acts, L = []; for (const k of Object.keys(a).sort()) { const x = a[k]; if (x.ans && x.ans.undo != null) { window.__h = L[x.ans.undo]?.h; L.length = x.ans.undo; } else L.push(x); } return window.__h })()")
    if E('SHOT'): other.screenshot(path=f"/tmp/back-{E('SHOT')}-3.png")
    print('go back to', txt, '|', note, '| exact position:', me.evaluate('__olHash()') == want, other.evaluate('__olHash()') == want, '| told the other:', other.locator('.mg-notes').inner_text().replace('\n', ' ') if other.locator('.mg-notes').count() else '-')
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True); T = {}
        ctx = b.new_context(viewport={'width': int(E('VW', '844')), 'height': int(E('VH', '390'))}, is_mobile=True, has_touch=True)
        ctx.add_init_script(f"if (!localStorage.getItem('deckscan.v1')) localStorage.setItem('deckscan.v1', {json.dumps(json.dumps(state))}); if (!localStorage.getItem('deckscan.online')) localStorage.setItem('deckscan.online', JSON.stringify({{ side: false }}));"); ctx.add_init_script(FAKE)
        A, B = ctx.new_page(), ctx.new_page(); B.set_viewport_size({'width': int(E('BW', '390')), 'height': int(E('BH', '844'))})
        for pg, nm in ((A, 'A'), (B, 'B')): pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}')); pg.on('dialog', lambda d: d.accept())
        U = f'http://127.0.0.1:{PORT}/'
        A.goto(U + '?u=A#online'); A.get_by_text('Magic', exact=True).click(); A.get_by_text('New online game').click(); A.get_by_text(E('DA', 'Necron Dynasties')).last.click(); A.wait_for_selector('.ol-link')
        B.goto(A.locator('.ol-link').inner_text().replace(U, U + '?u=B')); B.get_by_text('Pick a deck and join').click(); B.get_by_text(E('DB', 'Avengers Assemble')).last.click(); A.wait_for_selector('.mg'); B.wait_for_selector('.mg'); idle = 0; done = None; t0 = time.time()
        for step in range(int(E('STEPS', '900'))):
            moved = False
            for pg, nm in ((A, 'A'), (B, 'B')):
                pg.bring_to_front()
                try: r = act(pg, nm)
                except Exception as e: r = 'race'; last = str(e)[:900]
                counts[r] = counts.get(r, 0) + 1
                if r == 'over': done = step
                elif r not in ('wait', 'race'): moved = True; pg.wait_for_timeout(50)
            if done is not None or time.time() - t0 > float(E('MAX', '240')): break
            if E('OFF') and step == 30:
                B.evaluate("Object.defineProperty(document, 'hidden', { get: () => window.__hid, configurable: true }); window.__hid = true; document.dispatchEvent(new Event('visibilitychange'))")
                for k in range(60):
                    A.bring_to_front(); r = act(A, 'A'); A.wait_for_timeout(60)
                    if r == 'wait' and k > 25: break
                B.evaluate("window.__hid = false; document.dispatchEvent(new Event('visibilitychange'))"); B.bring_to_front(); t = time.time(); B.wait_for_timeout(400)
                print('back after being away: same as A:', A.evaluate('__olHash()') == B.evaluate('__olHash()'), 'in', round(time.time() - t, 1), 's; note:', B.locator('.mg-notes').inner_text() if B.locator('.mg-notes').count() else '-')
            if E('REFRESH') and step in (25, 60):
                A.evaluate('window.__stay = 1')
                A.bring_to_front(); A.wait_for_timeout(900); h = B.evaluate('__olHash()'); A.locator('.mg-tools button[aria-label=Refresh]').click(); A.wait_for_timeout(400); A.wait_for_selector('.mg', timeout=20000); A.wait_for_timeout(1200); B.bring_to_front(); B.wait_for_timeout(1500); h = B.evaluate('__olHash()'); n = [q.evaluate("Object.keys(Object.values(JSON.parse(localStorage.fakefs))[0].acts).length") for q in (A, B)]; print('refresh: without reloading:', A.evaluate('window.__stay === 1'), '| same game', h == A.evaluate('__olHash()'), n, A.evaluate('__olG().answers.length'), B.evaluate('__olG().answers.length'), A.evaluate('location.hash').split('=')[0])
            if E('BACK') and step in (int(E('BACK')), int(E('BACK')) * 2): goback(A if step == int(E('BACK')) else B, B if step == int(E('BACK')) else A)
            sc = [pg.evaluate("document.querySelector('.mg').scrollTop + document.querySelector('.mg').scrollLeft") for pg in (A, B)]
            if any(sc): print('BOARD MOVED', step, sc)
            if step in (40, 120): A.screenshot(path=f'/tmp/mg-A-{SEED}-{step}.png'); B.screenshot(path=f'/tmp/mg-B-{SEED}-{step}.png')
            idle = 0 if moved else idle + 1
            if idle > 25: print('STUCK', step, last if 'last' in globals() else ''); A.screenshot(path='/tmp/mg-stuckA.png'); B.screenshot(path='/tmp/mg-stuckB.png'); print(A.evaluate('JSON.stringify(__olDebug.ask)'), B.evaluate('JSON.stringify(__olDebug.ask)')); break
            if not moved: A.wait_for_timeout(200)
        for pg in (A, B): pg.bring_to_front(); pg.wait_for_timeout(2500)
        print('finished at step', done, 'time', round(time.time() - t0), 'turn', A.evaluate('__olG().turnN'), '| same game:', A.evaluate('__olHash()') == B.evaluate('__olHash()'), '| warnings', A.locator('.mg-warn').count(), B.locator('.mg-warn').count()); print(counts)
        A.screenshot(path=f'/tmp/mg-A-{SEED}-end.png'); B.screenshot(path=f'/tmp/mg-B-{SEED}-end.png')
        if 'last' in globals(): print('last race', last)
finally: srv.kill()
print('errors:', errors[:6])
