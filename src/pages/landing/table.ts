import type { DishKind } from '@/print/dishes'

export interface Seat {
  kind: DishKind | null
  dish: string
  /** Null means nobody has taken it yet. */
  who: string | null
}

/** The finished table: seven dishes with names on them and one gap. The scene
 *  lays these out three, two, three; the static version is a plain grid. */
export const SEATS: Seat[] = [
  { kind: 'samosas', dish: 'Samosas', who: 'Arjun' },
  { kind: 'mac', dish: 'Mac & cheese', who: 'Theo' },
  { kind: 'biryani', dish: 'Biryani', who: 'Priya' },
  { kind: 'potato-salad', dish: 'Potato salad', who: 'Dana' },
  { kind: null, dish: 'Something green', who: null },
  { kind: 'jalebi', dish: 'Jalebi', who: 'Meera' },
  { kind: 'lemonade', dish: 'Lemonade', who: 'June' },
  { kind: 'pie', dish: 'Cherry pie', who: 'Sam' },
]
