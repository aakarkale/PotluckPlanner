// The food, drawn in code and seen from directly above. Every dish is painted
// in ordinary colours inside a 100 x 100 space centred on 0,0; halftone.ts
// turns it into two inks. No image files, no licences, sharp at any size.

import type { Category } from '@/lib/types'

type Ctx = CanvasRenderingContext2D

export const DISH_KINDS = [
  'potato-salad',
  'pie',
  'mac',
  'stew',
  'rolls',
  'cookies',
  'lemonade',
  'salad',
  'biryani',
  'samosas',
  'paneer',
  'naan',
  'jalebi',
  'gulab-jamun',
  'lassi',
] as const
/** `empty-plate` is for empty states, so it never turns up as someone's food. */
export type DishKind = (typeof DISH_KINDS)[number] | 'empty-plate'

/** Used when a dish's name gives nothing away. */
const CATEGORY_DISH: Record<Category, DishKind> = {
  appetizer: 'samosas',
  main: 'stew',
  side: 'salad',
  dessert: 'pie',
  drink: 'lemonade',
  other: 'cookies',
}

/** First match wins, so specific dishes sit above the words they contain
 *  ("potato salad" before "salad", "chicken biryani" before "chicken"). */
const NAMED_DISHES: [RegExp, DishKind][] = [
  [/\b(biryani|biriyani|pulao|pulav|pilaf|fried rice|jeera rice|lemon rice|tehri|khichdi)\b/, 'biryani'],
  [/\b(samosas?|pakoras?|pakodas?|bhajis?|bhajiyas?|kachoris?|vadas?|vada pav|puffs?|chaat|pani puri|gol ?gappas?|cutlets?|spring rolls?|empanadas?)\b/, 'samosas'],
  [/\b(gulab ?jamuns?|rasgullas?|rasmalai|lad+oos?|lad+us?|kheer|halwa|barfi|burfi|peda|modak)\b/, 'gulab-jamun'],
  [/\b(jalebis?|imarti|churros?|funnel cake)\b/, 'jalebi'],
  [/\b(lassi|chai|masala chai|chaas|buttermilk|thandai|smoothies?|milkshakes?)\b/, 'lassi'],
  [/\b(naan|naans|roti|rotis|chapatis?|parathas?|kulchas?|puris?|pooris?|bhaturas?|dosas?|uttapam|flatbreads?|pita)\b/, 'naan'],
  [/\b(paneer|butter chicken|tikka|masala|curry|curries|korma|vindaloo|dal|daal|dhal|sambar|rasam|chole|chana|rajma|kadhi|palak|saag|aloo|gobi|bhindi|baingan|kofta|makhani|rogan josh|nihari|haleem|sabzi|sabji|pav bhaji|undhiyu)\b/, 'paneer'],
  [/\b(potato|egg|macaroni|pasta|tuna|chicken) salad\b|\b(devilled|deviled) eggs?\b|\braita\b/, 'potato-salad'],
  [/\b(mac|macaroni|casserole|lasagn[ae]|gratin|baked (ziti|pasta)|enchiladas?|pot ?pie)\b/, 'mac'],
  [/\b(pies?|tarts?|cobbler|quiche|cheesecake|cake|crumble)\b/, 'pie'],
  [/\b(cookies?|brownies?|biscotti|shortbread|bars?|cupcakes?|muffins?|donuts?|doughnuts?)\b/, 'cookies'],
  [/\b(rolls?|buns?|bread|biscuits?|cornbread|focaccia|garlic bread|sliders?|dumplings?|momos?)\b/, 'rolls'],
  [/\b(stew|soup|chil+i|gumbo|ramen|pozole|ratatouille|beans|meatballs|pot roast|turkey|ham|brisket|ribs)\b/, 'stew'],
  [/\b(salads?|slaw|coleslaw|greens?|veg(gies|etables)?|guac(amole)?|kachumber|crudit[eé]s?)\b/, 'salad'],
  [/\b(lemonade|punch|sangria|juice|soda|iced tea|sweet tea|cider|wine|beer|water|nimbu pani|mocktails?|cocktails?)\b/, 'lemonade'],
]

/** The picture for a dish on the list: by its name, else by its category. */
export function dishKindFor(name: string, category: Category): DishKind {
  const normalized = name.toLowerCase()
  for (const [pattern, kind] of NAMED_DISHES) {
    if (pattern.test(normalized)) return kind
  }
  return CATEGORY_DISH[category]
}

const TAU = Math.PI * 2

/** Small seeded generator: the same dish has to come out the same every time. */
function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function disc(c: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = fill
  c.fill()
}

function ring(c: Ctx, x: number, y: number, r: number, width: number, stroke: string) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.lineWidth = width
  c.strokeStyle = stroke
  c.stroke()
}

/** Light always comes from the top left. */
function lit(c: Ctx, x: number, y: number, r: number, light: string, dark: string) {
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r * 1.05)
  g.addColorStop(0, light)
  g.addColorStop(1, dark)
  return g
}

function castShadow(c: Ctx, r = 44) {
  const g = c.createRadialGradient(2.5, 3.5, r * 0.82, 2.5, 3.5, r + 3)
  g.addColorStop(0, 'rgba(40,60,150,0.75)')
  g.addColorStop(1, 'rgba(40,60,150,0)')
  disc(c, 2.5, 3.5, r + 3, g)
}

function leaf(c: Ctx, x: number, y: number, length: number, turn: number, fill: string, vein: string) {
  c.save()
  c.translate(x, y)
  c.rotate(turn)
  c.beginPath()
  c.moveTo(-length / 2, 0)
  c.bezierCurveTo(-length / 4, -length * 0.42, length / 4, -length * 0.36, length / 2, 0)
  c.bezierCurveTo(length / 4, length * 0.36, -length / 4, length * 0.42, -length / 2, 0)
  c.fillStyle = fill
  c.fill()
  c.beginPath()
  c.moveTo(-length * 0.42, 0)
  c.lineTo(length * 0.4, 0)
  c.lineWidth = length * 0.06
  c.strokeStyle = vein
  c.stroke()
  c.restore()
}

function bowl(c: Ctx, r: number, rimLight: string, rimDark: string, inside: string) {
  castShadow(c, r)
  disc(c, 0, 0, r, lit(c, 0, 0, r, rimLight, rimDark))
  disc(c, 0, 0, r * 0.88, inside)
}

const PAINTERS: Record<DishKind, (c: Ctx) => void> = {
  'empty-plate': (c) => {
    const rand = seeded(5)
    castShadow(c, 45)
    disc(c, 0, 0, 45, lit(c, 0, 0, 45, '#ffffff', '#c3cff6'))
    ring(c, 0, 0, 41.5, 2.6, '#2646d3')
    ring(c, 0, 0, 37.4, 1.1, '#2646d3')
    disc(c, 0, 0, 29, lit(c, 0, 0, 29, '#dfe6fc', '#ffffff'))
    ring(c, 0, 0, 29, 1, '#8fa2df')
    for (let i = 0; i < 16; i++) {
      const a = rand() * 2.2 + 0.2
      const d = 6 + rand() * 16
      disc(c, Math.cos(a) * d, Math.sin(a) * d, 0.7 + rand() * 1.5, rand() > 0.5 ? '#e8432c' : '#b8562f')
    }
  },

  // The retro kind: egg slices round the edge, parsley and paprika on top.
  'potato-salad': (c) => {
    const rand = seeded(11)
    bowl(c, 45, '#5d7be8', '#1c39b8', '#16309c')
    disc(c, 0, 0, 38.5, '#f3dfae')
    for (let i = 0; i < 120; i++) {
      const a = rand() * TAU
      const d = Math.sqrt(rand()) * 35
      const s = 3 + rand() * 2.6
      c.save()
      c.translate(Math.cos(a) * d, Math.sin(a) * d)
      c.rotate(rand() * TAU)
      c.beginPath()
      c.roundRect(-s + 0.8, -s * 0.75 + 0.9, s * 2, s * 1.5, 1.4)
      c.fillStyle = 'rgba(150,95,60,0.6)'
      c.fill()
      c.beginPath()
      c.roundRect(-s, -s * 0.75, s * 2, s * 1.5, 1.4)
      c.fillStyle = rand() > 0.5 ? '#fff6dc' : '#fbe6b4'
      c.fill()
      c.restore()
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU - 0.4
      const x = Math.cos(a) * 26
      const y = Math.sin(a) * 26
      c.save()
      c.translate(x, y)
      c.rotate(a + Math.PI / 2)
      c.beginPath()
      c.ellipse(0.9, 1.3, 9.2, 7.6, 0, 0, TAU)
      c.fillStyle = 'rgba(60,50,110,0.7)'
      c.fill()
      c.beginPath()
      c.ellipse(0, 0, 9, 7.4, 0, 0, TAU)
      c.fillStyle = '#ffffff'
      c.fill()
      c.beginPath()
      c.ellipse(0, 0.2, 4.6, 4.1, 0, 0, TAU)
      c.fillStyle = '#ff8a3a'
      c.fill()
      c.restore()
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU
      leaf(c, Math.cos(a) * 5.4, Math.sin(a) * 5.4, 11, a, i % 2 ? '#2f8f52' : '#1d6a48', '#9fd0a8')
    }
    disc(c, 0, 0, 2.6, '#e8432c')
    for (let i = 0; i < 70; i++) {
      const a = rand() * TAU
      const d = 11 + rand() * 25
      disc(c, Math.cos(a) * d, Math.sin(a) * d, 0.45 + rand() * 0.55, '#d8351f')
    }
  },

  pie: (c) => {
    castShadow(c, 45)
    disc(c, 0, 0, 45, lit(c, 0, 0, 45, '#e9eefc', '#8fa2df'))
    const flutes = 26
    for (let i = 0; i < flutes; i++) {
      const a = (i / flutes) * TAU
      const x = Math.cos(a) * 37.5
      const y = Math.sin(a) * 37.5
      disc(c, x + 0.6, y + 0.9, 5.2, '#8a3f22')
      disc(c, x, y, 5, lit(c, x, y, 5, '#ffd9a0', '#d98645'))
    }
    disc(c, 0, 0, 34, '#7e1f16')
    disc(c, 0, 0, 33, '#e23a25')
    const rand = seeded(4)
    for (let i = 0; i < 90; i++) {
      const a = rand() * TAU
      const d = Math.sqrt(rand()) * 31
      const x = Math.cos(a) * d
      const y = Math.sin(a) * d
      disc(c, x, y, 3.2, lit(c, x, y, 3.2, '#ff7a5c', '#a81d17'))
    }
    c.save()
    c.beginPath()
    c.arc(0, 0, 34.5, 0, TAU)
    c.clip()
    for (const turn of [Math.PI / 4, -Math.PI / 4]) {
      c.save()
      c.rotate(turn)
      for (let i = -2; i <= 2; i++) {
        const y = i * 13.5
        c.fillStyle = 'rgba(80,16,30,0.75)'
        c.fillRect(-40, y - 2.4, 80, 6.6)
        const g = c.createLinearGradient(0, y - 3.4, 0, y + 3.4)
        g.addColorStop(0, '#ffe3b3')
        g.addColorStop(1, '#e09a55')
        c.fillStyle = g
        c.fillRect(-40, y - 3.4, 80, 6.6)
      }
      c.restore()
    }
    c.restore()
  },

  mac: (c) => {
    const rand = seeded(23)
    const box = (inset: number, r: number, fill: string, dx = 0, dy = 0) => {
      c.beginPath()
      c.roundRect(-45 + inset + dx, -32 + inset + dy, 90 - inset * 2, 64 - inset * 2, r)
      c.fillStyle = fill
      c.fill()
    }
    box(-1, 13, 'rgba(40,60,150,0.45)', 3, 4)
    c.fillStyle = '#c2301d'
    c.beginPath()
    c.roundRect(-49, -11, 98, 22, 7)
    c.fill()
    box(0, 12, '#e5432c')
    box(4, 9, '#8f1f18')
    box(5, 8, '#ffc65c')
    c.save()
    c.beginPath()
    c.roundRect(-40, -27, 80, 54, 8)
    c.clip()
    c.lineCap = 'round'
    for (let i = 0; i < 210; i++) {
      const x = -42 + rand() * 84
      const y = -29 + rand() * 58
      const start = rand() * TAU
      c.beginPath()
      c.arc(x + 0.7, y + 1, 3.8, start, start + 2.5)
      c.lineWidth = 3.8
      c.strokeStyle = '#a8512a'
      c.stroke()
      c.beginPath()
      c.arc(x, y, 3.8, start, start + 2.5)
      c.lineWidth = 3
      c.strokeStyle = rand() > 0.45 ? '#ffe39a' : '#ffcf6a'
      c.stroke()
    }
    for (let i = 0; i < 120; i++) {
      const x = -30 + rand() * 60 + (rand() - 0.5) * 14
      const y = -18 + rand() * 36
      disc(c, x, y, 0.6 + rand() * 1.1, rand() > 0.5 ? '#9a4a22' : '#6f2c1c')
    }
    c.restore()
  },

  stew: (c) => {
    const rand = seeded(31)
    c.fillStyle = 'rgba(40,60,150,0.5)'
    c.beginPath()
    c.roundRect(-46, -6, 97, 20, 8)
    c.fill()
    castShadow(c, 41)
    c.lineWidth = 5
    c.strokeStyle = '#1b2f9a'
    c.beginPath()
    c.roundRect(-47, -8, 94, 16, 7)
    c.stroke()
    disc(c, 0, 0, 41, lit(c, 0, 0, 41, '#5c79e6', '#142a90'))
    disc(c, 0, 0, 35.5, '#101f6a')
    disc(c, 0, 0, 34.5, lit(c, 0, 0, 36, '#ff7d52', '#c93420'))
    for (let i = 0; i < 26; i++) {
      const a = rand() * TAU
      const d = Math.sqrt(rand()) * 28
      const x = Math.cos(a) * d
      const y = Math.sin(a) * d
      if (i % 3 === 0) {
        // Carrot coins
        disc(c, x + 0.7, y + 1, 4.6, '#7c1c18')
        disc(c, x, y, 4.4, '#ffb066')
        ring(c, x, y, 2, 0.8, '#f0713a')
      } else {
        c.save()
        c.translate(x, y)
        c.rotate(rand() * TAU)
        c.beginPath()
        c.roundRect(-4.6, -3.4, 10.4, 8, 2.4)
        c.fillStyle = '#6c1616'
        c.fill()
        c.beginPath()
        c.roundRect(-5.2, -4.2, 10.4, 8, 2.4)
        c.fillStyle = i % 3 === 1 ? '#8a4a3a' : '#fff0cf'
        c.fill()
        c.restore()
      }
    }
    for (let i = 0; i < 11; i++) {
      const a = rand() * TAU
      const d = Math.sqrt(rand()) * 25
      leaf(c, Math.cos(a) * d, Math.sin(a) * d, 7.5, rand() * TAU, '#1f6b4a', '#8fc7a0')
    }
  },

  rolls: (c) => {
    castShadow(c, 45)
    disc(c, 0, 0, 45, lit(c, 0, 0, 45, '#d8a472', '#8c4f33'))
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU
      c.beginPath()
      c.arc(Math.cos(a) * 41.5, Math.sin(a) * 41.5, 2.9, a + 0.6, a + 0.6 + Math.PI)
      c.lineWidth = 1.5
      c.strokeStyle = '#4f2a35'
      c.stroke()
    }
    // Checked cloth lining the basket.
    c.save()
    c.beginPath()
    c.arc(0, 0, 37.5, 0, TAU)
    c.clip()
    c.fillStyle = '#ffffff'
    c.fillRect(-40, -40, 80, 80)
    c.fillStyle = 'rgba(31,64,209,0.55)'
    for (let i = -40; i < 40; i += 9) {
      c.fillRect(i, -40, 4.5, 80)
      c.fillRect(-40, i, 80, 4.5)
    }
    c.restore()
    const buns = [
      [0, -19],
      [18, -6],
      [11.5, 15.5],
      [-11.5, 15.5],
      [-18, -6],
      [0, 0],
    ]
    for (const [x, y] of buns) {
      disc(c, x + 1.4, y + 2.2, 12, 'rgba(60,20,50,0.8)')
      disc(c, x, y, 11.6, lit(c, x, y, 11.6, '#ffeac2', '#c96f38'))
      c.beginPath()
      c.arc(x - 2, y + 5, 11, -2.3, -0.85)
      c.lineWidth = 1.3
      c.strokeStyle = '#9b4c2a'
      c.stroke()
    }
  },

  cookies: (c) => {
    const rand = seeded(8)
    castShadow(c, 45)
    disc(c, 0, 0, 45, lit(c, 0, 0, 45, '#ffffff', '#cfd8f7'))
    ring(c, 0, 0, 41, 2.4, '#2646d3')
    ring(c, 0, 0, 31, 0.9, '#8fa2df')
    const spots = [
      [-14, -15],
      [15, -14],
      [19, 11],
      [-1, 20],
      [-20, 8],
      [0, 1],
    ]
    for (const [x, y] of spots) {
      disc(c, x + 1.3, y + 2, 13.4, 'rgba(50,40,110,0.75)')
      c.beginPath()
      for (let i = 0; i <= 22; i++) {
        const a = (i / 22) * TAU
        const r = 12.8 + Math.sin(i * 2.7 + x) * 0.55
        c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      }
      c.fillStyle = lit(c, x, y, 13, '#ffdfae', '#cf8148')
      c.fill()
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + rand()
        const d = 3 + rand() * 6.4
        disc(c, x + Math.cos(a) * d, y + Math.sin(a) * d, 1.7 + rand() * 0.7, '#3a1a2c')
      }
    }
  },

  lemonade: (c) => {
    castShadow(c, 43)
    disc(c, 0, 0, 43, lit(c, 0, 0, 43, '#f2f6ff', '#93a7ea'))
    disc(c, 0, 0, 37.5, '#3f5fdc')
    disc(c, 0, 0, 36, lit(c, 0, 0, 36, '#fff3bd', '#ffc45a'))
    for (const [x, y, turn] of [
      [18, -17, 0.4],
      [-20, 17, 1.1],
      [21, 17, 0.9],
    ]) {
      c.save()
      c.translate(x, y)
      c.rotate(turn)
      c.beginPath()
      c.roundRect(-7, -7, 15.5, 15.5, 3)
      c.fillStyle = 'rgba(60,90,215,0.55)'
      c.fill()
      c.beginPath()
      c.roundRect(-8, -8, 15, 15, 3)
      c.fillStyle = '#eef3ff'
      c.fill()
      c.lineWidth = 1
      c.strokeStyle = '#5b78e2'
      c.stroke()
      c.restore()
    }
    for (const [x, y, r] of [
      [-9, -8, 18],
      [5, 17, 13],
    ]) {
      disc(c, x + 1, y + 1.6, r, 'rgba(60,40,110,0.6)')
      disc(c, x, y, r, '#ff9d2e')
      disc(c, x, y, r * 0.86, '#fffbe6')
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.2
        c.beginPath()
        c.moveTo(x + Math.cos(a) * r * 0.12, y + Math.sin(a) * r * 0.12)
        c.arc(x, y, r * 0.76, a - 0.32, a + 0.32)
        c.closePath()
        c.fillStyle = '#ffb648'
        c.fill()
      }
    }
    // Striped straw lying across the rim.
    c.save()
    c.rotate(-0.62)
    c.fillStyle = 'rgba(40,60,150,0.55)'
    c.fillRect(6, -2.2, 42, 6.6)
    c.fillStyle = '#ffffff'
    c.fillRect(5, -3.6, 42, 6.4)
    c.fillStyle = '#e8432c'
    for (let i = 0; i < 6; i++) c.fillRect(7 + i * 7, -3.6, 3.6, 6.4)
    c.restore()
  },

  salad: (c) => {
    const rand = seeded(77)
    bowl(c, 45, '#ffd3a1', '#b05c36', '#6a2c2c')
    c.save()
    c.beginPath()
    c.arc(0, 0, 41, 0, TAU)
    c.clip()
    const greens = ['#1f7a4d', '#4fae6c', '#8ed49a', '#2b9460', '#c4ecc0']
    for (let i = 0; i < 90; i++) {
      const a = rand() * TAU
      const d = 38 * Math.sqrt(1 - i / 95)
      const x = Math.cos(a) * d
      const y = Math.sin(a) * d
      const turn = a + (rand() - 0.5) * 1.6
      leaf(c, x + 0.8, y + 1.2, 19, turn, 'rgba(12,40,80,0.55)', 'rgba(0,0,0,0)')
      leaf(c, x, y, 18, turn, greens[i % greens.length], '#e9f8e4')
    }
    c.restore()
    for (const [x, y, r] of [
      [-17, -14, 9],
      [16, -18, 8],
      [22, 9, 8.5],
      [1, 5, 9.5],
      [-19, 16, 8.5],
      [6, 26, 7.5],
    ]) {
      disc(c, x + 1, y + 1.5, r, 'rgba(15,30,80,0.7)')
      disc(c, x, y, r, '#d92f1d')
      disc(c, x, y, r * 0.8, '#ff8a72')
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + x
        c.beginPath()
        c.ellipse(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.28, r * 0.2, a, 0, TAU)
        c.fillStyle = '#ffd9a0'
        c.fill()
      }
    }
  },

  // Rice in a copper handi: saffron and plain grains, fried onion, mint, egg.
  biryani: (c) => {
    const rand = seeded(52)
    castShadow(c, 45)
    disc(c, 0, 0, 45, lit(c, 0, 0, 45, '#ffb78c', '#b8452a'))
    ring(c, 0, 0, 42.5, 1, '#7a2618')
    disc(c, 0, 0, 38.5, '#5d1d1c')
    disc(c, 0, 0, 37, '#f2c98a')
    c.save()
    c.beginPath()
    c.arc(0, 0, 37.5, 0, TAU)
    c.clip()
    c.lineCap = 'round'
    for (let i = 0; i < 620; i++) {
      const a = rand() * TAU
      const d = Math.sqrt(rand()) * 37
      const x = Math.cos(a) * d
      const y = Math.sin(a) * d
      const turn = rand() * TAU
      const dx = Math.cos(turn) * 2.5
      const dy = Math.sin(turn) * 2.5
      c.lineWidth = 2.1
      c.strokeStyle = 'rgba(110,50,60,0.55)'
      c.beginPath()
      c.moveTo(x - dx + 0.5, y - dy + 0.8)
      c.lineTo(x + dx + 0.5, y + dy + 0.8)
      c.stroke()
      const saffron = Math.sin(x * 0.13 + 1) + Math.cos(y * 0.16) > 0.75
      c.lineWidth = 1.6
      c.strokeStyle = saffron ? (rand() > 0.4 ? '#ff9a35' : '#ffb95e') : '#fffaf0'
      c.beginPath()
      c.moveTo(x - dx, y - dy)
      c.lineTo(x + dx, y + dy)
      c.stroke()
    }
    c.restore()
    for (const [x, y, turn] of [
      [-15, -13, 0.5],
      [17, -9, -0.7],
      [-2, 19, 0.1],
    ]) {
      c.save()
      c.translate(x, y)
      c.rotate(turn)
      c.beginPath()
      c.ellipse(1, 1.6, 9.6, 7.6, 0, 0, TAU)
      c.fillStyle = 'rgba(60,30,70,0.75)'
      c.fill()
      c.beginPath()
      c.ellipse(0, 0, 9.2, 7.2, 0, 0, TAU)
      c.fillStyle = '#ffffff'
      c.fill()
      disc(c, 0.4, 0, 4.4, '#ff8a3a')
      c.restore()
    }
    for (let i = 0; i < 34; i++) {
      const a = rand() * TAU
      const d = 6 + rand() * 27
      c.beginPath()
      c.arc(Math.cos(a) * d, Math.sin(a) * d, 2.2 + rand() * 1.6, a, a + 2.2)
      c.lineWidth = 1.1
      c.strokeStyle = '#5a2018'
      c.stroke()
    }
    for (const [x, y, turn] of [
      [2, 1, 0.3],
      [5, -2.5, 1.7],
      [-3, -2.5, 2.7],
      [1, 5.5, 4.4],
      [-24, 9, 1],
      [25, 11, 2.2],
      [3, -27, 0.2],
    ]) {
      leaf(c, x, y, 10.5, turn, '#1f7a4d', '#a4dbb0')
    }
  },

  samosas: (c) => {
    castShadow(c, 45)
    disc(c, 0, 0, 45, lit(c, 0, 0, 45, '#6f8bee', '#1c39b8'))
    disc(c, 0, 0, 37.5, '#ffffff')
    ring(c, 0, 0, 34.5, 0.9, '#8fa2df')

    const samosa = (x: number, y: number, turn: number, size: number) => {
      const shape = () => {
        c.beginPath()
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * TAU - Math.PI / 2
          const next = ((i + 1) / 3) * TAU - Math.PI / 2
          const px = Math.cos(a) * size
          const py = Math.sin(a) * size
          const qx = Math.cos(next) * size
          const qy = Math.sin(next) * size
          const start = 0.13
          if (i === 0) c.moveTo(px + (qx - px) * start, py + (qy - py) * start)
          // Sides bulge a little: the filling pushes them out.
          c.quadraticCurveTo(
            ((px + qx) / 2) * 1.32,
            ((py + qy) / 2) * 1.32,
            qx + (px - qx) * start,
            qy + (py - qy) * start,
          )
          const after = ((i + 2) / 3) * TAU - Math.PI / 2
          c.quadraticCurveTo(
            qx * 1.02,
            qy * 1.02,
            qx + (Math.cos(after) * size - qx) * start,
            qy + (Math.sin(after) * size - qy) * start,
          )
        }
        c.closePath()
      }
      c.save()
      c.translate(x + 1.6, y + 2.6)
      c.rotate(turn)
      shape()
      c.fillStyle = 'rgba(45,25,80,0.8)'
      c.fill()
      c.restore()
      c.save()
      c.translate(x, y)
      c.rotate(turn)
      shape()
      const g = c.createLinearGradient(-size, -size, size, size)
      g.addColorStop(0, '#ffe2ab')
      g.addColorStop(0.5, '#f0ac5e')
      g.addColorStop(1, '#b85f2c')
      c.fillStyle = g
      c.fill()
      c.lineWidth = 0.9
      c.strokeStyle = '#8a3f22'
      c.stroke()
      // The folded seam and its crimps.
      c.beginPath()
      c.moveTo(0, -size * 0.72)
      c.quadraticCurveTo(size * 0.1, 0, -size * 0.42, size * 0.52)
      c.lineWidth = 1.5
      c.stroke()
      for (let i = 0; i < 7; i++) {
        const px = -size * 0.52 + (i / 6) * size * 1.04
        c.beginPath()
        c.moveTo(px, size * 0.5)
        c.lineTo(px + 1.4, size * 0.68)
        c.lineWidth = 1.3
        c.stroke()
      }
      c.restore()
    }
    samosa(-14, -13, -0.35, 17)
    samosa(16, -14, 0.5, 17)
    samosa(-16, 15, 2.75, 17)

    for (const [x, y, sauce, dark] of [
      [17, 13, '#2f9c5b', '#14603f'],
      [2, 28, '#d8351f', '#7c1a18'],
    ] as [number, number, string, string][]) {
      const r = y > 20 ? 8 : 10.5
      disc(c, x + 1.2, y + 1.8, r, 'rgba(40,40,110,0.7)')
      disc(c, x, y, r, lit(c, x, y, r, '#ffffff', '#8fa2df'))
      disc(c, x, y, r * 0.78, dark)
      disc(c, x - 0.4, y - 0.5, r * 0.7, sauce)
    }
  },

  // Paneer butter masala in a kadai, finished with a swirl of cream.
  paneer: (c) => {
    const rand = seeded(63)
    castShadow(c, 41)
    c.lineWidth = 4
    c.strokeStyle = '#3d57c9'
    for (const side of [-1, 1]) {
      c.beginPath()
      c.arc(side * 42, 0, 6.5, 0, TAU)
      c.stroke()
    }
    disc(c, 0, 0, 41, lit(c, 0, 0, 41, '#eef2ff', '#6f86dd'))
    disc(c, 0, 0, 36, '#6a1d18')
    disc(c, 0, 0, 35, lit(c, 0, 0, 36, '#ff9a5e', '#df4a24'))
    c.lineCap = 'round'
    c.beginPath()
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * TAU * 2.1 + 0.6
      const r = 6 + (i / 90) * 24
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    c.lineWidth = 3
    c.strokeStyle = '#fff6e8'
    c.stroke()
    const cubes = [
      [-17, -12],
      [2, -20],
      [20, -8],
      [-22, 9],
      [0, 0],
      [16, 14],
      [-6, 20],
    ]
    for (const [x, y] of cubes) {
      c.save()
      c.translate(x, y)
      c.rotate(rand() * 1.4)
      c.beginPath()
      c.roundRect(-5.8, -4.8, 14, 13, 2)
      c.fillStyle = '#7d2016'
      c.fill()
      c.beginPath()
      c.roundRect(-6.8, -6.6, 13.6, 13, 2)
      c.fillStyle = '#ffffff'
      c.fill()
      c.fillStyle = '#ffb27c'
      c.fillRect(-4.6, -3.4, 9, 1.3)
      c.fillRect(-4.6, 1.4, 9, 1.3)
      c.restore()
    }
    for (let i = 0; i < 13; i++) {
      const a = rand() * TAU
      const d = Math.sqrt(rand()) * 29
      leaf(c, Math.cos(a) * d, Math.sin(a) * d, 6.5, rand() * TAU, '#1c6b45', '#8fc7a0')
    }
  },

  naan: (c) => {
    const rand = seeded(19)
    castShadow(c, 45)
    disc(c, 0, 0, 45, lit(c, 0, 0, 45, '#ffffff', '#cbd5f7'))
    ring(c, 0, 0, 41.5, 2.6, '#e8432c')
    ring(c, 0, 0, 37, 0.8, '#8fa2df')
    const tear = () => {
      c.beginPath()
      c.moveTo(0, -31)
      c.bezierCurveTo(9, -27, 19, -6, 17.5, 10)
      c.bezierCurveTo(16, 25, -16, 25, -17.5, 10)
      c.bezierCurveTo(-19, -6, -9, -27, 0, -31)
      c.closePath()
    }
    for (const [x, y, turn] of [
      [-9, 4, -0.75],
      [10, 4, 0.75],
      [0, 6, 0],
    ]) {
      c.save()
      c.translate(x + 1.6, y + 2.6)
      c.rotate(turn)
      tear()
      c.fillStyle = 'rgba(50,30,90,0.75)'
      c.fill()
      c.restore()
      c.save()
      c.translate(x, y)
      c.rotate(turn)
      tear()
      const g = c.createRadialGradient(-5, -4, 2, 0, 2, 31)
      g.addColorStop(0, '#fff6e0')
      g.addColorStop(0.6, '#ffdda6')
      g.addColorStop(1, '#d88a4a')
      c.fillStyle = g
      c.fill()
      c.lineWidth = 0.9
      c.strokeStyle = '#a5592f'
      c.stroke()
      c.clip()
      // Tandoor blisters.
      for (let i = 0; i < 15; i++) {
        const px = (rand() - 0.5) * 27
        const py = -20 + rand() * 38
        const r = 1.2 + rand() * 2.8
        disc(c, px, py, r + 1.1, '#e5a05c')
        disc(c, px, py, r, rand() > 0.35 ? '#5b2420' : '#a5502c')
      }
      c.restore()
    }
    for (let i = 0; i < 16; i++) {
      leaf(c, (rand() - 0.5) * 24, -14 + rand() * 32, 5, rand() * TAU, '#1f7a4d', '#a4dbb0')
    }
  },

  jalebi: (c) => {
    castShadow(c, 45)
    disc(c, 0, 0, 45, lit(c, 0, 0, 45, '#6f8bee', '#1c39b8'))
    disc(c, 0, 0, 38.5, '#ffffff')
    ring(c, 0, 0, 35.8, 0.9, '#8fa2df')
    c.lineCap = 'round'
    c.lineJoin = 'round'
    const coil = (x: number, y: number, size: number, turn: number) => {
      const trace = () => {
        c.beginPath()
        for (let i = 0; i <= 130; i++) {
          const t = i / 130
          const a = t * TAU * 2.3 + turn
          const r = size * (0.1 + 0.9 * t) * (1 + Math.sin(a * 4.3) * 0.03)
          c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
        }
        // The last loop always crosses back over the coil.
        const end = TAU * 2.3 + turn
        c.quadraticCurveTo(
          Math.cos(end + 1) * size * 0.9,
          Math.sin(end + 1) * size * 0.9,
          Math.cos(end + 2.6) * size * 0.45,
          Math.sin(end + 2.6) * size * 0.45,
        )
      }
      c.save()
      c.translate(x + 1.2, y + 2)
      trace()
      c.lineWidth = size * 0.25
      c.strokeStyle = 'rgba(45,25,80,0.7)'
      c.stroke()
      c.restore()
      c.save()
      c.translate(x, y)
      trace()
      c.lineWidth = size * 0.25
      c.strokeStyle = '#a82c14'
      c.stroke()
      c.lineWidth = size * 0.19
      c.strokeStyle = '#ff6a1f'
      c.stroke()
      c.translate(-0.4, -0.6)
      trace()
      c.lineWidth = size * 0.06
      c.strokeStyle = '#ffd9a8'
      c.stroke()
      c.restore()
    }
    coil(-14, -13, 17, 0.4)
    coil(17, -9, 15, 2.2)
    coil(-10, 18, 14.5, 4)
    coil(14, 18, 13.5, 1.2)
  },

  'gulab-jamun': (c) => {
    const rand = seeded(37)
    castShadow(c, 45)
    disc(c, 0, 0, 45, lit(c, 0, 0, 45, '#ffffff', '#b9c6f3'))
    ring(c, 0, 0, 42, 1.6, '#2646d3')
    disc(c, 0, 0, 37.5, '#8d3a1d')
    disc(c, 0, 0, 36.5, lit(c, 0, 0, 37, '#ffd28a', '#f29a4a'))
    for (const [x, y] of [
      [0, -22],
      [19.5, -10],
      [19, 12.5],
      [0, 23],
      [-19, 12.5],
      [-19.5, -10],
      [0, 0],
    ]) {
      disc(c, x + 1.3, y + 2.1, 11, 'rgba(60,15,35,0.85)')
      disc(c, x, y, 10.6, lit(c, x, y, 10.6, '#d9663a', '#5c1a1c'))
      disc(c, x - 3.6, y - 4.2, 2.5, '#ffe9d2')
      for (let i = 0; i < 3; i++) {
        c.save()
        c.translate(x + 1.5 + (rand() - 0.5) * 7, y + 1 + (rand() - 0.5) * 7)
        c.rotate(rand() * TAU)
        c.fillStyle = '#bfe6b4'
        c.fillRect(-2.3, -0.7, 4.6, 1.5)
        c.restore()
      }
    }
  },

  // Mango lassi in a copper tumbler, with saffron and pistachio on the froth.
  lassi: (c) => {
    const rand = seeded(91)
    castShadow(c, 43)
    disc(c, 0, 0, 43, lit(c, 0, 0, 43, '#ffc39c', '#b04527'))
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * TAU
      disc(c, Math.cos(a) * 40, Math.sin(a) * 40, 1.5, i % 2 ? '#8e301c' : '#ffd9bd')
    }
    disc(c, 0, 0, 36.5, '#7a2618')
    disc(c, 0, 0, 35, lit(c, 0, 0, 35, '#fff0c0', '#ffb950'))
    c.lineCap = 'round'
    c.beginPath()
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * TAU * 2.4
      const r = 3 + (i / 80) * 26
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    c.lineWidth = 4
    c.strokeStyle = '#ffffff'
    c.stroke()
    for (let i = 0; i < 9; i++) {
      const a = rand() * TAU
      const d = rand() * 17
      const x = Math.cos(a) * d
      const y = Math.sin(a) * d
      const turn = rand() * TAU
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(x + 3, y - 2, x + Math.cos(turn) * 7, y + Math.sin(turn) * 7)
      c.lineWidth = 1.2
      c.strokeStyle = '#d02a12'
      c.stroke()
    }
    for (let i = 0; i < 20; i++) {
      const a = rand() * TAU
      const d = Math.sqrt(rand()) * 16
      c.save()
      c.translate(Math.cos(a) * d, Math.sin(a) * d)
      c.rotate(rand() * TAU)
      c.fillStyle = i % 3 ? '#2f8f52' : '#164f3c'
      c.fillRect(-1.9, -1.1, 3.8, 2.2)
      c.restore()
    }
  },
}

export function paintDish(kind: DishKind) {
  return PAINTERS[kind]
}
