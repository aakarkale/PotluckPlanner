// The coverage rule on its own: one guest, one plate, one serving of each dish.
import { expect, test } from '@playwright/test'
import { coveragePercent, plateServings, plateSummary } from '../src/lib/coverage'

const menu = (...servings: number[]) => servings.map((n) => ({ servings: n }))
const measure = (servings: number[], guests: number) => {
  const dishes = menu(...servings)
  return [
    coveragePercent(plateServings(dishes, guests), dishes.length, guests),
    guests > 0 ? plateSummary(dishes, guests) : null,
  ]
}

test('coverage is what one guest can put on their plate', () => {
  // The potluck that used to read "408%, everyone's covered" with 5 hot
  // chocolates for 12 guests.
  expect(measure([10, 10, 5, 12, 12], 12)).toEqual([82, 'Each guest can have 4 of the 5 dishes.'])
  expect(measure([12, 12, 12], 12)).toEqual([100, 'Everyone can have some of everything.'])
  // Spare servings of one dish never cover for another.
  expect(measure([500, 6], 12)).toEqual([75, 'Each guest can have 1 of the 2 dishes.'])
  expect(measure([500], 12)).toEqual([100, 'Everyone can have some of everything.'])
  expect(measure([8], 12)).toEqual([67, 'Not every guest gets a dish yet.'])
})

test('coverage never rounds up to finished, and copes with nothing', () => {
  expect(measure([300, 299], 300)).toEqual([99, 'Each guest can have 1 of the 2 dishes.'])
  expect(measure([], 12)).toEqual([0, 'Nothing on the menu yet.'])
  expect(measure([10], 0)).toEqual([null, null])
})
