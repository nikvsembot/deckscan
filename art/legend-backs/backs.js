// Three card backs for face-down Legends, 252 x 352. Own drawings.
const R = s => { let a = s; return () => ((a = (a * 16807) % 2147483647) / 2147483647); };
const defs = `<defs>
<filter id="gr" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .9 0 0 0 -.38"/></filter>
<filter id="wear" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".035 .05" numOctaves="4" seed="9"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 5 0 0 -3.1"/></filter>
<pattern id="dot" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><circle cx="2.5" cy="2.5" r="1.25"/></pattern>
<pattern id="dot2" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><circle cx="2.5" cy="2.5" r="1.95"/></pattern>
<pattern id="scan" width="6" height="3" patternUnits="userSpaceOnUse"><rect width="6" height="1"/></pattern></defs>`;
const wrap = (b, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 252 352">${defs}<rect width="252" height="352" fill="${b}"/>${inner}<rect width="252" height="352" filter="url(#gr)" opacity=".30"/></svg>`;
const bars = (x, y, h, col, s, n = 26) => { const r = R(s); let o = '', p = y; for (let i = 0; i < n && p < y + h; i++) { const w = 1 + Math.floor(r() * 4); o += `<rect x="${x}" y="${p}" width="14" height="${w}" fill="${col}"/>`; p += w + 1 + r() * 3; } return o; };

// A: "Unknown" — a person nobody has identified; picture torn into slices by a bad signal
function unknown(k = 0, plain) {
  const ink = '#0c0d10', pap = '#e9cf1c', red = '#d8232a', cy = '#35b7b0';
  const who = [
    // hood
    `<path d="M126 62 C88 62 74 98 73 136 C72 160 64 176 48 190 C18 202 -6 222 -14 262 V360 H266 V262 C258 222 234 202 204 190 C188 176 180 160 179 136 C178 98 164 62 126 62Z" fill="${ink}"/><path d="M126 82 C102 82 93 108 94 138 C95 166 108 190 126 196 C144 190 157 166 158 138 C159 108 150 82 126 82Z" fill="#1c1e24"/><path d="M103 126 L149 126 L146 142 L106 142Z" fill="${red}"/><path d="M103 126 L149 126 L148 130 L104 130Z" fill="#fff" opacity=".85"/><path d="M73 190 L112 230 L126 360 H96 L60 214Z M179 190 L140 230 L126 360 H156 L192 214Z" fill="#24262d"/>`,
    // mohawk, high collar
    `<path d="M112 26 L128 36 L132 22 L142 38 L154 30 L156 50 L168 50 L163 76 C172 92 170 120 165 140 L158 172 L160 196 C200 206 246 220 262 262 V360 H-10 V262 C6 220 52 206 92 196 L94 172 C82 152 78 126 82 102 C84 84 92 74 102 70 L100 46 L112 46Z" fill="${ink}"/><path d="M96 108 C94 132 100 158 118 172 L136 172 C152 158 157 132 155 104 C140 92 110 92 96 108Z" fill="#1c1e24"/><path d="M92 116 H128 V132 H96Z" fill="${red}"/><circle cx="112" cy="124" r="4" fill="#fff"/><path d="M70 214 L92 172 L122 206 L126 250 L130 206 L160 172 L182 214 L150 262 H102Z" fill="#24262d"/>`,
    // bob, headphones, shoulder plate
    `<path d="M126 58 C84 56 70 92 72 126 C70 150 66 172 74 196 L98 196 L98 210 C52 218 6 232 -10 268 V360 H262 V268 C246 232 200 218 154 210 L154 196 L178 196 C186 172 182 150 180 126 C182 92 168 56 126 58Z" fill="${ink}"/><path d="M98 112 C96 150 106 178 126 188 C146 178 156 150 154 112 L132 98 L98 118Z" fill="#1c1e24"/><rect x="62" y="116" width="20" height="38" fill="#24262d"/><rect x="170" y="116" width="20" height="38" fill="#24262d"/><path d="M100 128 H152 V140 H100Z" fill="${red}"/><path d="M100 128 H152 V131 H100Z" fill="#fff" opacity=".85"/><path d="M170 214 L236 226 L250 276 L196 262Z" fill="#24262d"/>`][k];
  let s = `<g>${`<rect width="252" height="352" fill="${pap}"/><path d="M0 0 H252 V96 L0 168Z" fill="#c9ae0c"/><rect width="252" height="352" fill="url(#dot)" opacity=".16"/>`}`;
  s += `<text x="-8" y="118" font-family="Rajdhani, Inter, sans-serif" font-weight="700" font-size="170" letter-spacing="-12" fill="${ink}" opacity=".13">??</text>`;
  if (plain) return wrap(plain, `<rect width="252" height="352" fill="${plain}"/><path d="M0 0 H252 V96 L0 168Z" fill="#000" opacity=".25"/><rect width="252" height="352" fill="url(#dot)" opacity=".2"/>${who.replaceAll(red, '#c9b39a')}`);
  const cut = [[0, 92, 0], [92, 18, -16], [110, 9, 26], [119, 34, 0], [153, 12, 20], [165, 70, 0], [235, 10, -22], [245, 107, 0]];
  s += cut.map(([y, h, dx], i) => `<clipPath id="k${k}${i}"><rect x="0" y="${y}" width="252" height="${h}"/></clipPath><g clip-path="url(#k${k}${i})">${dx ? `<g transform="translate(${dx * 1.5} 0)" opacity=".9"><g style="filter:brightness(0) invert(.55) sepia(1) hue-rotate(130deg) saturate(4)">${who}</g></g>` : ''}<g transform="translate(${dx} 0)">${who}</g></g>`).join('');
  s += `<path d="M0 300 H252 V352 H0Z" fill="${ink}"/><rect x="0" y="296" width="252" height="4" fill="${red}"/><text x="14" y="336" font-family="Rajdhani, sans-serif" font-weight="700" font-size="34" letter-spacing="3" fill="${pap}">UNKNOWN</text>${bars(224, 306, 40, pap, 7 + k)}<path d="M252 0 V34 L218 0Z" fill="${ink}"/><rect width="252" height="352" filter="url(#wear)" opacity=".16"/></g>`;
  return wrap(pap, s);
}

// B: "Street" — looking up a rainy street between towers, one person waiting under a sign
function street() {
  const r = R(77); let s = `<rect width="252" height="352" fill="#2a0c12"/><circle cx="126" cy="120" r="74" fill="#c4292c"/><circle cx="126" cy="120" r="74" fill="url(#dot)" opacity=".22"/>`;
  const wall = (dir) => { let o = ''; const X = x => (dir < 0 ? x : 252 - x);
    const L = [[96, 70, '#571a20', 210], [78, 30, '#3b1218', 224], [54, 56, '#260b10', 244], [28, -10, '#14070a', 280]];
    L.forEach(([x, top, f, bot], i) => { o += `<path d="M${X(-4)} ${top - 34} L${X(x)} ${top} L${X(x)} ${bot} L${X(-4)} 352Z" fill="${f}"/>`;
      const n = 9 + i * 3; for (let j = 0; j < n * 3; j++) { const q = r(), xx = x - 5 - r() * 20, yy = top + 12 + r() * (bot - top - 30); if (q < .42) o += `<rect x="${X(xx) - (dir < 0 ? 0 : 5)}" y="${yy.toFixed(0)}" width="${3 + (i > 1 ? 3 : 0)}" height="${2 + (i > 1 ? 1.5 : 0)}" fill="${q < .1 ? '#f0d9b0' : '#8c2b2b'}" opacity="${.5 + r() * .5}"/>`; }
      if (i === 1) o += `<path d="M${X(x)} ${top + 34} h${dir < 0 ? 12 : -12} v70 h${dir < 0 ? -12 : 12}Z" fill="${dir < 0 ? '#f0d9b0' : '#2f8f8a'}"/>`;
      if (i === 2) o += `<path d="M${X(x)} ${dir < 0 ? 170 : 132} h${dir < 0 ? 24 : -24} v${dir < 0 ? 50 : 34} h${dir < 0 ? -24 : 24}Z" fill="${dir < 0 ? '#c4292c' : '#f0d9b0'}"/>` + [0, 1, 2].map(j => `<rect x="${dir < 0 ? x + 6 : 252 - x - 19}" y="${(dir < 0 ? 177 : 137) + j * (dir < 0 ? 13 : 9)}" width="13" height="${dir < 0 ? 7 : 4}" fill="#14070a"/>`).join(''); }); return o; };
  s += wall(-1) + wall(1);
  s += [54, 72, 90].map((y, i) => `<path d="M0 ${y - 30 + i * 8} Q126 ${y + 26} 252 ${y - 36 + i * 10}" fill="none" stroke="#14070a" stroke-width="${2.6 - i * .5}"/>`).join('');
  s += `<path d="M96 214 H156 L262 352 H-10Z" fill="#1a090d"/><path d="M118 214 H134 L176 352 H76Z" fill="#c4292c" opacity=".75"/><path d="M118 214 H134 L176 352 H76Z" fill="url(#scan)" opacity=".5"/>`;
  s += `<g fill="#0b0406"><path d="M126 176 c-9 0 -13 7 -12.500 15 l-1 9 c-13 4 -18 10 -19 24 l-5 44 l10 2 l3 -26 l3 20 l-5 66 h15 l9 -56 l4 0 l9 56 h15 l-6 -66 l3 -20 l3 26 l10 -2 l-5 -44 c-1 -14 -6 -20 -19 -24 l-1 -9 c.5 -8 -2.500 -15 -10.500 -15Z"/></g><path d="M139 200 c9 3 14 8 16 17 l5 47" fill="none" stroke="#f0d9b0" stroke-width="2.200"/><path d="M136 181 c3 4 3 10 1 16" fill="none" stroke="#f0d9b0" stroke-width="2"/>`;
  for (let i = 0; i < 60; i++) { const x = r() * 270, y = r() * 350, l = 10 + r() * 22; s += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} l${(-l * .18).toFixed(1)} ${l.toFixed(0)}" stroke="#f0d9b0" stroke-width=".9" opacity="${(.1 + r() * .3).toFixed(2)}"/>`; }
  return wrap('#2a0c12', s + `<rect width="252" height="352" filter="url(#wear)" opacity=".25"/>`);
}

// C: "Optic" — a face so close you only see the implant eye
function optic() {
  const sk = '#0e2b33', li = '#1f5661', hi = '#7fb9b2', ink = '#061317', or = '#f2652a'; const cx = 112, cy = 158;
  let s = `<rect width="252" height="352" fill="${sk}"/><path d="M0 0 H252 V70 C190 60 90 70 0 118Z" fill="${ink}"/><path d="M252 60 C226 150 236 250 180 352 H252Z" fill="${ink}"/>`;
  s += `<path d="M0 118 C90 70 190 60 252 70 V96 C180 84 84 96 0 142Z" fill="${li}"/><path d="M0 232 C40 262 84 272 126 262 C166 252 196 226 214 196 C206 262 176 312 146 352 H0Z" fill="${li}"/><path d="M0 232 C40 262 84 272 126 262 C166 252 196 226 214 196 C206 262 176 312 146 352 H0Z" fill="url(#dot)" opacity=".5"/><path d="M0 290 C46 306 92 306 134 288 C112 320 96 336 84 352 H0Z" fill="${hi}"/><path d="M0 290 C46 306 92 306 134 288 C112 320 96 336 84 352 H0Z" fill="url(#dot)" opacity=".3"/>`;
  s += `<path d="M4 176 C38 116 88 92 136 98 C182 104 210 130 222 158 C196 204 150 226 104 222 C62 218 26 202 4 176Z" fill="${ink}"/><path d="M16 176 C46 128 90 108 134 113 C172 118 196 138 207 158 C184 194 146 210 106 208 C68 204 38 194 16 176Z" fill="#dfe6da"/><path d="M16 176 C46 128 90 108 134 113 C172 118 196 138 207 158 C160 134 70 140 16 176Z" fill="${hi}"/>`;
  s += `<clipPath id="lid"><path d="M16 176 C46 128 90 108 134 113 C172 118 196 138 207 158 C184 194 146 210 106 208 C68 204 38 194 16 176Z"/></clipPath><g clip-path="url(#lid)"><circle cx="${cx}" cy="${cy}" r="50" fill="${ink}"/><circle cx="${cx}" cy="${cy}" r="45" fill="${or}"/>`;
  for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24, a2 = a + .07; if (i % 6 === 5) continue; const p = (q, d) => `${(cx + Math.cos(q) * d).toFixed(1)} ${(cy + Math.sin(q) * d).toFixed(1)}`; s += `<path d="M${p(a, 43)} L${p(a2, 43)} L${p(a2, 33)} L${p(a, 33)}Z" fill="${ink}"/>`; }
  s += `<circle cx="${cx}" cy="${cy}" r="29" fill="${ink}"/><circle cx="${cx}" cy="${cy}" r="25" fill="none" stroke="${or}" stroke-width="2" stroke-dasharray="30 9"/><path d="M${cx - 13} ${cy - 13} h9 M${cx - 13} ${cy - 13} v9 M${cx + 13} ${cy + 13} h-9 M${cx + 13} ${cy + 13} v-9" stroke="#fff" stroke-width="2.400" fill="none"/><circle cx="${cx}" cy="${cy}" r="4" fill="#fff"/><path d="M${cx + 14} ${cy - 40} l22 6 l-6 14 l-18 -7Z" fill="#fff" opacity=".9"/></g>`;
  s += `<g fill="none" stroke="${ink}" stroke-width="5"><path d="M196 196 L228 232 V300 L206 326"/><path d="M60 226 L48 262 L62 288 V352"/><path d="M150 96 L164 62 H252"/></g><g fill="none" stroke="${or}" stroke-width="1.800"><path d="M196 196 L228 232 V300 L206 326"/><path d="M60 226 L48 262 L62 288 V352"/><path d="M150 96 L164 62 H252"/></g>` + [[228, 232], [48, 262], [164, 62], [228, 300]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${ink}"/><circle cx="${x}" cy="${y}" r="2.500" fill="${or}"/>`).join('');
  s += `<g stroke="${ink}" stroke-width="5" stroke-linecap="round">${[[44, 138, -16, -20], [72, 118, -12, -24], [104, 106, -5, -26], [138, 106, 5, -26], [170, 116, 12, -22], [194, 134, 17, -17]].map(([x, y, a, b]) => `<path d="M${x} ${y} l${a} ${b}"/>`).join('')}</g>`;
  return wrap(sk, s + `<rect width="252" height="352" filter="url(#wear)" opacity=".2"/>`);
}
if (typeof module !== 'undefined') module.exports = { unknown, street, optic };
