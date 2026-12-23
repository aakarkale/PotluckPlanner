import { useTheme } from 'next-themes'
import { useEffect, useRef, useState } from 'react'
import { separate } from '@/print/halftone'
import { impression } from '@/print/impression'
import type { Paper } from '@/print/inks'
import { cn } from '@/lib/utils'

/** Brings a photo to an even exposure before printing. A moody, dark shot would
 *  otherwise come out solid blue on white paper and blank on blue paper. */
function expose(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const image = ctx.getImageData(0, 0, width, height)
  const { data } = image
  let total = 0
  for (let i = 0; i < data.length; i += 4) {
    total += 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]
  }
  const mean = total / (data.length / 4) / 255
  if (mean <= 0 || mean >= 1) return
  const gamma = Math.min(1.1, Math.max(0.4, Math.log(0.54) / Math.log(mean)))
  const curve = Uint8ClampedArray.from({ length: 256 }, (_, v) => 255 * (v / 255) ** gamma)
  for (let i = 0; i < data.length; i++) if (i % 4 !== 3) data[i] = curve[data[i]]
  ctx.putImageData(image, 0, 0)
}

interface PhotoPrintProps {
  /** Same-origin image. The press has to read its pixels. */
  src: string
  /** Dot spacing in CSS pixels: larger is coarser. */
  pitch?: number
  className?: string
}

/** A photo printed as two-ink halftone, filling its box. Purely decorative. */
export function PhotoPrint({ src, pitch = 4, className }: PhotoPrintProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [printed, setPrinted] = useState(false)
  const { resolvedTheme } = useTheme()
  const paper: Paper = resolvedTheme === 'dark' ? 'dark' : 'light'

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const photo = new Image()
    let last = ''

    const print = () => {
      const { clientWidth: width, clientHeight: height } = canvas
      const size = `${width}x${height}`
      if (!photo.naturalWidth || !width || !height || size === last) return
      last = size

      const plates = separate(
        (ctx, w, h) => {
          // Fill the box and crop the overflow, like object-fit: cover.
          const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight)
          const dw = photo.naturalWidth * scale
          const dh = photo.naturalHeight * scale
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(photo, (w - dw) / 2, (h - dh) / 2, dw, dh)
          expose(ctx, w, h)
        },
        width,
        height,
        paper === 'dark',
      )
      const picture = impression(plates, pitch, paper)
      canvas.width = picture.width
      canvas.height = picture.height
      canvas.getContext('2d')?.drawImage(picture, 0, 0)
      setPrinted(true)
    }

    photo.onload = print
    photo.src = src
    const observer = new ResizeObserver(print)
    observer.observe(canvas)
    return () => {
      photo.onload = null
      observer.disconnect()
    }
  }, [src, pitch, paper])

  return (
    <canvas
      ref={ref}
      aria-hidden
      data-printed={printed}
      className={cn(
        'bg-background pointer-events-none block transition-opacity duration-300 select-none',
        printed ? 'opacity-100' : 'opacity-0',
        className,
      )}
    />
  )
}
