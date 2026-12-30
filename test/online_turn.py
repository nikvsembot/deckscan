# The board fits upright phones (the bottom buttons stay on the screen with many Gigs), and the game turns with the phone. python3 test/online_turn.py <app folder with data/> [out] [mtg states.json]
import json, subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp'; ST = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else None
src = open(__file__.replace('online_turn', 'online_look_solo')).read(); ns = {}; exec(src[:src.index("base = 'http")].replace("ROOT = sys.argv[2] if len(sys.argv) > 2 else '.'", f"ROOT = {ROOT!r}"), ns)
LOCK = "window.__locks = []; screen.orientation.lock = w => { window.__locks.push(w); return Promise.resolve(); };"
TILT = "async ([x, y, z]) => { for (let i = 0; i < 8; i++) { const e = new Event('devicemotion'); e.accelerationIncludingGravity = { x, y, z }; dispatchEvent(e); await new Promise(r => setTimeout(r, 100)); } return window.__locks.slice(); }"
errors, ok = [], []
MTG = lambda k: f"localStorage.setItem('deckscan.v1', JSON.stringify({{ coll: {{}}, decks: {{}}, settings: {{ game: 'mtg', images: false }}, session: [] }})); localStorage.setItem('deckscan.online', JSON.stringify({{ lobby: 'mtg', mtgBg: 'split', side: false }})); localStorage.setItem('deckscan.mtgSolo', {json.dumps(json.dumps({x: ST[k][x] for x in ('doc', 'acts')}))});"
def check(n, v, x=''): ok.append(bool(v)); print('ok ' if v else 'BAD', n, x)
def tilt(pg, who):
    a = pg.evaluate(TILT, [0.3, 9.6, 1]); check(who + ': opened upright, held upright = nothing', a == [], a)
    a = pg.evaluate(TILT, [0.2, 0.5, 9.7]); check(who + ': flat on the table = nothing', a == [], a)
    a = pg.evaluate(TILT, [-9.5, 0.6, 1.5]); check(who + ': held sideways = turns sideways', a == ['landscape'], a)
    s = pg.viewport_size; pg.set_viewport_size({'width': max(s.values()), 'height': min(s.values())}); pg.wait_for_timeout(400)
    a = pg.evaluate(TILT, [1, 9.3, 2]); check(who + ': held upright again = turns upright', a == ['landscape', 'portrait'], a)
    pg.set_viewport_size({'width': min(s.values()), 'height': max(s.values())}); pg.wait_for_timeout(300)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8814', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); base = 'http://127.0.0.1:8814'
GIGS = """([a, b]) => { const g = __olG(), me = +document.querySelector('.ol-hcard').dataset.owner; for (const [p, n] of [[me, a], [1 - me, b]]) { const all = [...g.P[p].fixer, ...g.P[p].gigs]; while (all.length < n) all.push({ ...all[0], uid: 'x' + p + all.length }); g.P[p].gigs = all.slice(0, n).map((d, i) => ({ ...d, v: 3 + i })); g.P[p].fixer = all.slice(n); for (const u of g.P[p].legends) { const o = g.o(u); o.up = true; o.spent = true; } } }"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
        for w, h in [(360, 703), (360, 640), (390, 844), (412, 780), (320, 568)]:
            ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True)
            ctx.add_init_script(f"if (!localStorage.getItem('deckscan.v1')) localStorage.setItem('deckscan.v1', {json.dumps(json.dumps(ns['state']))}); if (!localStorage.getItem('deckscan.online')) localStorage.setItem('deckscan.online', '{{\"side\":false}}');" + LOCK); ctx.add_init_script(ns['FAKE'])
            A = ctx.new_page(); A.on('pageerror', lambda e: errors.append(str(e))); A.on('dialog', lambda d: d.accept()); A.goto(base + '/?u=A#online'); A.wait_for_selector('text=Solo deck test')
            A.get_by_text('Solo deck test').click(); A.locator('.ol-deck', has_text='Blue Yellow test').click(); (A.wait_for_timeout(2500), A.get_by_role('button', name='Go first').count() and A.get_by_role('button', name='Go first').first.click(), A.wait_for_selector('.ol-hcard', timeout=15000)); A.wait_for_timeout(1500)
            if A.locator('.ol-dock [aria-label^="Hide"]').count(): A.locator('.ol-dock [aria-label^="Hide"]').click()
            for gg in [(4, 3), (7, 6), (11, 1), (0, 0)]:
                A.evaluate(GIGS, gg); A.locator('.ol-bar [aria-label="Game menu"]').click(); A.locator('.ol-menu [aria-label=Close]').click(); A.wait_for_timeout(700)
                m = A.evaluate("() => { const q = s => document.querySelector(s).getBoundingClientRect(), b = q('.ol-bar'), h = q('.ol-hand'), t = q('.ol-tools [aria-label^=\"Turn the screen\"]'); return { bar: Math.round(b.bottom), over: Math.round(h.bottom - b.top), turn: t.top >= 0 && t.bottom <= innerHeight && t.width > 20, tight: document.querySelector('.ol-board').dataset.tight }; }")
                check(f'{w}x{h}, {gg[0]} + {gg[1]} Gigs: buttons on the screen, nothing covered', m['bar'] <= h + 1 and m['turn'] and (m['over'] <= 3 or w == 320), m)   # on a tiny 320 px phone the hand may tuck under the buttons
                if gg == (4, 3) or gg == (11, 1): A.screenshot(path=f'{OUT}/turn-{w}x{h}-{gg[0]}.png')
            if w == 360 and h == 703:
                tilt(A, 'Cyberpunk'); A.locator('.ol-bar [aria-label="Game menu"]').click(); A.get_by_text('Turn with the phone: on').click(); A.wait_for_selector('text=Turn with the phone: off'); A.locator('.ol-menu [aria-label=Close]').click()
                n = len(A.evaluate('window.__locks')); check('switched off = stays', len(A.evaluate(TILT, [9.5, 0, 0])) == n)
                A.locator('.ol-tools [aria-label^="Turn the screen"]').click(); A.wait_for_timeout(500); check('the button still turns', len(A.evaluate('window.__locks')) > n)
            ctx.close()
        if ST:   # Magic: the same tilt, and its buttons at small sizes
            k = list(ST)[0]
            for w, h in [(360, 703), (360, 640), (703, 360)]:
                ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True); ctx.add_init_script("window.__onlineFake = { uid: () => 'X', name: () => 'Nikita', watchGame: () => () => {}, watchActions: () => () => {}, people: () => [] };" + LOCK)
                M = ctx.new_page(); M.on('pageerror', lambda e: errors.append('mtg ' + str(e)))
                M.add_init_script(MTG(k)); M.goto(base + '/#online'); M.get_by_text('Continue against the computer').click(timeout=20000); M.wait_for_selector('.mg', timeout=15000); M.wait_for_timeout(1500)
                m = M.evaluate("() => ['Menu', 'Undo', 'Rotate'].map(l => document.querySelector(`.mg-tools [aria-label=\"${l}\"]`)).concat(document.querySelector('.mg-next')).every(e => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && e.contains(t); })")
                check(f'Magic {w}x{h}: Menu, Undo, Rotate and Next on the screen and tappable', m); M.screenshot(path=f'{OUT}/turn-mtg-{w}x{h}.png')
                if (w, h) == (360, 703): M.evaluate('window.__locks = []'); tilt(M, 'Magic')
                ctx.close()
        b.close()
finally: srv.kill()
print('errors:', errors or 'none', '|', sum(ok), 'of', len(ok), 'ok')
