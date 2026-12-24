import type * as React from 'react'
import { cn } from '@/lib/utils'

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground border-input flex h-11 w-full min-w-0 rounded-lg border-[1.5px] bg-background px-3.5 py-1 text-base transition-colors outline-none disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
        'focus-visible:border-ring focus-visible:ring-ring/25 focus-visible:ring-[3px]',
        // Left to itself, an iPhone gives these a fixed width and its own padding,
        // and they spill over whatever is next to them.
        (type === 'date' || type === 'time') && 'appearance-none',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
