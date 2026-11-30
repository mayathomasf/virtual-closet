import Link from 'next/link'
import { logOut } from '@/app/login/actions'
import Ornament from '@/components/Ornament'
import { ui } from '@/lib/ui'

const navLink =
  'font-display text-sm font-semibold uppercase tracking-[0.2em] text-champagne/85 transition-colors hover:text-champagne'

// The top of every logged-in page: a dark wood band with the gold script
// logo, the menu and Log out, trimmed with gold, and a row of pink curtain
// scallops hanging underneath.
export default function AppHeader({ email }: { email?: string }) {
  return (
    <header>
      <div className="wood border-b-2 border-gold/70 px-4 pb-3 pt-5">
        <div className="mx-auto max-w-5xl">
          <Link
            href="/"
            className={`block text-center text-6xl leading-tight text-champagne drop-shadow-[0_2px_6px_rgba(184,149,90,0.45)] sm:text-7xl ${ui.logo}`}
          >
            Armoire
          </Link>
          <Ornament className="mt-1" />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <nav className="flex gap-5">
              <Link href="/" className={navLink}>
                ♡ Calendar
              </Link>
              <Link href="/closet" className={navLink}>
                ♡ Closet
              </Link>
            </nav>

            <div className="flex items-center gap-3">
              {email && <span className="hidden text-sm italic text-champagne/60 sm:inline">{email}</span>}
              <form action={logOut}>
                <button
                  type="submit"
                  className="rounded-full border border-gold/60 px-4 py-1 font-display text-base font-semibold tracking-wide text-champagne transition-colors hover:bg-champagne/10"
                >
                  Log out
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
      <div aria-hidden className="valance" />
    </header>
  )
}
