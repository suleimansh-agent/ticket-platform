import type { ReactNode } from 'react'
import { usePageContext } from 'vike-react/usePageContext'
import { SiteFooter } from '../src/components/SiteFooter'
import '../src/styles.css'

export default function Layout({ children }: { children: ReactNode }) {
  const { organizer } = usePageContext()
  return (
    <>
      <header className="site-header">
        <div className="container site-header__inner">
          <a href="/" className="brand">
            Tixly
          </a>
          <nav aria-label="Main">
            <a href="/">Events</a>
            <a href="/tickets">My tickets</a>
            {organizer ? (
              <>
                <a href="/organizer">Your events</a>
                <form method="post" action="/organizer/logout" className="inline-form">
                  <button type="submit" className="link-button" title={`Signed in as ${organizer.email}`}>
                    Sign out
                  </button>
                </form>
              </>
            ) : (
              <a href="/organizer">For organizers</a>
            )}
          </nav>
        </div>
      </header>
      <main className="container">{children}</main>
      <SiteFooter />
    </>
  )
}
