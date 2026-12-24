import { useTheme } from 'next-themes'
import { useEffect, useRef, useState } from 'react'
import { evenExposure, separate } from '@/print/halftone'
import { impression } from '@/print/impression'
import type { Paper } from '@/print/inks'
import { cn } from '@/lib/utils'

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
          const image = ctx.getImageData(0, 0, w, h)
          evenExposure(image.data)
          ctx.putImageData(image, 0, 0)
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
