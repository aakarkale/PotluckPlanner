import type { Category, Dish } from './types'

// Coverage is measured from one guest's seat: how much of the menu can land on
// their plate. A plate takes one serving of each dish, so spare servings of one
// dish never make up for another that runs out. Running out of a main hurts
// more than running out of a drink, so dishes are weighted by kind.

/** How much a dish of each kind counts. The only place these are written. */
export const WEIGHTS: Record<Category, number> = {
  main: 4,
  appetizer: 3,
  side: 3,
  dessert: 2,
  drink: 1,
  other: 1,
}

/** Per kind of dish: how many there are, and how many servings reach a plate.
 *  The dashboard gets the same thing from `potluck_my_events`. */
export type Plates = Partial<Record<Category, { dishes: number; servings: number }>>

const reaching = (dish: Pick<Dish, 'servings'>, guests: number) => Math.min(dish.servings, guests)

export function platesOf(dishes: Pick<Dish, 'category' | 'servings'>[], guests: number): Plates {
  const plates: Plates = {}
  for (const dish of dishes) {
    const kind = (plates[dish.category] ??= { dishes: 0, servings: 0 })
    kind.dishes += 1
    kind.servings += reaching(dish, guests)
  }
  return plates
}

/** Weighted percent of the menu each guest can have, or null without a guest
 *  count. Only says 100 when every dish stretches to every guest. */
export function coveragePercent(plates: Plates, guests: number): number | null {
  if (guests <= 0) return null
  let got = 0
  let wanted = 0
  for (const [category, { dishes, servings }] of Object.entries(plates)) {
    const weight = WEIGHTS[category as Category]
    got += servings * weight
    wanted += dishes * guests * weight
  }
  if (wanted === 0) return 0
  return got >= wanted ? 100 : Math.min(99, Math.round((got / wanted) * 100))
}

/** How many dishes that is, in words: a plain count, not weighted. Rounded down,
 *  so it is a promise the food can keep. */
export function plateSummary(dishes: Pick<Dish, 'servings'>[], guests: number): string {
  if (dishes.length === 0) return 'Nothing on the menu yet.'
  const each = Math.floor(dishes.reduce((sum, d) => sum + reaching(d, guests), 0) / guests)
  if (each === dishes.length) return 'Everyone can have some of everything.'
  if (each === 0) return 'Not every guest gets a dish yet.'
  return `Each guest can have ${each} of the ${dishes.length} dishes.`
}

/** Dishes that run out before everyone is served, the most missed first. */
export function shortDishes<D extends Pick<Dish, 'category' | 'servings'>>(
  dishes: D[],
  guests: number,
): D[] {
  const missed = (d: D) => (guests - d.servings) * WEIGHTS[d.category]
  return dishes.filter((d) => d.servings < guests).sort((a, b) => missed(b) - missed(a))
}
