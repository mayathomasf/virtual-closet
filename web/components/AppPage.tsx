import type { ReactNode } from 'react'
import AppHeader from '@/components/AppHeader'
import { ui } from '@/lib/ui'

// The frame around every logged-in page: background, spacing and the header.
export default function AppPage({ email, children }: { email?: string; children: ReactNode }) {
  return (
    <main className={ui.page}>
      <AppHeader email={email} />
      {children}
    </main>
  )
}
