'use client'

// The login / sign-up card from Screen 1 of the proposal.
// One component handles both pages; `mode` picks the wording and the action.

import Link from 'next/link'
import { useActionState } from 'react'
import { logIn, signUp, type AuthState } from '@/app/login/actions'
import Ornament from '@/components/Ornament'
import { ui } from '@/lib/ui'

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const isLogin = mode === 'login'
  // state = what the action returned last time; pending = true while it runs
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    isLogin ? logIn : signUp,
    {}
  )

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-16 text-cocoa">
      {/* The dressing-room stage: a wood pelmet with a valance, and curtains
          tied back on both sides. Just decoration. */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="wood absolute inset-x-0 top-0 z-10 h-4 border-b-2 border-gold/70" />
        <div className="valance absolute inset-x-0 top-4 z-10" />
        <div className="curtain absolute bottom-0 left-0 top-4 w-[16vw] max-w-56 [clip-path:polygon(0_0,100%_0,100%_8%,35%_55%,60%_100%,0_100%)]" />
        <div className="curtain absolute bottom-0 right-0 top-4 w-[16vw] max-w-56 [clip-path:polygon(0_0,100%_0,100%_100%,40%_100%,65%_55%,0_8%)]" />
      </div>

      <div className={`relative w-full max-w-sm p-8 ${ui.card}`}>
        <p className="text-center text-2xl" aria-hidden>🎀</p>
        <h1 className={`mt-1 text-center text-6xl leading-tight text-rosewood ${ui.logo}`}>Armoire</h1>
        <Ornament className="mt-1" />
        <p className={`mt-3 text-center ${ui.pageTitle} text-base text-mocha`}>
          {isLogin ? 'Log in' : 'Create an account'}
        </p>

        <form action={formAction} className="mt-6 space-y-4">
          <label className="block">
            <span className={ui.fieldLabel}>Email</span>
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              defaultValue={state.email}
              className={ui.input}
            />
          </label>

          <label className="block">
            <span className={ui.fieldLabel}>Password</span>
            <input
              name="password"
              type="password"
              required
              minLength={6}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              className={ui.input}
            />
          </label>

          {state.error && (
            <p role="alert" className={ui.errorText}>{state.error}</p>
          )}
          {state.message && (
            <p className="text-sm text-green-800">{state.message}</p>
          )}

          <button
            type="submit"
            disabled={pending}
            className={ui.buttonPrimaryFull}
          >
            {pending ? 'One moment…' : isLogin ? 'Log in' : 'Sign up'}
          </button>
        </form>

        <p className={`mt-6 text-center ${ui.muted}`}>
          {isLogin ? 'New here? ' : 'Already have an account? '}
          <Link
            href={isLogin ? '/signup' : '/login'}
            className={ui.link}
          >
            {isLogin ? 'Sign up' : 'Log in'}
          </Link>
        </p>
      </div>
    </main>
  )
}