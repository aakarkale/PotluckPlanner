import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { BrandMark } from '@/components/brand-mark'
import { Button } from '@/components/ui/button'
import { Link } from '@/lib/router'

/** Sticky app header: brand on the left, page-specific actions on the right.
 *  The theme toggle is always present (storage key `potluck-theme`). */
export function Header({ brandTo = '/', children }: { brandTo?: string; children?: React.ReactNode }) {
  const { resolvedTheme, setTheme } = useTheme()

  return (
    <header className="bg-background sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <Link to={brandTo} className="flex min-w-0 items-center gap-2 rounded-md">
          <BrandMark className="size-8 shrink-0" />
          <span className="font-display truncate text-2xl">Potluck</span>
        </Link>

        <div className="ml-auto flex items-center gap-1">
          {children}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Toggle theme"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          >
            <Sun className="size-5 dark:hidden" />
            <Moon className="hidden size-5 dark:block" />
          </Button>
        </div>
      </div>
    </header>
  )
}
