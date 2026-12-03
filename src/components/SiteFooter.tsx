export function SiteFooter({ now = new Date() }: { now?: Date }) {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        {/* The server and the browser can disagree on the year around New Year's midnight. */}
        <span suppressHydrationWarning>© {now.getFullYear()} Tixly</span>
        <nav aria-label="Footer">
          <a href="/">All events</a>
        </nav>
      </div>
    </footer>
  )
}
