import type { ReactNode } from 'react'
import '../src/styles.css'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="site-header">
        <div className="container site-header__inner">
          <a href="/" className="brand">
            Ticketa
          </a>
          <nav aria-label="Main">
            <a href="/">Events</a>
          </nav>
        </div>
      </header>
      <main className="container">{children}</main>
      <footer className="site-footer">
        <div className="container">Ticketa: tickets for concerts, conferences and more.</div>
      </footer>
    </>
  )
}
