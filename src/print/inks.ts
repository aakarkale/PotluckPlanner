/** Ink colours for canvas work, which cannot read Tailwind classes. Keep in
 *  step with `--ink-*` and `--background` in index.css. */
export const INKS = {
  light: { paper: '#ffffff', blue: '#1f3fd0', tomato: '#ff5436' },
  dark: { paper: '#16226b', blue: '#e8ecff', tomato: '#ff6a4d' },
} as const

export type Paper = keyof typeof INKS
