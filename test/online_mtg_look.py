# Pictures of the Magic table at different screen sizes: python3 test/online_mtg_look.py <app folder> states.json out-folder [state,state] [size,size] [background]
import json, subprocess, sys, time, os, hashlib
from playwright.sync_api import sync_playwright
ROOT, ST, OUT = sys.argv[1:4]; states = json.load(open(ST))
want = sys.argv[4].split(',') if len(sys.argv) > 4 and sys.argv[4] else list(states)
SZ = {'P': (390, 844), 'S': (844, 390), 's': (740, 360), 'p': (320, 568), 'W': (1440, 810), 'w': (1100, 700), 'T': (800, 1280), 't': (1280, 800)}
sizes = sys.argv[5].split(',') if len(sys.argv) > 5 and sys.argv[5] else ['P', 'S', 'W']; bg = sys.argv[6] if len(sys.argv) > 6 else 'split'
os.makedirs(OUT, exist_ok=True)
FAKE = "window.__onlineFake = { uid: () => 'X', name: () => 'Nikita', watchGame: () => () => {}, watchActions: () => () => {}, people: () => [] };"
data = json.load(open(ROOT + '/data/mtg/cards.json')); byc = {c['id']: c for c in data['cards']}; bypr = {p['id']: byc[p['c']] for p in data['printings']}
COL = {'W': '#e9dfb4', 'U': '#7fb2d6', 'B': '#8d8683', 'R': '#d98067', 'G': '#7fb58a'}
def pic(route):
    pid = route.request.url.split('/')[-1].split('.')[0]; c = bypr.get(pid, {'n': '?', 'tl': '', 'ci': []}); f = COL.get((c.get('ci') or ['x'])[0], '#a9b0b3'); h = int(hashlib.md5(pid.encode()).hexdigest()[:6], 16) % 360
    esc = lambda s: str(s or '').replace('&', '&amp;').replace('<', '')
    route.fulfill(content_type='image/svg+xml', body=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 488 680"><rect width="488" height="680" rx="22" fill="#15130f"/><rect x="18" y="18" width="452" height="620" rx="10" fill="{f}"/><rect x="28" y="28" width="432" height="40" rx="8" fill="#ffffff99"/><text x="38" y="57" font-size="24" font-family="serif">{esc(c['n'])}</text><rect x="36" y="76" width="416" height="306" fill="hsl({h} 35% 38%)"/><circle cx="{140+h%200}" cy="210" r="90" fill="hsl({h+40} 45% 60%)"/><rect x="28" y="388" width="432" height="38" rx="8" fill="#ffffff99"/><text x="38" y="414" font-size="20" font-family="serif">{esc(c.get('tl'))}</text><rect x="36" y="434" width="416" height="196" fill="#ffffff88"/></svg>''')
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8811', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errs = []
CHECK = """() => { const R = document.querySelector('.mg').getBoundingClientRect(), bad = [];
 for (const s of ['.mg-next', '.mg-tools button', '.mg-life', '.mg-tags span', '.mg-pile', '.mg-sfoot button', '.mg-shead button', '.mg-c .mg-face', '.mg-cc', '.mg-h'])
  for (const e of document.querySelectorAll(s)) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('.mg-under,.away')) continue; const lim = s === '.mg-h' ? 60 : 3; if (r.left < R.left - lim || r.right > R.right + lim || r.top < R.top - lim || r.bottom > R.bottom + lim) bad.push([s, e.textContent.slice(0, 20), Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]); }
 const w = [...document.querySelectorAll('.mg-c.cr .mg-face')].map(e => Math.round(e.offsetWidth)), l = [...document.querySelectorAll('.mg-c.back .mg-face')].map(e => Math.round(e.offsetWidth));
 return { bad: bad.slice(0, 5), creature: Math.min(...w, 999), other: Math.min(...l, 999), next: document.querySelector('.mg-next')?.innerText.replace(/\\n/g, ' | ') } }"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
        for z in sizes:
            touch = z not in 'Ww'
            ctx = b.new_context(viewport={'width': SZ[z][0], 'height': SZ[z][1]}, is_mobile=touch, has_touch=touch); ctx.add_init_script(FAKE); ctx.route('**/cards.scryfall.io/**', pic)
            for kk in want:
                k, _, do = kk.partition(':')
                pg = ctx.new_page(); pg.on('pageerror', lambda e, k=k, z=z: errs.append(f'{z} {k}: {e}')); pg.on('console', lambda m, k=k: errs.append(f'{k}: {m.text}') if m.type == 'error' and 'ERR_' not in m.text and 'Failed to load' not in m.text else None)
                pg.add_init_script(f"localStorage.setItem('deckscan.online', JSON.stringify({{ lobby: 'mtg', mtgBg: '{bg}', side: false }})); if (!sessionStorage.s) {{ sessionStorage.s = 1; localStorage.setItem('deckscan.mtgSolo', {json.dumps(json.dumps({x: states[k][x] for x in ('doc', 'acts')}))}); }}")
                pg.goto('http://127.0.0.1:8811/#online'); pg.get_by_text('Continue against the computer').click(timeout=20000); 
                try: pg.wait_for_selector('.mg', timeout=6000)
                except Exception: print(z, k, 'NO BOARD', errs[-3:]); pg.close(); continue
                pg.wait_for_timeout(1100)
                if do == 'menu': pg.get_by_label('Menu', exact=True).last.click()
                if do == 'log': pg.locator('.mg-mid').click()
                if do == 'bg': pg.get_by_label('Menu', exact=True).last.click(); pg.get_by_text('Background:').click()
                if do == 'card': pg.locator('.mg-h.can, .mg-c.cr.can, .mg-c.cr').first.click()
                if do == 'gy': pg.locator('.mg-piles.me .mg-pile').nth(1).click()
                if do == 'hover': pg.locator('.mg-field:nth-of-type(n) .mg-c.cr').first.hover()
                if do == 'hold': bx = pg.locator('.mg-c.cr').first.bounding_box(); pg.mouse.move(bx['x'] + 20, bx['y'] + 20); pg.mouse.down()
                pg.wait_for_timeout(700)
                print(z, k, pg.evaluate(CHECK), flush=True); pg.screenshot(path=f'{OUT}/{z}_{kk.replace(':', '-')}.jpg', type='jpeg', quality=82); pg.close()
            ctx.close()
finally: srv.kill()
print('errors', errs[:8])
from PIL import Image
for z in sizes:
    K = [k.replace(':', '-') for k in want if os.path.exists(f"{OUT}/{z}_{k.replace(':', '-')}.jpg")]; w, h = SZ[z]; c = 2 if w > h else 5; im = Image.new('RGB', (c * w, -(-len(K) // c) * h))
    for i, k in enumerate(K): im.paste(Image.open(f'{OUT}/{z}_{k}.jpg'), (i % c * w, i // c * h))
    im.save(f'{OUT}/sheet_{z}.jpg', quality=84)
