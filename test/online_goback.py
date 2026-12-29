# Go back over turns (30 Dec 2026), the special cases, for both games: python3 test/online_goback.py <app folder> [mtg|cp]
# 1. with a turn timer, going back to an earlier turn starts that turn's clock again (it must not end by itself at once)
# 2. after conceding: "Go back and play on" takes the concession back on both devices, and the result leaves the record
# 3. opening the game again after many moves were taken back gives the same position, quickly
import json, re, subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'; GAME = sys.argv[2] if len(sys.argv) > 2 else 'mtg'; M = GAME == 'mtg'
src = open(__file__.replace('online_goback', 'online_mtg_two_phones')).read(); FAKE = src.split('FAKE = """')[1].split('"""')[0]
cp = open(__file__.replace('online_goback', 'online_undo')).read(); ns = {'json': json, 'random': __import__('random'), 'ROOT': ROOT}
exec(cp[cp.index('data = json.load'):cp.index('FAKE = ')], ns); state = ns['state'] if not M else {'coll': {}, 'decks': {}, 'settings': {'images': False, 'game': 'cyberpunk'}}
PORT = 8790 + M; srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []; bad = 0
def ok(t, c, x=''):
    global bad; bad += not c; print('ok ' if c else 'BAD', t, x)
ACTS = "Object.keys(Object.values(JSON.parse(localStorage.fakefs))[0].acts).length"
# plays a simple move straight into the shared log: the screens only follow
MOVE = """(who) => { const g = __olG(), a = g.ask; if (!a || a.who !== who || window.__lh === g.stateHash()) return false; let ans; window.__lh = g.stateHash();
  if (a.type === 'main') { const land = a.options.findIndex(o => o.k === 'land' || o.k === 'sell'); const e = a.options.findIndex(o => o.k === 'end'); ans = land >= 0 ? land : e >= 0 ? e : 0; }
  else if (a.type === 'mulligan') ans = true; else if (a.type === 'yesno') ans = M_ ? true : true; else if (a.type === 'react') ans = Math.max(0, a.options.findIndex(o => ['pass', 'done'].includes(o.k)));
  else if (a.type === 'number') ans = a.min; else if (a.type === 'pick') { ans = a.from.slice(0, Math.max(a.min, 0)).map((_, i) => i); } else if (a.type === 'block') ans = []; else ans = 0;
  const n = """ + ACTS + """; __onlineFake.push(Object.keys(JSON.parse(localStorage.fakefs))[0], n, { by: __onlineFake.uid(), who, ans, h: g.stateHash(), at: Date.now() }); return true; }"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True); ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        ctx.add_init_script(f"if (!localStorage.getItem('deckscan.v1')) localStorage.setItem('deckscan.v1', {json.dumps(json.dumps(state))}); if (!localStorage.getItem('deckscan.online')) localStorage.setItem('deckscan.online', JSON.stringify({{ side: false }})); window.M_ = {json.dumps(M)};"); ctx.add_init_script(FAKE)
        A, B = ctx.new_page(), ctx.new_page(); U = f'http://127.0.0.1:{PORT}/'
        for q in (A, B): q.on('pageerror', lambda e: errors.append(str(e))); q.on('dialog', lambda d: d.accept())
        A.goto(U + '?u=A#online')
        if M: A.get_by_text('Magic', exact=True).click()
        A.get_by_text('New online game').click(); A.get_by_text('Necron Dynasties' if M else 'Blue Yellow test').last.click(); A.wait_for_selector('.ol-link'); link = A.locator('.ol-link').inner_text()
        B.goto(link.replace(U, U + '?u=B')); B.get_by_text('Pick a deck and join').click(); B.get_by_text('Avengers Assemble' if M else 'Red Green test').last.click(); board = '.mg' if M else '.ol-board'
        A.wait_for_selector(board); B.wait_for_selector(board)
        def play(n):
            for k in range(n * 6):
                done = False
                for q, w in ((A, 0), (B, 1)): done = q.evaluate(MOVE, w) or done; q.wait_for_timeout(30)
                if done: n -= 1
                if n <= 0: break
                A.wait_for_timeout(500)
        def same(t, extra=''): A.wait_for_timeout(900); a, c = A.evaluate('__olHash()'), B.evaluate('__olHash()'); ok(t, a == c, extra); return a
        def back(q, far, btn=None):
            q.bring_to_front(); q.wait_for_timeout(1300)
            if btn: q.get_by_text(btn).click()
            else:
                if q.locator('.ol-spot').count(): q.wait_for_timeout(2500)
                if q.locator('.mg-panel').count(): q.get_by_text('See the table').click()
                q.locator('button[aria-label="Menu"], button[aria-label="Game menu"]').first.click(); q.get_by_text('Go back to an earlier move').click()
            q.screenshot(path=f'/tmp/goback-{GAME}-1.png'); r = q.locator('.bk-row'); i = min(far, r.count() - 1); r.nth(i).click(); t = q.locator('.bk-sum').inner_text(); q.screenshot(path=f'/tmp/goback-{GAME}-2.png'); q.locator('.bk-go').click(); q.wait_for_timeout(900); [x.evaluate('window.__lh = null') for x in (A, B)]; return t
        play(26); h0 = same('26 moves, same game', f"turn {A.evaluate('__olG().turnN')}")
        # timer: every move is 5 minutes old, then go back several turns
        A.evaluate("(() => { const d = JSON.parse(localStorage.fakefs), g = Object.values(d)[0]; g.doc.timer = 60; for (const a of Object.values(g.acts)) a.at -= 300000; localStorage.fakefs = JSON.stringify(d); })()")
        for q, u in ((A, 'A'), (B, 'B')): q.goto(U + f'?u={u}' + link[link.index('#'):]); q.reload(); q.wait_for_selector(board)
        A.wait_for_timeout(2500); t0 = A.evaluate('__olG().turnN'); txt = back(A, 5); n = A.evaluate(ACTS); t1 = A.evaluate('__olG().turnN'); A.wait_for_timeout(4000); B.bring_to_front(); B.wait_for_timeout(3000)
        ok('timer: the turn gone back to does not end by itself', A.evaluate(ACTS) == n and t1 < t0, f'turn {t0} -> {t1}; {txt}'); same('same game after going back')
        B.screenshot(path=f'/tmp/goback-{GAME}-3.png'); play(8); same('played on')
        h = A.evaluate('__olHash()'); B.evaluate("__onlineFake.push(Object.keys(JSON.parse(localStorage.fakefs))[0], " + ACTS + ", { by: 'B', concede: 1, at: Date.now() })"); A.wait_for_timeout(1500)
        ok('conceded: game over on both', A.evaluate('__olG().winner') == 0 and B.evaluate('__olG().winner') == 0); res = "(JSON.parse(localStorage['deckscan.online']).results || []).length"; r0 = A.evaluate(res)
        back(A, 0, 'Go back and play on'); A.wait_for_timeout(600)
        ok('after conceding: back in the game', A.evaluate('__olG().winner') is None and B.evaluate('__olG().winner') is None and A.evaluate('__olHash()') == h, f'results {r0} -> {A.evaluate(res)}'); ok('result taken off the record', r0 > 0 and A.evaluate(res) == 0)
        for k in range(6): play(3); back(A if k % 2 else B, 4)
        h = same('six more times back and forth'); t = time.time(); B.reload(); B.wait_for_selector(board); B.wait_for_function('globalThis.__olHash && __olHash()'); dt = time.time() - t
        ok('opened again: same position', B.evaluate('__olHash()') == h, f'{dt:.1f} s, {A.evaluate(ACTS)} entries')
finally: srv.kill()
print('errors:', errors[:5], 'bad:', bad); sys.exit(bool(bad or errors))
