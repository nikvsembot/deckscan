// "Good to know" under the plain words: all questions at a glance, tap one for its short answer. The first ones are
// open already. Used on card pages and in both online games. Answers come from js/qa.js.
import { html, useState, useEffect, useMemo } from '../vendor/ui.mjs';
import { qaFor, loadMore, loadFaq, mtgRulings } from './qa.js';
import { partsFor } from './parts.js';
const cx = (...a) => a.filter(Boolean).join(' ');
const SHOW = 6;
export function GoodToKnow({ game, c, text, show = x => x, open = 2, cls }) {
  const [src, setSrc] = useState(null), [tog, setTog] = useState({}), [all, setAll] = useState(false);
  useEffect(() => { let on = true; Promise.all([loadMore(game), game === 'cyberpunk' ? loadFaq() : null]).then(([more, faq]) => on && setSrc({ more, faq })); return () => { on = false; }; }, [game]);
  const [rul, setRul] = useState(null);
  useEffect(() => { setTog({}); setAll(false); setRul(null); }, [c?.id]);
  const list = useMemo(() => (src ? qaFor(game, c, text, src) : []), [src, c, text]);
  const parts = useMemo(() => partsFor(game, c, text), [game, c, text]);
  if (!list.length && !parts.length) return null;
  const shown = all || list.length <= SHOW + 1 ? list : list.slice(0, SHOW);
  return html`<div class=${cx('gtk', cls)}>
    ${parts.length > 0 && html`<div class="gtk-t">When, and what it costs</div>
      <div class="gtk-parts">${parts.map(r => html`<div class=${cx('gtk-p', r.paid && 'paid')} key=${r.k}><b>${show(r.k)}</b><span>${show(r.a)}</span></div>`)}</div>`}
    ${list.length > 0 && html`<div class="gtk-t">Good to know</div>`}
    ${shown.map(([q, a, off], i) => { const on = tog[i] ?? i < open; return html`<div class=${cx('gtk-i', on && 'on')} key=${q}>
      <button class="gtk-q" aria-expanded=${on} onClick=${() => setTog(t => ({ ...t, [i]: !on }))}><span>${show(q)}</span></button>
      ${on && html`<div class="gtk-a">${show(a)}${off && html` <small class="gtk-off">official answer</small>`}</div>`}</div>`; })}
    ${shown.length < list.length && html`<button class="gtk-more" onClick=${() => setAll(true)}>Show ${list.length - shown.length} more</button>`}
    ${game === 'mtg' && !/^Basic/.test(c?.tl || '') && (!Array.isArray(rul)
      ? html`<button class="gtk-more" disabled=${rul === 'wait'} onClick=${() => { setRul('wait'); mtgRulings(c.n).then(L => setRul(L), () => setRul('fail')); }}>${rul === 'wait' ? 'Loading…' : rul === 'fail' ? 'Couldn’t load the official rulings. Try again' : 'Show the official rulings'}</button>`
      : html`<div class="gtk-t">Official rulings</div>${rul.length ? rul.map(x => html`<p class="gtk-rul">${show(x)}</p>`) : html`<p class="gtk-rul">There are none for this card.</p>`}`)}</div>`;
}
