'use client'

// The login / sign-up card from Screen 1 of the proposal.
// One component handles both pages; `mode` picks the wording and the action.

import Link from 'next/link'
import { useActionState } from 'react'
import { logIn, signUp, type AuthState } from '@/app/login/actions'
import { ui } from '@/lib/ui'

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const isLogin = mode === 'login'
  // state = what the action returned last time; pending = true while it runs
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    isLogin ? logIn : signUp,
    {}
  )

  return (
    <main className="flex min-h-screen items-center justify-center px-4 text-cocoa">
      <div className={`w-full max-w-sm p-8 ${ui.card}`}>
        <p className="text-center text-2xl" aria-hidden>🎀</p>
        <h1 className={`mt-1 text-center text-6xl leading-tight ${ui.logo}`}>Armoire</h1>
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