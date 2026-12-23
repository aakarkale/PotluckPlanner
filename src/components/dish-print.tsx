import { useTheme } from 'next-themes'
import { useEffect, useRef } from 'react'
import { type DishKind, paintDish } from '@/print/dishes'
import { centred, separate } from '@/print/halftone'
import { impression } from '@/print/impression'
import type { Paper } from '@/print/inks'
import { cn } from '@/lib/utils'

/** Printed dishes, kept for the life of the page: the event page re-renders on
 *  every poll and the same few pictures repeat down the list. */
const printed = new Map<string, HTMLCanvasElement>()

function print(kind: DishKind, size: number, pitch: number, paper: Paper): HTMLCanvasElement {
  const artwork = centred(paintDish(kind))
  return impression(separate(artwork, size, size, paper === 'dark'), pitch, paper)
}

interface DishPrintProps {
  kind: DishKind
  /** Size in CSS pixels. */
  size: number
  /** Dot spacing in CSS pixels: larger is coarser. */
  pitch?: number
  className?: string
}

/** A dish printed as two-ink halftone. Purely decorative. */
export function DishPrint({ kind, size, pitch = 3, className }: DishPrintProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { resolvedTheme } = useTheme()
  const paper: Paper = resolvedTheme === 'dark' ? 'dark' : 'light'

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const key = `${kind}/${size}/${pitch}/${paper}`
    const show = (picture: HTMLCanvasElement) => {
      canvas.width = picture.width
      canvas.height = picture.height
      canvas.getContext('2d')?.drawImage(picture, 0, 0)
    }
    const existing = printed.get(key)
    if (existing) return show(existing)

    // Printing takes a moment, so pictures wait until they are about to be seen.
    // One hidden at this screen size is never printed at all.
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        const picture = printed.get(key) ?? print(kind, size, pitch, paper)
        printed.set(key, picture)
        show(picture)
      },
      { rootMargin: '400px' },
    )
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [kind, size, pitch, paper])

  return (
    <canvas
      ref={ref}
      aria-hidden
      data-dish={kind}
      style={{ width: size, height: size }}
      className={cn('pointer-events-none block shrink-0 select-none', className)}
    />
  )
}
