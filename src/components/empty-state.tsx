import { DishPrint } from '@/components/dish-print'
import type { DishKind } from '@/print/dishes'

/** A printed plate, a heading, and one thing to do next. */
export function EmptyState({
  title,
  text,
  kind = 'empty-plate',
  children,
}: {
  title: string
  text: string
  kind?: DishKind
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-5 px-4 py-10 text-center">
      <DishPrint kind={kind} size={160} />
      <div>
        <p className="font-display text-2xl text-balance">{title}</p>
        <p className="text-muted-foreground mx-auto mt-2 max-w-sm text-pretty">{text}</p>
      </div>
      {children}
    </div>
  )
}
