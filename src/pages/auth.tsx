import { useEffect, useState } from 'react'
import { DishPrint } from '@/components/dish-print'
import { Header } from '@/components/header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth, useSignIn, useSignUp } from '@/hooks/use-auth'
import { useTitle } from '@/hooks/use-title'
import { Link, navigate } from '@/lib/router'

export default function AuthPage({ mode }: { mode: 'signin' | 'signup' }) {
  const { user, isPending } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const signIn = useSignIn(() => navigate('/dashboard'))
  const signUp = useSignUp(() => navigate('/dashboard'))
  const pending = signIn.isPending || signUp.isPending

  useTitle(mode === 'signin' ? 'Sign in — Potluck' : 'Create an account — Potluck')

  // Already signed in — go straight to the dashboard.
  useEffect(() => {
    if (!isPending && user) navigate('/dashboard', { replace: true })
  }, [isPending, user])

  const dish = mode === 'signin' ? 'biryani' : 'pie'

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (pending) return
    if (mode === 'signin') signIn.mutate({ email, password })
    else signUp.mutate({ email, password, name })
  }

  return (
    <div className="min-h-dvh">
      <Header />
      <main className="mx-auto grid w-full max-w-5xl items-center gap-12 overflow-x-clip px-4 pt-6 pb-16 sm:px-6 md:grid-cols-2 md:pt-14">
        <div className="mx-auto w-full max-w-md">
          <div className="relative mb-8 flex min-h-36 items-center md:min-h-0">
            <div className="max-w-[15rem] md:max-w-none">
              <h1 className="font-display text-4xl leading-[1.05] text-balance sm:text-5xl">
                {mode === 'signin' ? 'Welcome back' : 'Host your first potluck'}
              </h1>
              <p className="text-muted-foreground mt-3 text-pretty">
                {mode === 'signin'
                  ? 'Sign in to manage your potlucks.'
                  : 'Accounts are for hosts only. Your guests will never need one.'}
              </p>
            </div>
            <DishPrint
              kind={dish}
              size={176}
              className="absolute top-1/2 -right-20 -translate-y-1/2 md:hidden"
            />
          </div>
          <form onSubmit={submit} className="grid gap-5">
            {mode === 'signup' && (
              <div className="grid gap-2">
                <Label htmlFor="auth-name">Your name</Label>
                <Input
                  id="auth-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex"
                  maxLength={80}
                  autoFocus
                  required
                />
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="auth-email">Email</Label>
              <Input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                autoFocus={mode === 'signin'}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="auth-password">Password</Label>
              <Input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                minLength={8}
                required
              />
            </div>
            <Button type="submit" size="lg" className="mt-1" disabled={pending}>
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </Button>
          </form>
          <p className="text-muted-foreground mt-5 text-center">
            {mode === 'signin' ? (
              <>
                New here?{' '}
                <Link to="/signup" className="text-primary font-semibold underline underline-offset-4 hover:no-underline">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already hosting?{' '}
                <Link to="/signin" className="text-primary font-semibold underline underline-offset-4 hover:no-underline">
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
        <DishPrint kind={dish} size={440} pitch={5} className="hidden justify-self-end md:block" />
      </main>
    </div>
  )
}
