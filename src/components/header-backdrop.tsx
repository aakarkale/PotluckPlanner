import { DishPrint } from '@/components/dish-print'
import { PhotoPrint } from '@/components/photo-print'
import { coverDishes, coverPhoto } from '@/print/covers'
import { coverPhotoUrl } from '@/print/photos'

/**
 * The picture on an event's cookbook cover, chosen from its name: a halftone
 * photo when we have one that suits the occasion, drawn dishes when we do not.
 * The name itself never sits on the picture, so it is always readable.
 */
export function HeaderBackdrop({ name }: { name: string }) {
  const photo = coverPhoto(name)
  const [left, middle, right] = coverDishes(name)

  return (
    <div
      aria-hidden
      data-testid="header-backdrop"
      data-photo={photo ?? undefined}
      className="bg-secondary relative h-32 overflow-hidden sm:h-44"
    >
      {photo ? (
        <PhotoPrint src={coverPhotoUrl(photo)} pitch={3} className="size-full" />
      ) : (
        <>
          <DishPrint kind={left} size={190} className="absolute top-1/2 left-[-34px] -translate-y-[42%] sm:left-[4%]" />
          <DishPrint kind={middle} size={190} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[62%]" />
          <DishPrint kind={right} size={190} className="absolute top-1/2 right-[-34px] -translate-y-[38%] sm:right-[4%]" />
        </>
      )}
    </div>
  )
}
