# Gear holograms on the online board: loads the private pack through Look, puts Units with Gear on the table, takes pictures and runs checks.
# python3 test/online_gear_looks.py <app folder with data/> <pack.json> [out folder]
import json, subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT, PACK = sys.argv[1], sys.argv[2]; OUT = sys.argv[3] if len(sys.argv) > 3 else '/tmp'
src = open(__file__.replace('online_gear_looks', 'online_look_solo')).read()
ns = {}; exec(src[:src.index("base = 'http")].replace("ROOT = sys.argv[2] if len(sys.argv) > 2 else '.'", f"ROOT = {ROOT!r}"), ns)
state = ns['state']; state['settings']['images'] = True
FAKE = ns['FAKE'].replace("people: () =>", """setGear: async (t, at) => { const d = read(); d.gear = d.gear || {}; d.gear[uid] = { at, text: t }; write(d); },
    removeGear: async () => { const d = read(); delete d.gear?.[uid]; write(d); }, setMat: async () => {}, removeMat: async () => {}, getMat: async () => null,
    getGear: async (u, have) => { window.__gets = (window.__gets || 0) + 1; const x = read().gear?.[u]; return !x ? null : x.at === have ? { same: true } : x; },
    people: () =>""")
SET = """async ({ mine, theirs, legend }) => { const g = __olG(), me = +document.querySelector('.ol-hand .ol-hcard, .ol-field.mine').closest('.ol-board').querySelector('.ol-hcard').dataset.owner;
  const { db } = await import('/js/data.js'); for (const p of db.prById.values()) p.img = '/_p/' + p.c + '.jpg';
  const put = (p, list) => { for (const u of [...g.P[p].field]) { const o = g.o(u); o.gear = []; o.zone = 'trash'; } g.P[p].field = []; for (const [id, gear, x] of list) { const u = g.P[p].deck.pop(), o = g.o(u); Object.assign(o, { id, zone: 'field', up: true, spent: !!x, ctrl: p, gear: [] }); g.P[p].field.push(u); for (const q of gear) { const v = g.P[p].deck.pop(), w = g.o(v); Object.assign(w, { id: q, zone: 'gear', ctrl: p, up: true, host: u }); o.gear.push(v); } } };
  put(me, mine); put(1 - me, theirs); if (legend) { const l = g.o(g.P[me].legends[0]); l.up = true; const v = g.P[me].deck.pop(); Object.assign(g.o(v), { id: legend, zone: 'gear', ctrl: me, up: true }); l.gear = [v]; } }"""
def rerender(pg): pg.locator('.ol-bar [aria-label="Game menu"]').click(); pg.locator('.ol-menu [aria-label=Close]').click(); pg.wait_for_timeout(700)
M = 'mantis-blades'; J = 'mandibular-upgrade'; G = 'guts-rebecca-s-carnage'
A1 = [['swordwise-huscle', [M, J, G]], ['modded-muramasa', ['netwatch-netdriver', 'the-relic-experimental-biochip', 'zetatech-berserk'], 1], ['goro-takemura-losing-his-way', ['gorilla-arms']]]
B1 = [['panam-palmer-strength-through-family', ['sandevistan']], ['screw', []], ['minotaur', ['riot-shield', 'dying-night-v-s-pistol']]]
errors = []; srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8813', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); base = 'http://127.0.0.1:8813'
ok = []; 
def check(n, v): ok.append(bool(v)); print('ok ' if v else 'BAD', n)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
        for name, vp, mob in [('phone', (390, 844), True), ('side', (844, 390), True), ('pc', (1366, 768), False)]:
            ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, device_scale_factor=2 if mob else 1, is_mobile=mob, has_touch=mob)
            ctx.add_init_script(f"if (!localStorage.getItem('deckscan.v1')) localStorage.setItem('deckscan.v1', {json.dumps(json.dumps(state))});"); ctx.add_init_script(FAKE)
            A = ctx.new_page(); A.on('pageerror', lambda e: errors.append(str(e))); A.on('dialog', lambda d: (errors.append('dialog ' + d.message), d.accept()))
            A.goto(base + '/?u=A#online'); A.wait_for_selector('text=New online game')
            A.locator('.ol-record .btn.small', has_text='Change').first.click(); A.wait_for_selector('text=Load the gear pictures')
            A.locator('input[accept*="json"]').set_input_files(PACK); A.wait_for_selector('text=Change the gear pictures', timeout=15000)
            A.get_by_text('Solo deck test').click(); A.locator('.ol-deck', has_text='Blue Yellow test').click(); A.wait_for_selector('.ol-board'); A.wait_for_timeout(1500)
            keep = A.locator('.ol-dock .btn.primary');  keep.count() and keep.first.click(); A.wait_for_timeout(1200)
            for _ in range(4):
                if A.locator('.ol-spot').count(): A.locator('.ol-spot').first.click(); A.wait_for_timeout(200)
            A.evaluate(SET, {'mine': A1, 'theirs': B1, 'legend': M}); 
            if A.locator('.ol-dock [aria-label^="Hide"]').count(): A.locator('.ol-dock [aria-label^="Hide"]').click()
            rerender(A); A.mouse.move(5, 5); A.wait_for_timeout(900); A.screenshot(path=f'{OUT}/gl-{name}.png')
            check(name + ': 6 cards with holograms', A.locator('.ol-slot.looks').count() == 6)
            A.evaluate("import('/js/online/gear-looks.js').then(m => document.querySelectorAll('.ol-field.mine .gk').forEach(e => m.distort(e)))"); A.wait_for_timeout(40)
            for i in range(3): A.locator('.ol-field.mine').screenshot(path=f'{OUT}/gl-{name}-tear{i}.png')
            A.evaluate("import('/js/online/gear-looks.js').then(m => m.gearAct(document.querySelector('.ol-board'), document.querySelector('.ol-field.mine .ol-slot').dataset.k, 'block'))"); A.wait_for_timeout(330); A.locator('.ol-field.mine').screenshot(path=f'{OUT}/gl-{name}-bite.png'); A.wait_for_timeout(900)
            check(name + ': distortion cleans up', A.evaluate("[...document.querySelectorAll('.gk[data-gl]')].length") <= 5)
            box = A.locator('.ol-field.mine .ol-slot').first.locator('.ol-face').bounding_box(); A.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); A.wait_for_timeout(400)
            check(name + ': tap opens the Unit with its Gear', A.locator('.ol-gearrow button').count() == 3); A.screenshot(path=f'{OUT}/gl-{name}-sheet.png'); A.locator('.ol-sheet [aria-label=Close]').click()
            A.locator('.ol-bar [aria-label="Game menu"]').click(); A.get_by_text('Gear holograms: on').click(); A.locator('.ol-menu [aria-label=Close]').click(); A.wait_for_timeout(300)
            check(name + ': off = Gear cards peek out again', A.locator('.ol-slot.looks').count() == 0 and A.locator('.ol-gcard').count() > 5)
            if name == 'phone':
                B = ctx.new_page(); B.on('pageerror', lambda e: errors.append(str(e))); B.goto(base + '/?u=B#online'); B.wait_for_selector('text=New online game'); B.evaluate("indexedDB.deleteDatabase('deckscan-gear')")
                B.evaluate("(async () => { const m = await import('/js/online/gear-looks.js'); await m.loadGear(__onlineFake, ['A']); })()"); B.locator('.ol-record .btn.small', has_text='Change').first.click()
                B.wait_for_timeout(500); check('the other player gets them without loading a file', B.get_by_text('Gear holograms: ').count() > 0 or B.get_by_text('Change the gear pictures').count() > 0)
            ctx.close()
        b.close()
finally: srv.kill()
print('errors:', errors or 'none', '|', sum(ok), 'of', len(ok), 'ok')
