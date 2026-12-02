import { usePageContext } from 'vike-react/usePageContext'

export default function Page() {
  const { is404, abortReason } = usePageContext()
  const message = typeof abortReason === 'string' ? abortReason : null
  return (
    <section className="error-page">
      <h1>{is404 ? 'Page not found' : 'Something went wrong'}</h1>
      <p>{message ?? (is404 ? 'We could not find what you were looking for.' : 'Please try again in a moment.')}</p>
      <a className="button" href="/">
        Back to events
      </a>
    </section>
  )
}
