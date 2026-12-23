import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { lazy, type ReactNode, Suspense, useEffect } from 'react'
import { EmptyState } from '@/components/empty-state'
import { Header } from '@/components/header'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import AuthPage from '@/pages/auth'
import DashboardPage from '@/pages/dashboard'
import EventPage from '@/pages/event'
import { Link, useRoute } from '@/lib/router'

// The marketing page is its own download, so a guest opening a share link never
// pays for it (or for the animation libraries it pulls in).
//
// A tab left open across a deploy asks for a file that no longer exists. One
// reload picks up the new version; if that fails too, say so rather than
// leaving the page blank.
const RELOADED = 'potluck-reloaded'
const LandingPage = lazy(() =>
  import('@/pages/landing/landing').then(
    (page) => {
      sessionStorage.removeItem(RELOADED)
      return page
    },
    () => {
      if (sessionStorage.getItem(RELOADED)) return { default: LandingUnavailable }
      sessionStorage.setItem(RELOADED, '1')
      window.location.reload()
      return new Promise<never>(() => {})
    },
  ),
)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1 },
  },
})

function Router() {
  const route = useRoute()

  // New page, top of page.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route.page])

  switch (route.page) {
    case 'landing':
      return (
        <Suspense fallback={<div className="min-h-dvh" />}>
          <LandingPage />
        </Suspense>
      )
    case 'signin':
      return <AuthPage key="signin" mode="signin" />
    case 'signup':
      return <AuthPage key="signup" mode="signup" />
    case 'dashboard':
      return <DashboardPage />
    case 'event':
      return <EventPage key={route.slug} slug={route.slug} />
    case 'not-found':
      return <NotFoundPage />
  }
}

function Message(props: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <Header />
      <main className="mx-auto max-w-2xl px-4 pt-6 pb-12">
        <EmptyState {...props} />
      </main>
    </div>
  )
}

function NotFoundPage() {
  return (
    <Message
      title="Nothing at this address"
      text="Check the link you were sent. Potluck links look like /p/abc123."
    >
      <Button asChild variant="outline">
        <Link to="/">Go to the home page</Link>
      </Button>
    </Message>
  )
}

function LandingUnavailable() {
  return (
    <Message
      title="This page didn't load"
      text="Check your connection and try again. Your potlucks are safe."
    >
      <Button variant="outline" onClick={() => window.location.reload()}>
        Try again
      </Button>
    </Message>
  )
}

export default function App() {
  return (
    <ThemeProvider
      attribute="class"
      storageKey="potluck-theme"
      defaultTheme="system"
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>
        <Router />
        <Toaster position="top-center" />
      </QueryClientProvider>
    </ThemeProvider>
  )
}
