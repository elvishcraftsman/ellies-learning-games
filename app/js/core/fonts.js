// Number fonts. All are bundled (SIL Open Font License / Apache) so the app works offline.
export const FONTS = [
  ['Fredoka', 'Fredoka (rounded)'],
  ['Andika', 'Andika (made for early readers)'],
  ['Atkinson Hyperlegible', 'Atkinson Hyperlegible'],
  ['Playwrite US Trad', 'Playwrite US Trad (school handwriting)'],
  ['Patrick Hand', 'Patrick Hand (handwriting)'],
  ['Kalam', 'Kalam (handwriting)'],
  ['Comic Neue', 'Comic Neue'],
  ['Lexend', 'Lexend'],
  ['Baloo 2', 'Baloo 2'],
  ['Roboto Slab', 'Roboto Slab'],
  ['Merriweather', 'Merriweather (book type)'],
  ['Courier Prime', 'Courier Prime (typewriter)'],
];
let last = '';
export function numberFont(varied) {
  if (!varied) return 'Fredoka';
  let f;
  do f = FONTS[Math.floor(Math.random() * FONTS.length)][0]; while (f === last);
  last = f;
  return f;
}
export const preloadFonts = () => Promise.all(FONTS.map(([f]) => document.fonts.load(`400 48px "${f}"`, '0123456789').catch(() => null)));
