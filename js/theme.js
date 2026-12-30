// Looks (Settings → Look). Each look recreates a playmat's style in the interface (css/themes.css):
// data-theme picks the colours, data-style the frames, type and background art. The look follows the game:
// switching to Magic switches to the Magic look.

export const THEMES = {
  cyberpunk: [
    { group: 'Game colours', items: [
      { id: 'night-city', name: 'Night City', note: 'Default', style: 'tcg', bg: '#0a0a0c' },
      { id: 'cp-red', name: 'Red', style: 'tcg', bg: '#0d0708' },
      { id: 'cp-blue', name: 'Blue', style: 'tcg', bg: '#070a12' },
      { id: 'cp-green', name: 'Green', style: 'tcg', bg: '#060c09' },
      { id: 'cp-yellow', name: 'Yellow', style: 'tcg', bg: '#0d0b06' },
    ] },
    { group: 'Playmats', items: [
      { id: 'arasaka', name: 'Arasaka Sovereign Grid', style: 'arasaka', bg: '#050506' },
      { id: 'i2077', name: '2077 Interface', style: 'i2077', bg: '#0d0b12' },
      { id: 'militech', name: 'Militech Warzone Protocol', style: 'militech', bg: '#000000' },
      { id: 'rebecca', name: 'Rebecca’s Chaos', note: 'Light', style: 'rebecca', bg: '#ebf4fb' },
    ] },
    { group: 'Our mats', items: [
      { id: 'relic', name: 'My mat', note: 'Arasaka Relic', style: 'relic', bg: '#070304' },
      { id: 'neon', name: 'Friend’s mat', note: 'Rebecca Neon', style: 'neon', bg: '#110d12' },
      { id: 'duo', name: '2-player mat', note: 'Glitch join', style: 'glitch', bg: '#0a0507' },
    ] },
  ],
  mtg: [
    { group: 'Magic', items: [
      { id: 'mtg-gold', name: 'Gold', note: 'Default', style: 'magic', bg: '#0e0c0a' },
      { id: 'mtg-w', name: 'White', note: 'Plains', style: 'magic', bg: '#100f0c' },
      { id: 'mtg-u', name: 'Blue', note: 'Island', style: 'magic', bg: '#080b12' },
      { id: 'mtg-b', name: 'Black', note: 'Swamp', style: 'magic', bg: '#0c0a0e' },
      { id: 'mtg-r', name: 'Red', note: 'Mountain', style: 'magic', bg: '#0f0908' },
      { id: 'mtg-g', name: 'Green', note: 'Forest', style: 'magic', bg: '#070c09' },
    ] },
    { group: 'Cats', items: [
      { id: 'mtg-cats', name: 'Cute Cats', note: 'Sleepy kittens', style: 'cats', bg: '#170f0d' },
    ] },
    { group: 'Warhammer 40,000', items: [
      { id: 'wh-necron', name: 'Necron Dynasties', note: 'Tomb world', style: 'necron', bg: '#060807' },
      { id: 'wh-tyranid', name: 'Tyranid Swarm', note: 'Hive fleet', style: 'tyranid', bg: '#0b0710' },
      { id: 'wh-chaos', name: 'Ruinous Powers', note: 'Chaos Undivided', style: 'chaos', bg: '#0a0605' },
      { id: 'wh-imperium', name: 'Forces of the Imperium', note: 'Imperial gothic', style: 'imperium', bg: '#060a15' },
    ] },
  ],
};
export const DEFAULT_THEME = { cyberpunk: 'night-city', mtg: 'mtg-gold' };
const all = game => (THEMES[game] || THEMES.cyberpunk).flatMap(g => g.items);

/** The look picked for a game (falls back to the game's default, e.g. for old image-mat picks). */
export function themeFor(game, settings) {
  const items = all(game), id = settings?.theme?.[game];
  return items.find(t => t.id === id) || items.find(t => t.id === DEFAULT_THEME[game]) || items[0];
}

export function applyTheme(t) {
  const root = document.documentElement;
  root.dataset.theme = t.id;
  root.dataset.style = t.style;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.bg);
  try { localStorage.setItem('deckscan.look', JSON.stringify({ theme: t.id, style: t.style, bg: t.bg })); } catch {}
}
