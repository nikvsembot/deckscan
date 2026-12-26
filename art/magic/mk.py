import sys,random
def card(n,t='',pt='',c='#6b6f73',art='',cls='',st='',tag=''):
    return f'<div class="c {cls}" style="--f:{c};{st}"><i class="art" style="{art}"></i><b>{n}</b><u>{t}</u>{f"<em>{pt}</em>" if pt else ""}{f"<s>{tag}</s>" if tag else ""}</div>'
ART=[f'url(file:///home/claude/mg/x{i}.png) center/cover' for i in(4,5,6,7)]
AR2=[f'url(file:///home/claude/mg/x{i}.png) center/cover' for i in(1,0,2,3)]
B='#3a3d42';W='#cfc7ae';U='#5c86a8';R='#a65a45';G='#b9a25a';A='#8b9298'
def lands(items,cls=''):
    return '<div class="lands '+cls+'">'+''.join('<div class="stack">'+''.join(f'<div class="c land {"tap" if i<t else ""}" style="--f:{c};--i:{i}"><i class="art" style="background:{a}"></i><b>{n}</b></div>' for i in range(min(k,3)))+(f'<span class="n">{k}</span>' if k>1 else '')+'</div>' for n,k,t,c,a in items)+'</div>'
SW='linear-gradient(180deg,#53605a,#1c2320)'
def side(me):
    if me:
        cr=[card('Captain America, Team Leader','Legendary Creature','4/4',G,'background:'+AR2[1],'can big'),card('War Machine','Hero','3/3',R,'background:'+AR2[3],'can',tag='+1/+1 ×2'),card('Iron Man','Hero','4/4',U,'background:'+AR2[0],'tap'),card('Vision','Hero','3/3',A,'background:'+AR2[2])]
        ls=lands([('Plains',4,2,W,'linear-gradient(180deg,#b9cbd6,#c8a85c)'),('Island',3,0,U,'linear-gradient(180deg,#86a8c4,#28527a)'),('Mountain',2,2,R,'linear-gradient(180deg,#a88a80,#7a3b2c)'),('Command Tower',1,0,A,AR2[2])])
        n,life='Nikita',33;p=('61','4','0')
        cmd=card('Captain America','on the table','',G,'background:'+AR2[1],'cm out')
    else:
        cr=[card('Necron Warriors','Necron','3/2',B,'background:'+ART[0],'tap'),card('Imotekh the Stormlord','Legendary Necron','3/3',B,'background:'+ART[1],'tgt'),card('Canoptek Scarab Swarm','Insect','2/2',B,'background:'+ART[2],'tgt'),card('Skorpekh Lord','Necron','4/2',B,'background:'+ART[3],'tgt')]
        ls=lands([('Swamp',7,3,B,SW),('Vault of Whispers',1,0,A,ART[2]),('Sol Ring',1,1,A,ART[3])],'')
        n,life='Karolina',27;p=('58','9','2')
        cmd=card('Szarekh, the Silent King','Commander · costs 6','',B,'background:'+ART[1],'cm')
    piles=''.join(f'<div class="pile {k}"><i></i><b>{v}</b><small>{l}</small></div>' for k,l,v in(('lib','Library',p[0]),('gy','Graveyard',p[1]),('ex','Exile',p[2])))
    return cr,ls,n,life,cmd,piles
HAND=[('Avenge','Sorcery',R,3),('Hawkeye','Hero',R,1),('Heroic Sacrifice','Instant',W,2),('Thor, God of Thunder','Hero',R,0),('Arcane Denial','Instant',U,3),('Plains','Land',W,1)]
def page(mode,bg,theme=''):
    me=side(1);rv=side(0);out=[]
    for who,s in(('rv',rv),('me',me)):
        cr,ls,n,life,cmd,piles=s;rows=[f'<div class="crs">{"".join(cr)}</div>',ls]
        if who=='rv':rows=rows[::-1]
        out.append(f'<section class="{who}"><div class="who"><div class="life">{life}</div><div class="nm">{n}</div><div class="ct">{"" if who=="rv" else "<span>Monarch</span>"}{"<span class=cd>Commander 7/21</span>" if who=="rv" else ""}</div></div><div class="cmd">{cmd}</div><div class="field">{"".join(rows)}</div><div class="piles">{piles}</div></section>')
    hand=''.join(card(n,t,'',c,'background:'+AR2[a],'h'+('' if i in(1,2,5) else ' no'),f'--r:{i-2.5}') for i,(n,t,c,a) in enumerate(HAND))
    svg='<svg class="arr" viewBox="0 0 100 100" preserveAspectRatio="none"></svg>'
    return f'''<!doctype html><meta charset=utf8><style>
@font-face{{font-family:SC;font-weight:700;src:url(FSC)}}@font-face{{font-family:AS;font-weight:500;src:url(FA5)}}@font-face{{font-family:AS;font-weight:800;src:url(FA8)}}
*{{box-sizing:border-box;margin:0;text-decoration:none;font-style:normal}}
body{{width:100vw;height:100vh;overflow:hidden;font-family:AS;font-weight:500;color:#efe9da;background:#0d0f0e}}
.bd{{position:absolute;inset:0;background:{bg} var(--pos,center)/cover;}}.P{{--pos:0 50%}}.bd:after{{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 50% 48%,rgba(8,9,8,.38),rgba(8,9,8,.1) 75%)}}
.mode{{position:absolute;inset:0;display:grid}}
.c{{position:relative;width:var(--w);height:calc(var(--w)*1.32);flex:none;border-radius:calc(var(--w)*.06);background:#15130f;border:calc(var(--w)*.035) solid #15130f;box-shadow:0 1px 0 rgba(255,255,255,.12) inset,0 calc(var(--w)*.03) calc(var(--w)*.08) rgba(0,0,0,.65);display:flex;flex-direction:column;overflow:visible}}
.c:before{{content:'';position:absolute;inset:0;border-radius:calc(var(--w)*.03);background:var(--f);opacity:.92}}
.c>*{{position:relative}}.c .art{{order:2;flex:1;margin:0 5%;border:1px solid rgba(0,0,0,.6);display:block;background-blend-mode:normal}}
.c b{{order:1;font:800 calc(var(--w)*.105)/1.1 AS;color:#14120d;padding:4% 5% 3%;background:rgba(255,255,255,.45);margin:4% 4% 3%;border-radius:3px;white-space:nowrap;overflow:hidden;text-overflow:clip}}
.c u{{order:3;font:500 calc(var(--w)*.09)/1.1 AS;color:#14120d;padding:3% 5%;background:rgba(255,255,255,.4);margin:3% 4% 4%;border-radius:3px;white-space:nowrap;overflow:hidden}}
.c em{{position:absolute;right:-5%;bottom:-6%;font:800 calc(var(--w)*.24)/1 AS;background:#f1ead8;color:#14120d;padding:4% 8%;border-radius:calc(var(--w)*.05);box-shadow:0 1px 3px #000}}
.c s{{position:absolute;left:-5%;bottom:-6%;font:800 calc(var(--w)*.13)/1 AS;background:#2d5a3a;color:#fff;padding:5% 6%;border-radius:calc(var(--w)*.05);box-shadow:0 1px 3px #000}}
.c em,.c s{{z-index:3}}.c>em,.c>s{{position:absolute}}.tap{{transform:rotate(90deg) scale(.93);filter:brightness(.72)}}.crs .tap{{margin:0 calc(var(--w)*.16)}}
.can{{outline:3px solid #f3e6b0;outline-offset:2px}}.tgt{{outline:3px solid #e2503c;outline-offset:2px}}
section{{display:contents}}.crs,.lands{{display:flex;justify-content:center;align-items:center;gap:calc(var(--w)*.13)}}.land{{height:calc(var(--w)*.95)}}.land u{{display:none}}.lands{{--w:var(--lw);gap:calc(var(--w)*.35)}}
.stack{{position:relative;display:flex;padding-right:calc(var(--w)*.1)}}.stack .c+.c{{margin-left:calc(var(--w)*-.72)}}.stack .tap{{transform:rotate(14deg) translateY(4%);filter:brightness(.55)}}.stack .n{{position:absolute;right:-6px;top:-7px;background:#14120d;border:1px solid #efe9da88;font:800 calc(var(--w)*.27)/1 AS;padding:3px 6px;border-radius:20px}}
.field{{display:flex;flex-direction:column;justify-content:space-evenly;min-width:0;min-height:0}}
.who{{display:flex;flex-direction:column;align-items:center;justify-content:center;text-shadow:0 2px 6px #000,0 0 2px #000}}.life{{font:800 var(--life)/.8 AS;letter-spacing:-.03em}}.nm{{font:700 calc(var(--life)*.3)/1.2 SC;margin-top:6px}}
.ct span{{display:inline-block;font:800 12px/1 AS;background:#14120dcc;padding:5px 8px;border-radius:4px;margin-top:3px}}.ct .cd{{color:#ffb9a8}}.me .life{{color:#fff}}
.cmd{{display:flex;align-items:center;justify-content:center;--w:var(--cw)}}.cm.out{{opacity:.35}}
.piles{{display:flex;gap:8px;align-items:center;justify-content:center}}.pile{{text-align:center;font:800 14px/1 AS;text-shadow:0 1px 3px #000,0 0 4px #000}}.pile i{{display:block;width:var(--pw);height:calc(var(--pw)*1.35);border-radius:4px;border:2px solid #15130f;margin:0 auto 4px;box-shadow:2px 2px 0 #15130f,4px 4px 0 #2c2820,0 4px 10px #000}}.pile small{{display:block;font:500 11px/1.1 AS}}
.lib i{{background:radial-gradient(ellipse,#5b4128 0 30%,#2f2116 32% 60%,#4a3420 62%)}}.gy i{{background:linear-gradient(160deg,#7c8a80,#20302b)}}.ex i{{box-shadow:none;background:none;border:1px dashed #efe9da99}}
.hand{{display:flex;justify-content:center;align-items:flex-end;--w:var(--hw)}}.hand .c{{margin:0 calc(var(--w)*-.09);transform:rotate(calc(var(--r)*3deg)) translateY(calc(var(--r)*var(--r)*2px));height:calc(var(--w)*1.38)}}.no{{filter:brightness(.5) saturate(.7)}}.hand .c:not(.no){{outline:2px solid #f3e6b0}}
.next{{border:0;background:#f1ead8;color:#14120d;border-radius:6px;font:800 19px/1 AS;padding:0 8px;box-shadow:0 3px 0 #8d8468,0 6px 14px #000a;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px}}.next small{{font:500 13px/1 AS}}
.tools{{display:flex;gap:8px}}.tools span{{flex:1;height:40px;background:#14120dd9;border-radius:6px;display:grid;place-items:center;font:800 13px AS}}
.mana{{display:flex;gap:5px;justify-content:center}}.mana i{{width:20px;height:20px;border-radius:50%;box-shadow:0 1px 3px #000,inset 0 1px 1px #fff8}}
.phase{{font:700 15px/1 SC;text-align:center;text-shadow:0 1px 4px #000,0 0 3px #000}}
.L .mode,.P .mode{{}}
/* wide */
.W{{--w:112px;--lw:76px;--life:84px;--cw:92px;--pw:44px;--hw:112px}}
.W .mode{{grid-template:minmax(0,1fr) 26px minmax(0,1.02fr) 132px/150px 120px minmax(0,1fr) 190px;padding:14px 18px 0;column-gap:8px}}
.W .rv .who{{grid-area:1/1}}.W .rv .cmd{{grid-area:1/2}}.W .rv .field{{grid-area:1/3}}.W .rv .piles{{grid-area:1/4}}
.W .me .who{{grid-area:3/1}}.W .me .cmd{{grid-area:3/2}}.W .me .field{{grid-area:3/3}}.W .me .piles{{grid-area:3/4}}
.W .phase{{grid-area:2/3;align-self:center}}.W .hand{{grid-area:4/2/5/4;align-items:flex-start;padding-top:8px}}.W .act{{grid-area:4/4;padding-bottom:16px;display:grid;grid-template-rows:auto 1fr;gap:8px}}.W .mana{{grid-area:4/1;align-self:center;flex-wrap:wrap}}
/* phone sideways */
.S{{--w:60px;--lw:42px;--life:46px;--cw:48px;--pw:21px;--hw:62px}}
.S .mode{{grid-template:minmax(0,1fr) 13px minmax(0,1fr) 62px/70px 54px minmax(0,1fr) 104px;padding:5px 8px 0 14px;column-gap:4px}}
.S .rv .who{{grid-area:1/1}}.S .rv .cmd{{grid-area:1/2}}.S .rv .field{{grid-area:1/3}}.S .rv .piles{{grid-area:1/4}}.S .me .who{{grid-area:3/1}}.S .me .cmd{{grid-area:3/2}}.S .me .field{{grid-area:3/3}}.S .me .piles{{grid-area:3/4}}
.S .phase{{grid-area:2/3;font-size:11px}}.S .hand{{grid-area:4/2/5/4;align-items:flex-start;padding-top:4px}}.S .act{{grid-area:4/4;padding-bottom:6px;display:grid;grid-template-rows:20px 1fr;gap:4px;margin-top:-10px}}.S .tools{{gap:3px}}.S .tools span{{height:20px;font-size:10px;border-radius:4px}}.S .mana{{grid-area:4/1;align-self:center;flex-wrap:wrap}}.S .mana i{{width:14px;height:14px}}.S .next{{font-size:15px;gap:2px}}.S .next small{{font-size:11px}}
.S .pile small,.P .pile small{{display:none}}.S .piles,.P .piles{{gap:9px}}.S .pile,.P .pile{{font-size:12px}}.S .ct span,.P .ct span{{font-size:9.5px;padding:3px 5px}}.S .stack .n,.P .stack .n{{font-size:11px;padding:2px 5px}}.S .can,.S .tgt,.P .can,.P .tgt{{outline-width:2px;outline-offset:1px}}
/* phone upright */
.P{{--w:76px;--lw:54px;--life:52px;--cw:46px;--pw:26px;--hw:74px}}
.P .mode{{grid-template:62px minmax(0,1fr) 20px minmax(0,1fr) 66px 112px 52px/96px 60px minmax(0,1fr);padding:8px 8px 10px;row-gap:3px}}
.P .rv .who{{grid-area:1/1}}.P .rv .cmd{{grid-area:1/2}}.P .rv .piles{{grid-area:1/3}}.P .rv .field{{grid-area:2/1/3/4}}.P .me .field{{grid-area:4/1/5/4}}.P .me .who{{grid-area:5/1}}.P .me .cmd{{grid-area:5/2}}.P .me .piles{{grid-area:5/3}}
.P .who{{flex-flow:row wrap;column-gap:7px;row-gap:0;align-content:center}}.P .nm{{font-size:16px;margin:0}}.P .life{{font-size:44px}}.P .phase{{grid-area:3/1/4/4;font-size:13px;align-self:center}}.P .hand{{grid-area:6/1/7/4;align-items:flex-start}}.P .act{{grid-area:7/1/8/4;display:grid;grid-template-columns:1fr 1.1fr;gap:10px}}.P .act .next{{order:2}}.P .tools span{{height:100%}}.P .mana{{display:none}}
.P .cmd .c{{--w:40px}}
{theme}
</style><body class="{mode}"><div class="bd"></div><div class="mode">{"".join(out)}<div class="phase">Your turn 5 · Attack</div><div class="mana"><i style="background:#efe6c4"></i><i style="background:#5d92c4"></i><i style="background:#5d92c4"></i></div><div class="hand">{hand}</div><div class="act"><div class="tools"><span>Menu</span><span>Undo</span><span>Rotate</span></div><button class="next">Attack with 2<small>then Next turn</small></button></div></div>'''
def build(mode,bg,out,theme=''):
    import glob
    f=lambda k,w:'file://'+[x for x in glob.glob('/home/claude/mg/*/package/files/*') if k in x and f'latin-{w}-normal.woff2' in x and 'ext' not in x][0]
    open(out,'w').write(page(mode,bg,theme).replace('FSC',f('alegreya-sc',700)).replace('FA5',f('alegreya-sans',500)).replace('FA8',f('alegreya-sans',800)))
