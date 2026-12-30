// Face-down Legends as a hologram that is still decrypting: slices of real Legend cards (loaded like every card picture, never stored), always random
const F = {"goro-takemura-losing-his-way": [0.2, 0.115, 0.58, 1.9], "lucyna-kushinada-arasaka-prodigy": [0.23, 0.13, 0.5, 1.0], "jackie-welles-pour-one-out-for-me": [0.2, 0.185, 0.42, 1.41], "viktor-vektor-sit-down-and-relax": [0.27, 0.185, 0.38, 2.14], "royce-psycho-on-the-edge": [0.3, 0.185, 0.38, 2.55], "dexter-deshawn-off-the-grid": [0.5, 0.18, 0.36, 2.14], "v-corporate-exile": [0.31, 0.185, 0.33, 3.31], "panam-palmer-nomad-cavalry": [0.35, 0.18, 0.34, 2.01], "v-streetkid": [0.36, 0.185, 0.34, 1.62], "wakako-okada-peace-and-harmony": [0.34, 0.185, 0.36, 1.87]};
const K = Object.keys(F);
const at = id => { const [x, y, z, b] = F[id], q = v => v / (1 - z) * 100; return `background-image:url(/_p/${id}.jpg);background-size:${100 / z}% ${100 / z}%;background-position:${q(x)}% ${q(y)}%;filter:grayscale(1) brightness(${(b * .74).toFixed(2)}) contrast(1.85)`; };
const R = s => { let a = s * 9301 + 49297; return () => ((a = (a * 9301 + 49297) % 233280) / 233280); };
export function back(kind, seed) {
  const r = R(seed + 1), pick = seed; const p = i => K[(pick + i * 4) % K.length];
  const cuts = [0, 13, 20, 47, 53, 72, 80, 100];
  const strips = cuts.slice(0, -1).map((y, i) => { const id = p([0, 0, 0, 1, 0, 2, 0][i]), dx = [0, 6, 0, -8, 0, 5, 0][i]; return `<s style="clip-path:inset(${y}% 0 ${100 - cuts[i + 1]}% 0);--dx:${dx}cqw;animation-delay:-${(r() * 7).toFixed(1)}s"><u style="${at(id)}"></u><u class="b" style="${at(p(i % 3 + 1))}"></u></s>`; }).join('');
  const bar = Array.from({ length: 15 }, () => `<i style="width:${(1 + r() * 3).toFixed(1)}cqw"></i>`).join('');
  const code = Array.from({ length: 620 }, () => ['1C', '55', 'BD', 'E9', '7A', 'FF'][r() * 6 | 0]).join(' ');
  if (kind === 'poster') return `<div class="lb poster"><div class="im">${strips}</div><div class="gh c">${strips}</div><em>LEGEND</em><div class="ft"><b>ID://??????</b><span>${bar}</span></div></div>`;
  if (kind === 'holo') return `<div class="lb holo"><div class="im r">${strips}</div><div class="im c">${strips}</div><div class="sc"></div><div class="fr"></div><em>DECRYPTING<br>LEGEND</em></div>`;
  return `<div class="lb breach"><div class="im">${strips}</div><div class="cd" style="${at(p(0)).replace(/filter:.*/, '')}--b:${F[p(0)][3] * 1.25}">${code}</div><div class="mk">${code}</div><b>ACCESS<br>DENIED</b><div class="fr"></div></div>`;
}
export const css = `
.lb { position:absolute; inset:0; container-type:inline-size; overflow:hidden; background:#050506; border-radius:inherit; font-family:'Rajdhani','Tektur',sans-serif; }
.lb .im, .lb .gh { position:absolute; inset:0; } .lb s, .lb u { position:absolute; inset:0; text-decoration:none; background-repeat:no-repeat; }
.lb s { transform:translateX(var(--dx)); animation:lbJ 7s steps(1,end) infinite; } .lb u.b { opacity:0; animation:lbS 7s steps(1,end) infinite; animation-delay:inherit; }
@keyframes lbJ { 0%,100% { transform:translateX(var(--dx)); } 61% { transform:translateX(calc(var(--dx)*-2.2)); } 63% { transform:translateX(9cqw); } 65% { transform:translateX(calc(var(--dx)*1.6)); } 67% { transform:translateX(var(--dx)); } }
@keyframes lbS { 0%,60% { opacity:0; } 61%,97% { opacity:1; } 98%,100% { opacity:0; } }
.poster { background:#fcee0a; } .poster .im { mix-blend-mode:multiply; }
.poster .gh { mix-blend-mode:color; opacity:0; }
.poster::before { content:''; position:absolute; inset:0; z-index:2; background:radial-gradient(circle at center,#0004 .42cqw,transparent .5cqw) 0 0/1.7cqw 1.7cqw; mix-blend-mode:multiply; }
.poster em { position:absolute; z-index:4; right:0; bottom:21cqw; font:700 15cqw/1 'Tektur',sans-serif; color:#050506; background:#fcee0a; padding:2cqw 3cqw 2cqw 6cqw; clip-path:polygon(4cqw 0,100% 0,100% 100%,0 100%,0 4cqw); letter-spacing:.02em; }
.poster .ft { position:absolute; z-index:3; left:0; right:0; bottom:0; height:25cqw; background:#050506; clip-path:polygon(0 0,52% 0,58% 6cqw,100% 6cqw,100% 100%,0 100%); display:flex; align-items:flex-end; justify-content:space-between; padding:0 5cqw 4.5cqw; box-sizing:border-box; }
.poster .ft b { color:#fcee0a; font:700 10.5cqw/1 'Rajdhani'; letter-spacing:.02em; } .poster .ft span { display:flex; gap:.9cqw; height:11cqw; } .poster .ft i { background:#fcee0a; height:100%; max-width:2cqw; }
.poster::after { content:''; position:absolute; z-index:4; left:0; top:0; width:6cqw; bottom:25cqw; background:#ff003c; clip-path:polygon(0 0,100% 0,100% 38%,40% 42%,40% 100%,0 100%); }
.holo { background:radial-gradient(80% 60% at 50% 45%,#07232b,#030507); } .holo .im { mix-blend-mode:screen; }
.holo .im::after { content:''; position:absolute; inset:0; mix-blend-mode:multiply; } .holo .im.c { isolation:isolate; transform:translateX(-1.6cqw); } .holo .im.r { isolation:isolate; transform:translateX(2.6cqw); }
.holo .im.c::after { background:#02d7f2; } .holo .im.r::after { background:#ff1450; } 
.holo .sc { position:absolute; inset:0; background:repeating-linear-gradient(0deg,#000a 0 .8cqw,transparent .8cqw 2.2cqw); }
.lb .fr { position:absolute; inset:3cqw; border:1.1cqw solid #02d7f2; clip-path:polygon(0 0,26% 0,26% 5%,74% 5%,74% 0,100% 0,100% 100%,74% 100%,74% 95%,26% 95%,26% 100%,0 100%); opacity:.9; }
.holo em { position:absolute; left:7cqw; bottom:8cqw; font:700 12cqw/.95 'Tektur',sans-serif; color:#fcee0a; text-shadow:.8cqw 0 #ff1450,-.8cqw 0 #02d7f2; }
 .breach .im::after { content:''; } .breach { background:#120004; } .breach .im { opacity:.50; }
.breach .cd { position:absolute; inset:-1cqw; font:700 5cqw/4.5cqw 'Rajdhani',monospace; word-break:break-all; -webkit-background-clip:text; background-clip:text; color:transparent; filter:grayscale(1) brightness(var(--b)) contrast(2.2); overflow:hidden; }
.breach .mk { display:none; } .breach::before { content:''; position:absolute; inset:0; z-index:2; background:#ff1238; mix-blend-mode:multiply; } .breach .fr { z-index:3; border-color:#ff2a4a; }
.breach b { position:absolute; z-index:4; left:0; right:0; bottom:12cqw; text-align:center; font:700 15cqw/.95 'Tektur',sans-serif; color:#050506; background:#ff2a4a; padding:3cqw 0; }
`;
