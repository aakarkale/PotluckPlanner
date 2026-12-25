// Today's special: the dish on show in the hero's biggest circle.

import type { DishKind } from '@/print/dishes'

/** Every dish we draw, neighbours as unlike each other as possible, except the
 *  potato salad. The headline asks about that one and the scroll answers it, so
 *  showing it here would spoil the joke. */
const SPECIALS: DishKind[] = [
  'samosas',
  'pie',
  'biryani',
  'salad',
  'jalebi',
  'stew',
  'gulab-jamun',
  'lemonade',
  'paneer',
  'cookies',
  'mac',
  'lassi',
  'rolls',
  'naan',
]

const STORAGE_KEY = 'potluck-special'

let last: string | null = null

/** The one after the last one shown. That is remembered between visits, so a
 *  refresh always brings something else; a first visit starts anywhere. */
export function nextSpecial(): DishKind {
  try {
    last = localStorage.getItem(STORAGE_KEY) ?? last
  } catch {
    // Storage is blocked. The page still remembers for as long as it is open.
  }
  const shown = SPECIALS.findIndex((kind) => kind === last)
  const next =
    shown === -1
      ? SPECIALS[Math.floor(Math.random() * SPECIALS.length)]
      : SPECIALS[(shown + 1) % SPECIALS.length]
  last = next
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // As above.
  }
  return next
}
