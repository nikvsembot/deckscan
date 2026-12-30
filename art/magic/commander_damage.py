s=open('/tmp/bv.py').read()
CSS='''
.mg-who{overflow:visible!important}.mg-nm{line-height:1.25!important;flex:none}.cx{margin-top:2px;display:grid;gap:5px;justify-items:center;font:800 13px/1 'Mg Sans',sans-serif;color:#f4efe2;font-variant-numeric:lining-nums}
.cx .low{--r:#ffb9a8}.cx .mid{--r:#ff8a5c}.cx .hi{--r:#ff3b30}
.A{position:relative;width:46px;height:46px;border-radius:50%;background:conic-gradient(var(--r) calc(var(--v)/21*360deg),#0009 0);display:grid;place-items:center;margin-bottom:5px}.A i{width:37px;height:37px;border-radius:50%;background:url(/_p/sz.jpg) 50% 20%/150%;box-shadow:0 0 0 2px #0b0d0c}
.A b{position:absolute;bottom:-7px;background:#0b0d0c;border-radius:9px;padding:3px 7px;font-size:14px;color:var(--r)}.A b small{opacity:.7;font-size:10.5px;color:#f4efe2}
.B{display:grid;grid-template-columns:30px 1fr;gap:0 6px;margin-left:14px;align-items:center;background:#0b0d0ccc;border-radius:5px;padding:4px 7px 4px 4px;width:104px;box-sizing:border-box}.B i{grid-row:1/3;width:30px;height:32px;border-radius:3px;background:url(/_p/sz.jpg) 50% 20%/170%}.B b{font-size:15px;color:var(--r)}.B b small{opacity:.7;font-size:11px;color:#f4efe2}
.B u{height:6px;background:repeating-linear-gradient(90deg,#0000 0 calc(100%/7 - 1.5px),#0b0d0c calc(100%/7 - 1.5px) calc(100%/7)),linear-gradient(90deg,var(--r) calc(var(--v)/21*100%),#ffffff2e 0);border-radius:1px}
.C{position:relative;width:74px;height:46px;border-radius:5px;overflow:hidden;background:url(/_p/sz.jpg) 50% 18%/118%;box-shadow:0 0 0 1.5px #0b0d0c,0 0 0 2.5px color-mix(in srgb,var(--r) 70%,transparent)}
.C::before{content:'';position:absolute;inset:auto 0 0 0;height:calc(var(--v)/21*100%);background:linear-gradient(#ff5a45e6,#a80f0fe6);border-top:2px solid #ffc2b0;mix-blend-mode:hard-light}.C::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#000a,#0000 70%)}
.C b{position:absolute;z-index:1;left:6px;bottom:5px;font-size:23px;text-shadow:0 1px 3px #000,0 0 6px #000}.C b small{font-size:12px;opacity:.85}
.hi.A,.hi.B,.hi.C{animation:none;filter:drop-shadow(0 0 6px #ff3b30)}
'''
i=s.index("    b=p.chromium.launch"); j=s.index("    b.close()"); body=s[i:j]
body=body.replace("('necron','tyranid','chaos','imperium')","('A','B','C')").replace("mtgBg:'{bg}'","mtgBg:'necron'").replace("viewport={'width':1000,'height':462}","viewport={'width':844,'height':390},device_scale_factor=2.4").replace("ST['meadow']","ST['pitch']")
k=body.index("pg.wait_for_timeout(5500)"); body=body[:k]+'''pg.add_style_tag(content=CSS); pg.evaluate("""k => { const T = [...document.querySelectorAll('.mg-tags')]; T.forEach((t, n) => { t.querySelectorAll('.cd').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'cx'; const v = n ? 17 : 3; d.innerHTML = `<div class="${k} ${v > 14 ? 'hi' : v > 9 ? 'mid' : 'low'}" style="--v:${v}"><i></i><b>${v}<small>/21</small></b><u></u></div>`; if (k !== 'B') d.querySelector('u').remove(); t.after(d); }); }""",bg); pg.wait_for_timeout(500); pg.screenshot(path=f'/tmp/cv{bg}.png'); x.close()
'''
exec(compile(s[:i]+body+s[j:],'x','exec'),{'CSS':CSS,'__name__':'x'})
