import type { Dish } from './types'

// Coverage is measured from one guest's seat: how much of the menu can land on
// their plate. A plate takes one serving of each dish, so spare servings of one
// dish never make up for another that runs out.

/** Servings that reach a plate. The dashboard gets the same sum, `plateServings`,
 *  from `potluck_my_events`, so change both together. */
export const plateServings = (dishes: Pick<Dish, 'servings'>[], guests: number) =>
  dishes.reduce((sum, d) => sum + Math.min(d.servings, guests), 0)

/** Percent of the menu each guest can have, or null without a guest count.
 *  Only says 100 when every dish stretches to every guest. */
export function coveragePercent(onPlates: number, dishCount: number, guests: number): number | null {
  if (guests <= 0) return null
  const wanted = dishCount * guests
  if (wanted === 0) return 0
  return onPlates >= wanted ? 100 : Math.min(99, Math.round((onPlates / wanted) * 100))
}

/** The same thing in words. Rounded down, so it is a promise the food can keep. */
export function plateSummary(dishes: Pick<Dish, 'servings'>[], guests: number): string {
  if (dishes.length === 0) return 'Nothing on the menu yet.'
  const each = Math.floor(plateServings(dishes, guests) / guests)
  if (each === dishes.length) return 'Everyone can have some of everything.'
  if (each === 0) return 'Not every guest gets a dish yet.'
  return `Each guest can have ${each} of the ${dishes.length} dishes.`
}
