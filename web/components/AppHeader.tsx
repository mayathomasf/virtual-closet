import Link from 'next/link'
import { logOut } from '@/app/login/actions'
import { ui } from '@/lib/ui'

const navLink =
  'font-display text-sm font-semibold uppercase tracking-[0.2em] text-mocha transition-colors hover:text-rosewood'

// The bar across the top of every logged-in page: the script logo, the
// menu, and Log out, with a dotted line underneath.
export default function AppHeader({ email }: { email?: string }) {
  return (
    <header className="mx-auto max-w-5xl border-b border-dotted border-rose pb-3">
      <Link
        href="/"
        className={`block text-center text-6xl leading-tight sm:text-7xl ${ui.logo}`}
      >
        Armoire
      </Link>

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
          {email && <span className="hidden text-sm italic text-latte sm:inline">{email}</span>}
          <form action={logOut}>
            <button type="submit" className={ui.buttonSecondary}>
              Log out
            </button>
          </form>
        </div>
      </div>
    </header>
  )
}
