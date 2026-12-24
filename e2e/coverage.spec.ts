// The coverage rule on its own: one guest, one plate, one serving of each dish,
// and a main matters more than a drink.
import { expect, test } from '@playwright/test'
import { coveragePercent, platesOf, plateSummary, shortDishes, WEIGHTS } from '../src/lib/coverage'
import type { Category } from '../src/lib/types'

type Menu = [Category, number][]
const dishes = (menu: Menu) => menu.map(([category, servings]) => ({ category, servings }))
const percent = (menu: Menu, guests: number) => coveragePercent(platesOf(dishes(menu), guests), guests)
const summary = (menu: Menu, guests: number) => plateSummary(dishes(menu), guests)

// The potluck that used to read "408%, everyone's covered" with 5 hot
// chocolates for 12 guests.
const CHRISTMAS: Menu = [
  ['dessert', 10],
  ['main', 10],
  ['drink', 5],
  ['main', 12],
  ['main', 12],
]

test('coverage is what one guest can put on their plate', () => {
  // (34 x 4 + 10 x 2 + 5 x 1) / (12 x 15)
  expect(percent(CHRISTMAS, 12)).toBe(89)
  expect(summary(CHRISTMAS, 12)).toBe('Each guest can have 4 of the 5 dishes.')
  expect(percent([['main', 12], ['drink', 12]], 12)).toBe(100)
  expect(summary([['main', 12], ['drink', 12]], 12)).toBe('Everyone can have some of everything.')
  // Spare servings of one dish never cover for another.
  expect(percent([['main', 500], ['main', 6]], 12)).toBe(75)
  expect(percent([['main', 8]], 12)).toBe(67)
  expect(summary([['main', 8]], 12)).toBe('Not every guest gets a dish yet.')
})

test('running short of a main costs most, then starters and sides, dessert, drinks', () => {
  const kinds: Category[] = ['main', 'appetizer', 'side', 'dessert', 'drink']
  /** Everything stretches to all 12 guests but one dish, which serves half. */
  const without = (short: Category) => percent(kinds.map((kind) => [kind, kind === short ? 6 : 12]), 12)
  expect(kinds.map(without)).toEqual([85, 88, 88, 92, 96])

  // The same order names the dishes to fix first.
  expect(shortDishes(dishes(kinds.map((kind) => [kind, 6])), 12).map((d) => d.category)).toEqual(kinds)
  expect(shortDishes(dishes([['drink', 1], ['main', 10], ['main', 12]]), 12)).toEqual(
    dishes([['drink', 1], ['main', 10]]),
  )
  expect(Object.values(WEIGHTS).every((weight) => weight > 0)).toBe(true)
})

test('coverage never rounds up to finished, and copes with nothing', () => {
  expect(percent([['main', 300], ['drink', 299]], 300)).toBe(99)
  expect(percent([], 12)).toBe(0)
  expect(summary([], 12)).toBe('Nothing on the menu yet.')
  expect(percent([['main', 10]], 0)).toBeNull()
})
