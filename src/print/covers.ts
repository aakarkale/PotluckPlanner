import { DISH_KINDS, type DishKind } from '@/print/dishes'

export type CoverPhoto =
  | 'baking'
  | 'breakfast'
  | 'brunch'
  | 'burgers'
  | 'cake'
  | 'cookies'
  | 'curry'
  | 'gingerbread'
  | 'pasta'
  | 'picnic'
  | 'pie'
  | 'pizza'
  | 'pumpkin'
  | 'salad'
  | 'skewers'
  | 'soup'
  | 'table'
  | 'tacos'

/**
 * Which photo suits an event's name. First match wins, so festivals come
 * before meals. `null` means we have no honest photo of that menu and the
 * drawn dishes do it better.
 */
const PHOTOS: [RegExp, CoverPhoto | null][] = [
  [/\b(diwali|deepavali|holi|navratri|rakhi|raksha bandhan|ganesh|onam|pongal|lohri|durga puja|biryani)\b/, null],
  [/\b(eid|iftar|ramadan|hanukkah|chanukah|lunar|chinese|sushi|japanese)\b/, null],
  [/\b(thanksgiving|friendsgiving)\b/, 'pie'],
  [/\b(christmas|xmas|holidays?|gingerbread)\b/, 'gingerbread'],
  [/\b(halloween|spooky|pumpkins?)\b/, 'pumpkin'],
  [/\b(indian|desi|curry|curries|sangeet|mehndi|mehendi)\b/, 'curry'],
  [/\b(tacos?|mexican|cinco de mayo)\b/, 'tacos'],
  [/\bpizzas?\b/, 'pizza'],
  [/\b(pasta|spaghetti|italian)\b/, 'pasta'],
  [/\bbrunch\b/, 'brunch'],
  [/\b(breakfast|pancakes?)\b/, 'breakfast'],
  [/\b(cookout|burgers?|game day|super bowl|tailgate|watch party|4th of july|fourth of july|july 4th|labor day|memorial day)\b/, 'burgers'],
  [/\b(bbq|barbecue|barbeque|grill|grilling)\b/, 'skewers'],
  [/\b(picnic|easter|park)\b/, 'picnic'],
  [/\b(soup|chili|stew|winter)\b/, 'soup'],
  [/\bpies?\b/, 'pie'],
  [/\bcookies?\b/, 'cookies'],
  [/\b(birthday|cakes?)\b/, 'cake'],
  [/\b(bake|baking|desserts?)\b/, 'baking'],
  [/\b(vegan|vegetarian|veggie|salad|garden|summer)\b/, 'salad'],
  [/\b(office|work|team|company|lunch)\b/, 'table'],
]

/** The photo for an event's cover, or null to use the drawn dishes. */
export function coverPhoto(name: string): CoverPhoto | null {
  const normalized = name.toLowerCase()
  return PHOTOS.find(([pattern]) => pattern.test(normalized))?.[1] ?? null
}

/** Occasions with an obvious menu. Everything else gets a stable shuffle. */
const COVERS: [RegExp, [DishKind, DishKind, DishKind]][] = [
  [/\b(diwali|deepavali|holi|navratri|rakhi|raksha bandhan|ganesh|onam|pongal|lohri|durga puja)\b/, ['samosas', 'jalebi', 'gulab-jamun']],
  [/\b(eid|iftar|ramadan)\b/, ['samosas', 'biryani', 'gulab-jamun']],
  [/\b(indian|desi|curry|biryani|sangeet|mehndi|mehendi)\b/, ['naan', 'biryani', 'paneer']],
  [/\b(thanksgiving|friendsgiving|christmas|xmas|holiday)\b/, ['rolls', 'pie', 'potato-salad']],
  [/\b(brunch|breakfast)\b/, ['rolls', 'potato-salad', 'lemonade']],
  [/\b(picnic|bbq|barbecue|barbeque|cookout|summer|garden|backyard)\b/, ['lemonade', 'potato-salad', 'salad']],
  [/\b(dessert|bake|baking|cookies?|birthday)\b/, ['cookies', 'pie', 'jalebi']],
  [/\b(soup|chili|stew|winter)\b/, ['rolls', 'stew', 'mac']],
]

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Three dishes for an event's cover. Same name, same cover, on every device. */
export function coverDishes(name: string): [DishKind, DishKind, DishKind] {
  const normalized = name.toLowerCase()
  for (const [pattern, dishes] of COVERS) {
    if (pattern.test(normalized)) return dishes
  }
  // Offsets smaller than the number of dishes, so the three never repeat.
  const start = hash(normalized) % DISH_KINDS.length
  const at = (step: number) => DISH_KINDS[(start + step) % DISH_KINDS.length]
  return [at(0), at(5), at(9)]
}
