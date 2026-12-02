import { useData } from 'vike-react/useData'
import { Field, FormAlert } from '../../../src/components/FormField'
import type { Data } from './+data'

export default function Page() {
  const { values, errors, next } = useData<Data>()
  const query = next === '/organizer' ? '' : `?next=${encodeURIComponent(next)}`
  return (
    <section className="auth-card">
      <h1>Sign in</h1>
      <p className="muted">Organizers sign in here to add and edit their events.</p>
      <form method="post" action={`/organizer/login${query}`} className="form" noValidate>
        <FormAlert errors={errors} />
        <Field label="Email" name="email" error={errors.email}>
          {(p) => <input {...p} type="email" autoComplete="email" defaultValue={values.email} required />}
        </Field>
        <Field label="Password" name="password" error={errors.password}>
          {(p) => <input {...p} type="password" autoComplete="current-password" required />}
        </Field>
        <button type="submit" className="button">
          Sign in
        </button>
      </form>
      <p>
        New here? <a href={`/organizer/signup${query}`}>Create an organizer account</a>
      </p>
    </section>
  )
}
