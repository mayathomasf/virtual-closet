import type { ReactNode } from 'react'
import AppHeader from '@/components/AppHeader'
import { ui } from '@/lib/ui'

// The frame around every logged-in page: the header across the full width,
// then the page itself with some breathing room.
export default function AppPage({ email, children }: { email?: string; children: ReactNode }) {
  return (
    <div className={ui.page}>
      <AppHeader email={email} />
      <main className="px-4 pb-12">{children}</main>
    </div>
  )
}
