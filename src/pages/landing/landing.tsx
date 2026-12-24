import { BrandMark } from '@/components/brand-mark'
import { DishPrint } from '@/components/dish-print'
import { Header } from '@/components/header'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useTitle } from '@/hooks/use-title'
import { Link } from '@/lib/router'
import { Demo } from './demo'
import { Occasions } from './occasions'
import { TableScene } from './table-scene'

const INGREDIENTS = [
  ['1', 'host with an account'],
  ['1', 'link, dropped in the group chat'],
  ['1', 'rough guess at the headcount'],
  ['0', 'accounts, apps or passwords for guests'],
]

const METHOD = [
  {
    title: 'Create',
    text: 'Name your potluck, set the date and guess how many are coming. It takes under a minute.',
  },
  {
    title: 'Share',
    text: 'Send the link. Guests open it on their phone and add a dish or claim one you listed.',
  },
  {
    title: 'Watch it fill',
    text: 'Dishes land, names go on, and coverage climbs to 100% while you do something else.',
  },
]

/** The back-of-the-book index. Alphabetical, like a real one. */
const INDEX = [
  {
    term: 'Claiming a dish',
    text: 'Unclaimed dishes print in tomato. Tap Claim, add your name, and it’s settled on everyone’s phone.',
  },
  {
    term: 'Coverage, live',
    text: 'How much of the menu each guest can have, with mains counting most, worked out as dishes land, so you know what’s short before the party.',
  },
  {
    term: 'Guests, sign-up for',
    text: 'None. Only hosts have accounts. A guest opens the link and starts adding.',
  },
  {
    term: 'Host, powers of the',
    text: 'Edit or remove any dish, change the date, place or headcount, all from your phone.',
  },
  {
    term: 'Link, leaked',
    text: 'Rotate it. The old link stops working straight away and you share the new one.',
  },
  {
    term: 'Phones',
    text: 'Any phone, nothing to install, in white paper or blue.',
  },
  {
    term: 'Potato salad, six bowls of',
    text: 'See Claiming a dish.',
  },
]

export default function LandingPage() {
  const { user } = useAuth()
  useTitle('Potluck — plan the table together')

  return (
    <div className="min-h-dvh">
      <Header>
        {user ? (
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard">Dashboard</Link>
          </Button>
        ) : (
          <>
            <Button asChild variant="ghost" size="sm">
              <Link to="/signin">Sign in</Link>
            </Button>
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link to="/signup">Get started</Link>
            </Button>
          </>
        )}
      </Header>

      <main>
        <TableScene />

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <h2 className="font-display text-5xl leading-none sm:text-7xl">The recipe</h2>
          <div className="mt-10 grid gap-12 md:grid-cols-[2fr_3fr] md:gap-16">
            <div>
              <h3 className="border-primary border-b-2 pb-2 text-lg font-bold">Ingredients</h3>
              <ul>
                {INGREDIENTS.map(([amount, item]) => (
                  <li key={item} className="flex items-baseline gap-4 border-b py-3 text-lg">
                    <span className="font-display w-5 shrink-0 text-2xl">{amount}</span>
                    <span className="leading-snug">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="border-primary border-b-2 pb-2 text-lg font-bold">Method</h3>
              <ol>
                {METHOD.map((step, i) => (
                  <li key={step.title} className="flex gap-5 border-b py-5 last:border-b-0">
                    <span aria-hidden className="font-display w-10 shrink-0 text-5xl leading-[0.9]">
                      {i + 1}
                    </span>
                    <div>
                      <h4 className="font-display text-2xl leading-tight">{step.title}</h4>
                      <p className="mt-1.5 max-w-[52ch] text-lg leading-snug text-pretty">
                        {step.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <Demo />

        <Occasions />

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <h2 className="font-display text-5xl leading-none sm:text-7xl">Index</h2>
          <dl className="mt-10 gap-16 md:columns-2">
            {INDEX.map((entry) => (
              <div key={entry.term} className="break-inside-avoid pb-7">
                <dt className="font-display text-2xl leading-tight">{entry.term}</dt>
                <dd className="mt-1.5 max-w-[48ch] text-lg leading-snug text-pretty">{entry.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="relative overflow-hidden">
          <DishPrint
            kind="paneer"
            size={460}
            pitch={5}
            className="absolute top-1/2 -left-60 hidden -translate-y-1/2 md:block xl:-left-40"
          />
          <DishPrint
            kind="gulab-jamun"
            size={460}
            pitch={5}
            className="absolute top-1/2 -right-60 hidden -translate-y-1/2 md:block xl:-right-40"
          />
          <div className="mx-auto max-w-2xl px-4 pt-10 text-center md:py-36">
            <h2 className="font-display text-4xl leading-[1.04] text-balance sm:text-6xl">
              “The group chat will figure it out” never works
            </h2>
            <p className="mx-auto mt-5 max-w-[40ch] text-lg text-pretty">
              Give it a link instead. It’s free, and your guests will never make an account.
            </p>
            <Button asChild size="lg" className="mt-7">
              <Link to={user ? '/dashboard' : '/signup'}>Start your potluck</Link>
            </Button>
          </div>
          <div className="mt-10 h-44 overflow-hidden md:hidden">
            <DishPrint kind="paneer" size={350} pitch={4.5} className="mx-auto" />
          </div>
        </section>
      </main>

      <footer className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-8 sm:px-6">
          <span className="flex items-center gap-2.5">
            <BrandMark className="bg-background size-9 rounded-full p-1" />
            <span className="font-display text-2xl">Potluck</span>
          </span>
          <span>Set in two inks. Built for one good meal.</span>
        </div>
      </footer>
    </div>
  )
}
