import { useData } from 'vike-react/useData'
import { Field, FormAlert } from '../../../src/components/FormField'
import { MIN_PASSWORD_LENGTH } from '../../../src/organizer/accountForms.ts'
import type { Data } from './+data'

export default function Page() {
  const { values, errors, next } = useData<Data>()
  const query = next === '/organizer' ? '' : `?next=${encodeURIComponent(next)}`
  return (
    <section className="auth-card">
      <h1>Create an organizer account</h1>
      <p className="muted">Sell tickets for your events on Tixly.</p>
      <form method="post" action={`/organizer/signup${query}`} className="form" noValidate>
        <FormAlert errors={errors} />
        <Field label="Your name or organization" name="name" error={errors.name}>
          {(p) => <input {...p} autoComplete="organization" defaultValue={values.name} maxLength={100} required />}
        </Field>
        <Field label="Email" name="email" error={errors.email}>
          {(p) => <input {...p} type="email" autoComplete="email" defaultValue={values.email} required />}
        </Field>
        <Field label="Password" name="password" error={errors.password} hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
          {(p) => <input {...p} type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} required />}
        </Field>
        <button type="submit" className="button">
          Create account
        </button>
      </form>
      <p>
        Already have an account? <a href={`/organizer/login${query}`}>Sign in</a>
      </p>
    </section>
  )
}
