import { describe, expect, it } from 'vitest'
import { readLoginForm, readSignupForm } from './accountForms'

describe('readSignupForm', () => {
  it('normalizes the email and keeps the password out of the values', () => {
    const result = readSignupForm({ name: ' Blue Cellar ', email: ' Owner@Example.COM ', password: ' long enough ' })
    expect(result).toEqual({
      values: { name: 'Blue Cellar', email: 'owner@example.com' },
      password: ' long enough ',
      errors: {},
    })
  })

  it('reports missing and invalid fields', () => {
    expect(readSignupForm({ email: 'not-an-email', password: 'short' }).errors).toEqual({
      name: 'Enter your name or your organization’s name.',
      email: 'Enter a valid email address.',
      password: 'Use at least 8 characters.',
    })
  })
})

describe('readLoginForm', () => {
  it('requires an email and a password', () => {
    expect(readLoginForm({}).errors).toEqual({ email: 'Enter your email address.', password: 'Enter your password.' })
    expect(readLoginForm({ email: 'a@b.co', password: 'x' }).errors).toEqual({})
  })
})
