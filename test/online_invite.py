# Two phones on one computer: host creates a game, invites in the app, the friend joins from the invite, then they play.
# python3 test/online_two_phones.py [seed] [app folder]
import json, random, subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT = sys.argv[2] if len(sys.argv) > 2 else '.'
data = json.load(open(f'{ROOT}/data/cards.json'))
C = {c['id']: c for c in data['cards']}
def build(legends, seed):
    r = random.Random(seed); lim = {}
    for l in legends: c = C[l]; lim[c['c']] = lim.get(c['c'], 0) + (c['ram'] or 0)
    pool = [c for c in data['cards'] if c['t'] != 'Legend' and c.get('cost') is not None and (c['ram'] or 0) <= lim.get(c['c'], 0) and not c.get('leg')]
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
  const notify = () => subs.forEach(f => f());
  const write = d => { localStorage.setItem('fakefs', JSON.stringify(d)); setTimeout(notify, 0); };
  addEventListener('storage', e => { if (e.key === 'fakefs') notify(); });
  window.__onlineFake = { uid: () => uid, name: () => 'Player ' + uid,
    create: async (id, data) => { const d = read(); d[id] = { doc: data, acts: {} }; write(d); },
    update: async (id, p) => { const d = read(); Object.assign(d[id].doc, p); write(d); },
    watchGame: (id, cb) => { const f = () => cb(read()[id]?.doc ?? null); subs.add(f); f(); return () => subs.delete(f); },
    watchActions: (id, cb) => { const f = () => { const a = read()[id]?.acts || {}; cb(Object.keys(a).sort().map(k => ({ id: k, ...a[k] }))); }; subs.add(f); f(); return () => subs.delete(f); },
    people: () => [{ uid: uid === 'A' ? 'B' : 'A', name: 'Player ' + (uid === 'A' ? 'B' : 'A') }],
    invite: async (to, gid, data) => { const d = read(); d.inv = d.inv || {}; d.inv[to] = { ...(d.inv[to] || {}), [gid]: data }; write(d); },
    unInvite: async (to, gid) => { const d = read(); delete d.inv?.[to]?.[gid]; write(d); },
    dropInvite: async gid => { const d = read(); delete d.inv?.[uid]?.[gid]; write(d); },
    watchInvites: cb => { const f = () => { const m = read().inv?.[uid] || {}; cb(Object.keys(m).map(k => ({ id: k, ...m[k] }))); }; subs.add(f); f(); return () => subs.delete(f); },
    push: async (id, n, data) => { const d = read(); const k = String(n).padStart(6, '0'); if (d[id].acts[k]) throw new Error('exists'); d[id].acts[k] = data; write(d); } };
})();
"""
base = 'http://127.0.0.1:8810'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8810', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
errors = []; R = random.Random(int(sys.argv[1]) if len(sys.argv) > 1 else 7)
def act(pg):
    pg.bring_to_front()
    try: return act1(pg)
    except Exception as e:
        if 'Timeout' in str(e):
            global LASTERR; LASTERR = str(e)
            return 'race'
        raise
def act1(pg):
    if pg.locator('.ol-over').count(): return 'over'
    if pg.locator('.ol-ask').count():
        if pg.locator('.ol-ask .ol-picks').count():
            items = pg.locator('.ol-ask .ol-picks > *'); n = items.count()
            hint = pg.locator('.ol-ask p.small.muted').first.inner_text()
            import re; m = re.findall(r'\d+', hint); lo = int(m[0]); hi = int(m[-1])
            k = R.randint(lo, min(hi, n)) if n else 0
            for i in R.sample(range(n), k): items.nth(i).click(timeout=4000)
            pg.locator('.ol-ask .btn.big').click(timeout=4000); return 'pick'
        if pg.locator('.ol-ask .ol-nums').count():
            pg.locator('.ol-ask .btn.big').click(timeout=4000); return 'num'
        btns = pg.locator('.ol-ask .btn'); btns.nth(R.randrange(btns.count())).click(timeout=4000); return 'opt'
    end = pg.locator('.ol-bar .btn.primary', has_text='End turn')
    glows = pg.locator('.glow')
    if glows.count() and (R.random() < 0.75 or not end.count()):
        glows.nth(R.randrange(glows.count())).click(timeout=4000)
        b = pg.locator('.ol-sheet .btn.primary')
        if b.count(): b.nth(R.randrange(b.count())).click(timeout=4000); return 'main'
        pg.locator('.ol-sheet [aria-label=Close]').click(timeout=4000); return 'look'
    if end.count(): end.click(timeout=4000); return 'end'
    return 'wait'
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, is_mobile=True, has_touch=True)
        ctx.add_init_script(f"if (!localStorage.getItem('deckscan.v1')) localStorage.setItem('deckscan.v1', {json.dumps(json.dumps(state))});")
        ctx.add_init_script(FAKE)
        A = ctx.new_page(); Bp = ctx.new_page()
        for pg, nm in ((A, 'A'), (Bp, 'B')): pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}')); pg.on('dialog', lambda d: d.accept())
        A.goto(base + '/?u=A#online'); A.wait_for_selector('text=New online game')
        Bp.goto(base + '/?u=B#online'); Bp.wait_for_selector('text=New online game')
        A.bring_to_front(); A.get_by_text('New online game').click(); A.get_by_text('Blue Yellow test').click()
        A.wait_for_selector('text=Invite Player B'); A.get_by_text('Invite Player B').click(); A.wait_for_selector('text=Invited Player B')
        Bp.bring_to_front(); Bp.wait_for_selector('.ol-invite', timeout=8000)
        print('B sees:', Bp.locator('.ol-invite').inner_text().replace(chr(10), ' | '))
        print('B toast:', Bp.locator('.toast').inner_text() if Bp.locator('.toast').count() else '-')
        print('B ☰ dot:', Bp.locator('.tab-dot').count())
        Bp.screenshot(path='/tmp/inv-B-lobby.png')
        Bp.locator('.ol-invite .btn.primary').click(); Bp.wait_for_selector('text=Pick a deck and join'); Bp.get_by_text('Pick a deck and join').click(); Bp.get_by_text('Red Green test').click()
        A.wait_for_selector('.ol-table'); Bp.wait_for_selector('.ol-table')
        Bp.wait_for_timeout(800)
        print('invites left for B:', Bp.evaluate("JSON.stringify((JSON.parse(localStorage.getItem('fakefs')).inv || {}).B || {})"))
        A.screenshot(path='/tmp/inv-A-wait.png')
        counts = {}; shot = 0
        def loop():
          for step in range(60):
            moved = False
            for pg in (A, Bp):
                r = act(pg); counts[r] = counts.get(r, 0) + 1
                if r == 'race': print('race', step, LASTERR[-900:], pg.locator('.ol-ask').inner_text()[:300] if pg.locator('.ol-ask').count() else '-', flush=True)
                if r == 'over': return step
                if r != 'wait': moved = True; pg.wait_for_timeout(60)
            if step in (12, 24): A.screenshot(path=f'/tmp/ol-A-{step}.png'); Bp.screenshot(path=f'/tmp/ol-B-{step}.png')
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
        print('turns A', A.evaluate("document.querySelector('.ol-status')?.innerText"))
finally:
    srv.kill()
print('errors:', errors[:6])
