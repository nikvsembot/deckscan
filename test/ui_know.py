"""Pictures and checks of "Good to know" on card pages, the word sheet and Saved chats (copy all questions).
Usage: python3 test/ui_know.py <app folder> <out folder>"""
import json, subprocess, sys, time, os
from playwright.sync_api import sync_playwright
ROOT, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8813', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errs = []
cp = {c['id'] for c in json.load(open(ROOT + '/data/cards.json'))['cards']}; mt = {c['n']: c['id'] for c in json.load(open(ROOT + '/data/mtg/cards.json'))['cards']}
chats = [{'id': 'a', 'game': 'cyberpunk', 'cards': ['minotaur'], 'names': ['Minotaur'], 'thread': [{'role': 'user', 'content': 'Too late?'}, {'role': 'assistant', 'content': 'Yes.'}, {'role': 'user', 'content': 'Sure?'}, {'role': 'assistant', 'content': 'Yes.'}], 'cost': .01, 'at': 1766900000000, 'upd': 1766900000000}]
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2, permissions=['clipboard-read', 'clipboard-write'])
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:8813/'); pg.wait_for_timeout(2500)
        def see(to, name):
            pg.evaluate("d => dispatchEvent(new CustomEvent('deckscan:peek', { detail: d }))", to); pg.wait_for_timeout(1500)
            g = pg.locator('.gtk').last
            if g.count(): g.scroll_into_view_if_needed(); print(name, 'questions', g.locator('.gtk-i').count(), 'open', g.locator('.gtk-i.on').count(), 'wide', pg.evaluate("document.documentElement.scrollWidth > innerWidth"))
            else: print(name, 'NO BLOCK')
            pg.evaluate("() => { const e = [...document.querySelectorAll('.explain')].pop(); e && e.scrollIntoView({ block: 'start' }); }"); pg.wait_for_timeout(300); pg.screenshot(path=f'{OUT}/{name}.png')
        for i in ('minotaur', 'overwatch-panam-s-gift', 'river-ward-detective-on-the-hunt'):
            if i in cp: see({'card': i}, i)
        g = pg.locator('.gtk').last; n = g.locator('.gtk-i.on').count(); g.locator('.gtk-q').nth(2).click(); print('tap opens', g.locator('.gtk-i.on').count() == n + 1); g.locator('.gtk-q').nth(0).click(); print('tap closes', g.locator('.gtk-i.on').count() == n)
        pg.evaluate("d => dispatchEvent(new CustomEvent('deckscan:peek', { detail: d }))", {'word': 'Indestructible', 'game': 'mtg'}); pg.wait_for_timeout(900); pg.screenshot(path=f'{OUT}/word.png')
        pg.goto('http://127.0.0.1:8813/?game=mtg'); pg.evaluate("c => { for (const k of ['deckscan.game']) localStorage.setItem(k, 'mtg'); }", 0); pg.reload(); pg.wait_for_timeout(2500)
        for n in ('Mask of Memory', 'The War in Heaven', 'Mystic Forge'):
            if n in mt: see({'card': mt[n]}, n.replace(' ', '-').lower())
        pg.evaluate("c => localStorage.setItem('deckscan.asks', JSON.stringify(c))", chats); pg.goto('http://127.0.0.1:8813/#chats'); pg.reload(); pg.wait_for_timeout(2000)
        pg.locator('.chat-copy').click(); pg.wait_for_timeout(400); print('copied:', repr(pg.evaluate('navigator.clipboard.readText()')), '|', pg.locator('.chat-copy').inner_text()); pg.screenshot(path=f'{OUT}/chats.png')
finally: srv.terminate(); print('errors', errs)
