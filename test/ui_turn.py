"""Turning two-sided cards over: library, card window, zoom, deck, and the online Magic game.
python3 test/ui_turn.py <app folder> <out folder>   (adds stand-in pictures to the app folder's card data)"""
import json, subprocess, sys, time, os
from playwright.sync_api import sync_playwright
ROOT, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); F = ROOT + '/data/mtg/cards.json'; J = json.load(open(F)); by = {c['n']: c['id'] for c in J['cards']}
W = 'Witch Enchanter // Witch-Blessed Meadow'; JET = 'Jetmir, Nexus of Revels'
J['printings'] = [p for p in J['printings'] if not p['id'].startswith('two-')]
for n, no in ((JET, '1509'), ("Jinnie Fay, Jetmir's Second", '1510'), ('Sol Ring', '1512'), (W, '2655')):
    k = 'two-' + no; J['printings'].insert(0, dict(id=k, c=by[n], set='x:sld', no=no, r='Rare', a='', v='', fin=['foil'], img=f'https://cards.scryfall.io/normal/front/{k}.jpg', img2=f'https://cards.scryfall.io/normal/back/{k}.jpg'))
json.dump(J, open(F, 'w')); name = {'two-1509': 'Jetmir', 'two-1510': 'Jinnie', 'two-1512': 'Sol Ring', 'two-2655': 'Witch / Meadow'}
def pic(r):
    u = r.request.url; b = '/back/' in u; n = name.get(u.split('/')[-1].split('.')[0], '?')
    r.fulfill(content_type='image/svg+xml', body=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 488 680"><rect width="488" height="680" rx="22" fill="{"#274b7a" if b else "#8a5a2b"}"/><text x="244" y="300" font-size="60" text-anchor="middle" fill="#fff">{"BACK" if b else "FRONT"}</text><text x="244" y="380" font-size="50" text-anchor="middle" fill="#fff">{n}</text></svg>')
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8814', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errs = []; U = 'http://127.0.0.1:8814/'
ok = lambda t, c: print('ok ' if c else 'BAD', t)
deck = {'id': 'd1', 'game': 'mtg', 'name': 'Test', 'format': 'commander', 'commander': by[JET], 'main': {by[JET]: 1, by['Sol Ring']: 1, by[W]: 1}, 'updated': 1}
state = {'coll': {'two-1512': {'n': 1, 'f': 0, 't': 1}}, 'decks': {'d1': deck}, 'settings': {'images': True, 'game': 'mtg'}, 'session': []}
back = lambda l: '/back/' in (l.get_attribute('src') or '')
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True); ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        ctx.route('**/cards.scryfall.io/**', pic); ctx.add_init_script(f"if (!localStorage.getItem('deckscan.v1')) localStorage.setItem('deckscan.v1', {json.dumps(json.dumps(state))}); window.__onlineFake = {{ uid: () => 'X', name: () => 'Nikita', watchGame: () => () => {{}}, watchActions: () => () => {{}}, people: () => [] }};")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(U + '#decks'); pg.wait_for_timeout(2500); pg.get_by_text('Test', exact=True).first.click(); pg.wait_for_timeout(1500); pg.screenshot(path=OUT + '/deck1.png')
        row = pg.locator('.deck-open:has-text("Sol Ring")').first; ok('deck list: button on the small picture', row.locator('.turn-btn').count() == 1)
        row.locator('.turn-btn').click(); pg.wait_for_timeout(600); ok('… turns it, without opening the card', back(row.locator('img')) and pg.locator('.card-detail').count() == 0); pg.screenshot(path=OUT + '/deck2.png')
        pg.reload(); pg.wait_for_timeout(2500); ok('… remembered after a restart', 'two-1512' in pg.evaluate("localStorage.getItem('deckscan.sides')"))
        see = lambda n: (pg.evaluate("d => dispatchEvent(new CustomEvent('deckscan:peek', { detail: d }))", {'card': by[n]}), pg.wait_for_timeout(1200))
        see('Sol Ring'); d = pg.locator('.card-detail').last; ok('card window shows the chosen side', back(d.locator('img').first)); pg.screenshot(path=OUT + '/card.png')
        d.get_by_text('Turn over').click(); pg.wait_for_timeout(500); ok('… and turns it back', not back(d.locator('img').first))
        d.get_by_text('Zoom card').click(); pg.wait_for_timeout(500); pg.locator('.lb-turn .turn-btn').click(); pg.wait_for_timeout(500); ok('zoom turns it', back(pg.locator('.lightbox img'))); pg.screenshot(path=OUT + '/zoom.png'); pg.locator('.lb-close').click()
        pg.reload(); pg.wait_for_timeout(2000); see(W); d = pg.locator('.card-detail').last; ok('Witch Enchanter: front first', 'Human Warlock // Land' in d.inner_text()); d.locator('.turn-btn').click(); pg.wait_for_timeout(500); ok('… its land with name and type', 'Back: Witch-Blessed Meadow' in d.inner_text() and back(d.locator('img').first)); pg.screenshot(path=OUT + '/witch.png')
        pg.goto(U + '#library'); pg.reload(); pg.wait_for_timeout(2500); ok('library: turn button', pg.locator('.lib-row .turn-btn').count() > 0); pg.screenshot(path=OUT + '/library.png'); ok('nothing wider than the screen', not pg.evaluate("document.documentElement.scrollWidth > innerWidth"))
        if len(sys.argv) > 3:   # positions from a real game: states.json with 'many' (Jetmir on the table) and 'witch' (in hand), 'meadow' (played as a land)
            S = json.load(open(sys.argv[3]))
            for k, sel in (('many', '.mg-field[data-p="0"] .mg-c.cr:has-text("Jetmir")'), ('witch', '.mg-h:has-text("Witch")'), ('meadow', '.mg-field[data-p="0"] .mg-c:has-text("Meadow")')):
                pg.evaluate("s => { localStorage.setItem('deckscan.mtgSolo', s); localStorage.setItem('deckscan.online', JSON.stringify({ lobby: 'mtg', side: false })); }", json.dumps({x: S[k][x] for x in ('doc', 'acts')}))
                pg.goto(U + '#online'); pg.reload(); pg.get_by_text('Continue against the computer').click(timeout=20000); pg.wait_for_selector('.mg'); pg.wait_for_timeout(1300); c = pg.locator(sel).first; im = c.locator('.mg-face img, .mg-pic img').first; b0 = back(im); c.click(); pg.wait_for_timeout(500)
                T = pg.locator('.mg-cspic'); w0 = back(T.locator('img').first); T.get_by_text('Turn over').click(); pg.wait_for_timeout(500); w1 = back(T.locator('img').first); pg.screenshot(path=f'{OUT}/game-{k}.png'); txt = pg.locator('.mg-sheet').inner_text(); pg.locator('.mg-shead button[aria-label=Close]').last.click(); pg.wait_for_timeout(400); b1 = back(im)
                ok(f'game {k}: window turns {w0} → {w1}', w0 != w1 and w0 == b0); ok(f'… table {b0} → {b1}', (b1 != b0) if k == 'many' else (b1 == b0))
                if k == 'witch': ok('… the land text', 'Witch-Blessed Meadow' in txt)
                if k == 'meadow': ok('… the land lies with its back side up', b0)
finally: srv.terminate(); print('errors', errs)
