// "Good to know" under the plain words: all questions at a glance, tap one for its short answer. The first ones are
// open already. Used on card pages and in both online games. Answers come from js/qa.js.
import { html, useState, useEffect, useMemo } from '../vendor/ui.mjs';
import { qaFor, loadMore, loadFaq } from './qa.js';
const cx = (...a) => a.filter(Boolean).join(' ');
const SHOW = 6;
export function GoodToKnow({ game, c, text, show = x => x, open = 2, cls }) {
  const [src, setSrc] = useState(null), [tog, setTog] = useState({}), [all, setAll] = useState(false);
  useEffect(() => { let on = true; Promise.all([loadMore(game), game === 'cyberpunk' ? loadFaq() : null]).then(([more, faq]) => on && setSrc({ more, faq })); return () => { on = false; }; }, [game]);
  useEffect(() => { setTog({}); setAll(false); }, [c?.id]);
  const list = useMemo(() => (src ? qaFor(game, c, text, src) : []), [src, c, text]);
  if (!list.length) return null;
  const shown = all || list.length <= SHOW + 1 ? list : list.slice(0, SHOW);
  return html`<div class=${cx('gtk', cls)}><div class="gtk-t">Good to know</div>
    ${shown.map(([q, a, off], i) => { const on = tog[i] ?? i < open; return html`<div class=${cx('gtk-i', on && 'on')} key=${q}>
      <button class="gtk-q" aria-expanded=${on} onClick=${() => setTog(t => ({ ...t, [i]: !on }))}><span>${show(q)}</span></button>
      ${on && html`<div class="gtk-a">${show(a)}${off && html` <small class="gtk-off">official answer</small>`}</div>`}</div>`; })}
    ${shown.length < list.length && html`<button class="gtk-more" onClick=${() => setAll(true)}>Show ${list.length - shown.length} more</button>`}</div>`;
}
