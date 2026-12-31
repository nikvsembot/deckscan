"""Game tracker (one phone between two players): every Gig die has to be visible without scrolling.
python3 test/game_fit.py <app folder with data> [out folder]"""
import json, subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else ''
L = [['v-streetkid', 'sasha-yakovleva-won-t-let-you-down', 'kerry-eurodyne-axe-attitude-audience'], ['adam-smasher-ender-of-legends', 'viktor-vektor-sit-down-and-relax', 'dexter-deshawn-off-the-grid']]
decks = {f'd{i}': {'id': f'd{i}', 'game': 'cyberpunk', 'name': f'Deck {i}', 'legends': l, 'main': {}, 'updated': 1} for i, l in enumerate(L)}
state = {'coll': {}, 'decks': decks, 'settings': {'game': 'cyberpunk'}, 'session': []}
SIZES = eval(sys.argv[3]) if len(sys.argv) > 3 else ((360, 703, 1), (360, 735, 1), (360, 735, 1.2), (390, 844, 1), (412, 915, 1), (360, 640, 1), (768, 1024, 1))
D = [4, 6, 8, 10, 12, 20]
def game(a, ta, b, tb):   # a/b = own dice, ta/tb = taken from the rival
    n = [0]; mk = lambda d, o, v: (n.__setitem__(0, n[0] + 1), {'id': n[0], 'd': d, 'v': v, 'o': o})[1]
    g = [[mk(d, 0, min(d, 4)) for d in a] + [mk(d, 1, 2) for d in ta], [mk(d, 1, d) for d in b] + [mk(d, 0, 2) for d in tb]]
    return {'g': {'v': 1, 'id': 'x', 'startedAt': 1, 'first': 0, 'players': [{'name': 'Zhopa', 'color': 'red', 'deck': 'd0', 'deckName': 'Deck 0'}, {'name': 'Perdun', 'color': 'yellow', 'deck': 'd1', 'deckName': 'Deck 1'}], 't': {'p': 1, 'n': 10}, 'fixer': [[20], [20]], 'gigs': g, 'seq': 40, 'rolled': True, 'starts': [], 'overtime': False, 'winner': None, 'log': [], 'last': None}, 'undo': []}
CASES = {'his': game([4, 6, 8, 10, 12], [6], [4, 8, 10, 12], [])}
for i in range(0, 7):
    for t in (0, 1, 3): CASES[f'{i}+{t}'] = game(D[:i], D[6 - t:], D[:6 - t] if i % 2 else D[:i], D[:t])
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8851', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); bad = errs = n = 0
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
        for w, h, z in SIZES:
            x = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True); pg = x.new_page(); er = []; pg.on('pageerror', lambda e: er.append(str(e)))
            x.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort())
            pg.add_init_script(f"localStorage.setItem('deckscan.v1', {json.dumps(json.dumps(state))});")
            if z != 1: pg.add_init_script("addEventListener('DOMContentLoaded', () => document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '.g-die small{font-size:17px!important;height:21px!important}' })))")
            if z == 1: pg.add_init_script("addEventListener('DOMContentLoaded', () => document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '.g-half{padding-left:10.2px!important;padding-right:10.2px!important}' })))")   # a fraction of a pixel less, like his phone: a full row then wraps
            for k, c in CASES.items():
                pg.goto('http://127.0.0.1:8851/#home'); pg.evaluate("s => localStorage.setItem('deckscan.game', s)", json.dumps(c)); pg.goto('http://127.0.0.1:8851/#game'); pg.reload(); pg.wait_for_selector('.g-half', timeout=9000)
                pg.wait_for_timeout(700)
                r = pg.evaluate("""() => [...document.querySelectorAll('.g-gigs')].map(e => { const R = e.getBoundingClientRect(); const cut = [...e.querySelectorAll('.g-die, .g-taken')].filter(d => { const q = d.getBoundingClientRect(); return q.top < R.top - 1.5 || q.bottom > R.bottom + 1.5 || q.left < R.left - 1.5 || q.right > R.right + 1.5; }).length; return { cut, over: e.scrollHeight - e.clientHeight, H: e.clientHeight, die: Math.round(e.querySelector('.g-die svg')?.getBoundingClientRect().width || 0), leg: e.parentElement.querySelectorAll('.g-leg').length }; })""")
                n += 1
                if any(q['cut'] for q in r): bad += 1; print('BAD', (w, h, z), k, r)
                elif k == 'his': print('ok ', (w, h, z), k, r)
                if OUT and k == 'his': pg.screenshot(path=f'{OUT}/fit-{w}x{h}-{z}.png')
            errs += len(er); er and print('ERR', er[:2]); x.close()
finally: srv.terminate()
print(n, 'screens,', bad, 'with dice cut off,', errs, 'errors')
