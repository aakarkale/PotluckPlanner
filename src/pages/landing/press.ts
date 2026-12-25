// The moving halftone. Every dot is one instance in a single WebGL draw call,
// carrying three positions: loose in a big ink blob, printed as one dish, and
// printed as a table of dishes. The scroll position only changes two uniforms,
// so tens of thousands of dots cost a phone almost nothing per frame.
//
// The special and its side, the dishes in the first two blobs, are dots of their
// own. Every dish is screened on the same grid there, so one turns into the next
// by resizing dots where they stand.
//
// Two passes. The first writes ink coverage, one channel per plate, blended
// with MAX so same-ink dots merge instead of darkening each other. The second
// lays both plates on the paper, where overlapping inks really do multiply.

import type { DishKind } from '@/print/dishes'
import { paintDish } from '@/print/dishes'
import { BLUE_ANGLE, centred, screen, separate, TOMATO_ANGLE } from '@/print/halftone'
import { INKS, type Paper } from '@/print/inks'

export interface Placed {
  kind: DishKind
  x: number
  y: number
  size: number
}

export interface Blob {
  x: number
  y: number
  r: number
  plate: 0 | 1
}

export interface Composition {
  width: number
  height: number
  /** The first two hold the special and its side. */
  blobs: Blob[]
  dishes: [special: DishKind, side: DishKind]
  hero: Placed
  table: Placed[]
}

export interface Serving {
  /** The first dish arriving on its blob. */
  open: number
  /** The dish before to the dish now. */
  turn: number
}

export interface Progress {
  /** Blobs growing in on load. */
  intro: number
  /** The special, then its side. */
  servings: [Serving, Serving]
  /** Loose ink to one dish. */
  gather: number
  /** One dish to the full table. */
  spread: number
}

/** Puts a dot on the page. Shared by both sets of dots. */
const PLACE = `
in vec2 corner;
uniform vec2 view;
uniform float density;
out vec2 offset;
out float radius;
flat out float plate;

float ease(float t) { return t * t * (3.0 - 2.0 * t); }
/** Blobs give way to the dots packed inside them. */
float left(float gather) { return 1.0 - smoothstep(0.02, 0.34, gather); }
void place(vec2 at, float r, float ink) {
  radius = r * density;
  plate = ink;
  offset = corner * (radius + 1.0);
  vec2 clip = (at * density + offset) / view * 2.0 - 1.0;
  gl_Position = r < 0.05 ? vec4(2.0, 2.0, 0.0, 1.0) : vec4(clip.x, -clip.y, 0.0, 1.0);
}`

const DOT_VERTEX = `#version 300 es
${PLACE}
in vec3 loose;
in vec3 one;
in vec3 many;
in vec3 traits; // delay, plate, isBlob
uniform vec3 progress; // intro, gather, spread

float staggered(float t, float delay, float overlap) {
  return ease(clamp((t - delay * overlap) / (1.0 - overlap), 0.0, 1.0));
}

void main() {
  float delay = traits.x;
  float seed = fract(delay * 57.31);
  float g = staggered(progress.y, delay, 0.5);
  float s = staggered(progress.z, delay, 0.45);

  vec2 path = one.xy - loose.xy;
  vec2 at = mix(loose.xy, one.xy, g);
  // Swing out sideways on the way in, so the dots arrive in a curl.
  at += vec2(-path.y, path.x) * sin(3.14159 * g) * (seed - 0.35) * 0.5;

  vec2 burst = many.xy - one.xy;
  at += burst * s;
  at += vec2(-burst.y, burst.x) * sin(3.14159 * s) * (seed - 0.5) * 0.45;

  float r = mix(mix(loose.z, one.z, g), many.z, s);
  if (traits.z > 0.5) {
    float grown = clamp((progress.x - delay * 0.55) / 0.45, 0.0, 1.0);
    float over = 1.0 + 2.2 * pow(grown - 1.0, 3.0) + 1.2 * pow(grown - 1.0, 2.0);
    r = loose.z * over * left(progress.y);
    at = loose.xy;
  } else {
    r *= smoothstep(0.0, 0.03, progress.y);
  }

  place(at, r, traits.y);
}`

const DISH_VERTEX = `#version 300 es
${PLACE}
in vec2 spot;
in vec4 traits; // radius before, radius now, distance from the middle, plate
uniform vec2 middle;
uniform vec3 progress; // open, turn, gather
uniform float clearing;

void main() {
  float size = left(progress.z);
  // Changes run outwards from the middle of the plate.
  float turned = ease(clamp(progress.y * 1.7 - traits.z * 0.7, 0.0, 1.0));
  float served = smoothstep(traits.z * 0.7, traits.z * 0.7 + 0.3, progress.x);
  float wanted = clearing > 0.5 == traits.w > 1.5 ? 1.0 : 0.0;
  float r = mix(traits.x, traits.y, turned) * served * size * wanted;
  place(middle + spot * size, r, traits.w);
}`

const DOT_FRAGMENT = `#version 300 es
precision highp float;
in vec2 offset;
in float radius;
flat in float plate;
out vec4 ink;
void main() {
  float cover = clamp(radius + 0.5 - length(offset), 0.0, 1.0);
  ink = plate < 0.5 ? vec4(cover, 0.0, 0.0, 1.0)
    : plate < 1.5 ? vec4(0.0, cover, 0.0, 1.0)
    // Clears the ink under a dish, back to bare paper.
    : vec4(1.0 - cover, 1.0 - cover, 0.0, 1.0);
}`

const PAPER_VERTEX = `#version 300 es
in vec2 corner;
out vec2 uv;
void main() {
  uv = corner * 0.5 + 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`

const PAPER_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D plates;
uniform vec3 paper;
uniform vec3 blue;
uniform vec3 tomato;
uniform float opaque;
out vec4 color;
void main() {
  const vec3 PLUM = vec3(0.24, 0.08, 0.36);
  vec2 ink = texture(plates, uv).rg;
  vec3 through = paper * mix(vec3(1.0), blue, ink.r) * mix(vec3(1.0), tomato, ink.g);
  // Multiplying these two inks gives near-black. Lift the overlap to plum.
  through += ink.r * ink.g * (PLUM - blue * tomato);
  vec3 over = mix(mix(paper, blue, ink.r), tomato, ink.g);
  color = vec4(mix(through, over, opaque), 1.0);
}`

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) throw new Error('no shader')
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? 'link failed')
  }
  return program
}

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]

/** x, y, radius triples for a dish, moved to where it sits on the page. */
function printAt(placed: Placed, pitch: number, dark: boolean): [number[], number[]] {
  const size = Math.round(placed.size)
  const plates = separate(centred(paintDish(placed.kind)), size, size, dark)
  return [
    [plates.blue, BLUE_ANGLE] as const,
    [plates.tomato, TOMATO_ANGLE] as const,
  ].map(([plate, angle]) => {
    const dots = screen(plate, size, size, pitch, angle)
    for (let i = 0; i < dots.length; i += 3) {
      dots[i] += placed.x - size / 2
      dots[i + 1] += placed.y - size / 2
    }
    return dots
  }) as [number[], number[]]
}

/** Dot indices ordered by direction from a point, so each stage maps onto the
 *  next sector by sector and the dots stream instead of teleporting. */
function byAngle(dots: number[], cx: number, cy: number): number[] {
  const angles: number[] = []
  for (let i = 0; i < dots.length; i += 3) angles.push(Math.atan2(dots[i + 1] - cy, dots[i] - cx))
  return angles.map((_, i) => i).sort((a, b) => angles[a] - angles[b])
}

const FLOATS = 12

function compose(composition: Composition, dark: boolean): Float32Array {
  const { blobs, hero, table } = composition
  const heroPitch = Math.max(4.2, hero.size / 74)
  const tablePitch = Math.max(2.9, table[0].size / 50)
  const one = printAt(hero, heroPitch, dark)
  const many: [number[], number[]] = [[], []]
  for (const placed of table) {
    const [blue, tomato] = printAt(placed, tablePitch, dark)
    for (const n of blue) many[0].push(n)
    for (const n of tomato) many[1].push(n)
  }

  const out: number[] = []
  let noise = 1
  const random = () => {
    noise = (noise * 16807) % 2147483647
    return noise / 2147483647
  }

  for (const plate of [0, 1] as const) {
    const sources = blobs
      .filter((blob) => blob.plate === plate)
      .sort(
        (a, b) => Math.atan2(a.y - hero.y, a.x - hero.x) - Math.atan2(b.y - hero.y, b.x - hero.x),
      )
    const area = sources.reduce((sum, blob) => sum + blob.r * blob.r, 0)
    const oneOrder = byAngle(one[plate], hero.x, hero.y)
    const manyOrder = byAngle(many[plate], hero.x, hero.y)
    const total = Math.max(oneOrder.length, manyOrder.length)

    let blobIndex = 0
    let used = 0
    let share = Math.max(1, Math.round((total * sources[0].r ** 2) / area))
    for (let i = 0; i < total; i++) {
      if (used >= share && blobIndex < sources.length - 1) {
        blobIndex++
        used = 0
        share = Math.max(1, Math.round((total * sources[blobIndex].r ** 2) / area))
      }
      // Sunflower packing fills the blob evenly.
      const blob = sources[blobIndex]
      const reach = blob.r * 0.96 * Math.sqrt((used + 0.5) / share)
      const turn = used * 2.399963
      used++

      const a = oneOrder[Math.floor((i / total) * oneOrder.length)] * 3
      const b = manyOrder[Math.floor((i / total) * manyOrder.length)] * 3
      // When several dots share a target, only the first one keeps its size.
      const extraA =
        i > 0 &&
        Math.floor(((i - 1) / total) * oneOrder.length) ===
          Math.floor((i / total) * oneOrder.length)
      const extraB =
        i > 0 &&
        Math.floor(((i - 1) / total) * manyOrder.length) ===
          Math.floor((i / total) * manyOrder.length)

      out.push(
        blob.x + Math.cos(turn) * reach,
        blob.y + Math.sin(turn) * reach,
        Math.min(heroPitch * 0.8, (blob.r / Math.sqrt(share)) * 1.1),
        one[plate][a],
        one[plate][a + 1],
        extraA ? 0 : one[plate][a + 2],
        many[plate][b],
        many[plate][b + 1],
        extraB ? 0 : many[plate][b + 2],
        random(),
        plate,
        0,
      )
    }
  }

  blobs.forEach((blob, i) => {
    out.push(blob.x, blob.y, blob.r, blob.x, blob.y, 0, blob.x, blob.y, 0, i / blobs.length, blob.plate, 1)
  })
  return new Float32Array(out)
}

/** Width of a dish's artwork for a blob of radius 1. */
const ARTWORK = 1.76
const DISH_FLOATS = 6

/** Dots for a dish on a blob, centred on 0,0: the ink it clears away, then its
 *  own two plates. `before` is the last one served at the same size, which this
 *  one grows out of. */
function plateUp(kind: DishKind, radius: number, dark: boolean, before?: Float32Array): Float32Array {
  const size = Math.round(radius * ARTWORK)
  const pitch = Math.max(2.7, size / 92)
  const paint = centred(paintDish(kind))
  const cleared = new Float32Array(size * size)
  const plates = separate(
    (ctx) => {
      paint(ctx, size, size)
      const { data } = ctx.getImageData(0, 0, size, size)
      // Only under solid artwork: a cast shadow falls on the ink of the blob.
      for (let i = 0; i < cleared.length; i++) cleared[i] = data[i * 4 + 3] > 215 ? 1 : 0
    },
    size,
    size,
    dark,
  )

  const out: number[] = []
  for (const [plate, ink, angle] of [
    [2, cleared, BLUE_ANGLE],
    [0, plates.blue, BLUE_ANGLE],
    [1, plates.tomato, TOMATO_ANGLE],
  ] as const) {
    const dots = screen(ink, size, size, pitch, angle, true)
    for (let i = 0; i < dots.length; i += 3) {
      const x = dots[i] - size / 2
      const y = dots[i + 1] - size / 2
      const away = Math.hypot(x, y) / radius
      if (away > 1) continue
      // A little over, so no specks of the blob show between full-size dots.
      const spare = plate === 2 && dots[i + 2] > pitch / 2 ? 1 : 0
      out.push(x, y, before?.[out.length + 3] ?? 0, dots[i + 2] + spare, away, plate)
    }
  }
  return new Float32Array(out)
}

export interface Press {
  /** Rebuild every dot for a new size, layout, or paper colour. */
  load: (composition: Composition, paper: Paper) => void
  /** Put the next dish on a blob. `turn` runs from the one before to this one. */
  serve: (blob: 0 | 1, kind: DishKind) => void
  draw: (progress: Progress) => void
  destroy: () => void
}

/** Null when the browser cannot do this; callers fall back to static prints. */
export function createPress(canvas: HTMLCanvasElement): Press | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false })
  if (!gl) return null

  let dotProgram: WebGLProgram
  let dishProgram: WebGLProgram
  let paperProgram: WebGLProgram
  try {
    dotProgram = compile(gl, DOT_VERTEX, DOT_FRAGMENT)
    dishProgram = compile(gl, DISH_VERTEX, DOT_FRAGMENT)
    paperProgram = compile(gl, PAPER_VERTEX, PAPER_FRAGMENT)
  } catch {
    return null
  }

  const corners = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)

  const dots = gl.createBuffer()
  const dotLayout = gl.createVertexArray()
  gl.bindVertexArray(dotLayout)
  const corner = gl.getAttribLocation(dotProgram, 'corner')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
  gl.bindBuffer(gl.ARRAY_BUFFER, dots)
  ;['loose', 'one', 'many', 'traits'].forEach((name, i) => {
    const location = gl.getAttribLocation(dotProgram, name)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, FLOATS * 4, i * 12)
    gl.vertexAttribDivisor(location, 1)
  })

  const plated = [0, 1].map(() => {
    const buffer = gl.createBuffer()
    const layout = gl.createVertexArray()
    gl.bindVertexArray(layout)
    gl.bindBuffer(gl.ARRAY_BUFFER, corners)
    const dishCorner = gl.getAttribLocation(dishProgram, 'corner')
    gl.enableVertexAttribArray(dishCorner)
    gl.vertexAttribPointer(dishCorner, 2, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    for (const [name, length, start] of [
      ['spot', 2, 0],
      ['traits', 4, 2],
    ] as const) {
      const location = gl.getAttribLocation(dishProgram, name)
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, length, gl.FLOAT, false, DISH_FLOATS * 4, start * 4)
      gl.vertexAttribDivisor(location, 1)
    }
    return { buffer, layout, x: 0, y: 0, r: 0, served: new Float32Array() as Float32Array }
  })

  const paperLayout = gl.createVertexArray()
  gl.bindVertexArray(paperLayout)
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  const paperCorner = gl.getAttribLocation(paperProgram, 'corner')
  gl.enableVertexAttribArray(paperCorner)
  gl.vertexAttribPointer(paperCorner, 2, gl.FLOAT, false, 0, 0)

  const plates = gl.createTexture()
  const target = gl.createFramebuffer()
  const at = (program: WebGLProgram, name: string) => gl.getUniformLocation(program, name)
  const uniforms = {
    view: at(dotProgram, 'view'),
    progress: at(dotProgram, 'progress'),
    density: at(dotProgram, 'density'),
    dishView: at(dishProgram, 'view'),
    dishProgress: at(dishProgram, 'progress'),
    dishDensity: at(dishProgram, 'density'),
    middle: at(dishProgram, 'middle'),
    clearing: at(dishProgram, 'clearing'),
    paper: at(paperProgram, 'paper'),
    blue: at(paperProgram, 'blue'),
    tomato: at(paperProgram, 'tomato'),
    opaque: at(paperProgram, 'opaque'),
  }

  let count = 0
  let density = 1
  let inks: Paper = 'light'

  const serve = (blob: number, kind: DishKind, before?: Float32Array) => {
    const dish = plated[blob]
    dish.served = plateUp(kind, dish.r, inks === 'dark', before)
    gl.bindBuffer(gl.ARRAY_BUFFER, dish.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, dish.served, gl.DYNAMIC_DRAW)
  }

  return {
    load(composition, paper) {
      inks = paper
      density = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(composition.width * density)
      canvas.height = Math.round(composition.height * density)

      gl.bindTexture(gl.TEXTURE_2D, plates)
      gl.texImage2D(
        gl.TEXTURE_2D, 0, gl.RGBA8, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null,
      )
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, plates, 0)

      const instances = compose(composition, paper === 'dark')
      count = instances.length / FLOATS
      gl.bindBuffer(gl.ARRAY_BUFFER, dots)
      gl.bufferData(gl.ARRAY_BUFFER, instances, gl.STATIC_DRAW)

      composition.dishes.forEach((kind, i) => {
        const { x, y, r } = composition.blobs[i]
        Object.assign(plated[i], { x, y, r })
        serve(i, kind)
      })
    },

    serve: (blob, kind) => serve(blob, kind, plated[blob].served),

    draw(progress) {
      gl.viewport(0, 0, canvas.width, canvas.height)

      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendEquation(gl.MAX)
      gl.useProgram(dotProgram)
      gl.uniform2f(uniforms.view, canvas.width, canvas.height)
      gl.uniform3f(uniforms.progress, progress.intro, progress.gather, progress.spread)
      gl.uniform1f(uniforms.density, density)
      gl.bindVertexArray(dotLayout)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)

      gl.useProgram(dishProgram)
      gl.uniform2f(uniforms.dishView, canvas.width, canvas.height)
      gl.uniform1f(uniforms.dishDensity, density)
      plated.forEach((dish, i) => {
        const { open, turn } = progress.servings[i]
        gl.uniform3f(uniforms.dishProgress, open, turn, progress.gather)
        gl.uniform2f(uniforms.middle, dish.x, dish.y)
        gl.bindVertexArray(dish.layout)
        for (const clearing of [1, 0]) {
          gl.blendEquation(clearing ? gl.MIN : gl.MAX)
          gl.uniform1f(uniforms.clearing, clearing)
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, dish.served.length / DISH_FLOATS)
        }
      })

      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.disable(gl.BLEND)
      gl.useProgram(paperProgram)
      gl.bindTexture(gl.TEXTURE_2D, plates)
      gl.uniform3f(uniforms.paper, ...rgb(INKS[inks].paper))
      gl.uniform3f(uniforms.blue, ...rgb(INKS[inks].blue))
      gl.uniform3f(uniforms.tomato, ...rgb(INKS[inks].tomato))
      gl.uniform1f(uniforms.opaque, inks === 'dark' ? 1 : 0)
      gl.bindVertexArray(paperLayout)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    },

    destroy() {
      gl.deleteBuffer(corners)
      gl.deleteBuffer(dots)
      gl.deleteVertexArray(dotLayout)
      for (const { buffer, layout } of plated) {
        gl.deleteBuffer(buffer)
        gl.deleteVertexArray(layout)
      }
      gl.deleteVertexArray(paperLayout)
      gl.deleteTexture(plates)
      gl.deleteFramebuffer(target)
      gl.deleteProgram(dotProgram)
      gl.deleteProgram(dishProgram)
      gl.deleteProgram(paperProgram)
    },
  }
}
